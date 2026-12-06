import { Router } from 'express';
import { requireParticipant } from '../auth.js';
import { calculatePoints, rankLeaderboard } from '../scoring.js';

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Select a balanced, randomized set of questions across all categories.
 */
function selectBalancedQuestions(activeQuestions, targetCount) {
  const count = Math.min(targetCount, activeQuestions.length);
  const byCategory = new Map();
  for (const q of activeQuestions) {
    if (!byCategory.has(q.category)) byCategory.set(q.category, []);
    byCategory.get(q.category).push(q);
  }
  for (const [cat, list] of byCategory.entries()) {
    byCategory.set(cat, shuffleArray(list));
  }

  const picked = [];
  const categories = shuffleArray([...byCategory.keys()]);
  let round = 0;
  while (picked.length < count) {
    let addedInRound = false;
    for (const cat of categories) {
      const bucket = byCategory.get(cat);
      if (bucket && bucket[round]) {
        picked.push(bucket[round]);
        addedInRound = true;
        if (picked.length >= count) break;
      }
    }
    if (!addedInRound) break;
    round++;
  }

  return shuffleArray(picked);
}

/**
 * Strip sensitive answer fields before sending any active question to client.
 */
function toPublicQuestion(q, index, total, startedAtIso, timerSec, remainingMs) {
  return {
    id: q.id,
    index,
    total,
    prompt: q.prompt,
    options: q.options,
    category: q.category,
    difficulty: q.difficulty,
    startedAt: startedAtIso,
    timerSec,
    remainingMs,
  };
}

export function createQuizRouter({ db, realtime }) {
  const router = Router();
  router.use(requireParticipant(db));

  async function autoExpireIfElapsed(participant, eventConfig) {
    if (
      participant.status !== 'in_progress' ||
      !participant.questionStartedAt ||
      eventConfig.status !== 'live'
    ) {
      return participant;
    }

    let current = participant;
    const timerMs = eventConfig.questionTimerSec * 1000;
    const graceMs = 2500;

    while (
      current.status === 'in_progress' &&
      current.questionStartedAt &&
      Date.now() - new Date(current.questionStartedAt).getTime() > timerMs + graceMs
    ) {
      const qId = current.quizQuestionIds[current.currentIndex];
      if (!qId) {
        current = await db.updateParticipant(current.id, {
          status: 'completed',
          questionStartedAt: null,
          completedAt: new Date().toISOString(),
        });
        break;
      }

      const existingAns = await db.getAnswer(current.id, qId);
      if (!existingAns) {
        await db.recordAnswer({
          participantId: current.id,
          questionId: qId,
          questionOrder: current.currentIndex,
          selectedIndex: null,
          isCorrect: false,
          responseTimeMs: timerMs,
          pointsEarned: 0,
          timedOut: true,
        });
      }

      const answeredCount = current.answeredCount + 1;
      const incorrectCount = current.incorrectCount + 1;
      const totalResponseTimeMs = current.totalResponseTimeMs + timerMs;
      const avgResponseTimeMs = Math.round(totalResponseTimeMs / answeredCount);
      const nextIndex = current.currentIndex + 1;
      const isDone = nextIndex >= current.quizQuestionIds.length;

      current = await db.updateParticipant(current.id, {
        currentIndex: nextIndex,
        answeredCount,
        incorrectCount,
        totalResponseTimeMs,
        avgResponseTimeMs,
        questionStartedAt: isDone ? null : new Date().toISOString(),
        status: isDone ? 'completed' : 'in_progress',
        completedAt: isDone ? new Date().toISOString() : null,
      });

      const allParticipants = await db.listParticipants();
      realtime.broadcast('leaderboard:update', { leaderboard: rankLeaderboard(allParticipants) });
    }

    return current;
  }

  router.get('/state', async (req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      let participant = await db.getParticipantById(req.participant.id);

      if (eventConfig.status === 'ended' || participant.status === 'completed') {
        const leaderboard = rankLeaderboard(await db.listParticipants());
        const entry = leaderboard.find((p) => p.id === participant.id);
        return res.json({
          state: 'completed',
          participant,
          rank: entry ? entry.rank : null,
          totalParticipants: leaderboard.length,
          eventConfig: {
            status: eventConfig.status,
            questionTimerSec: eventConfig.questionTimerSec,
            questionsPerQuiz: eventConfig.questionsPerQuiz,
          },
        });
      }

      if (eventConfig.status === 'waiting') {
        return res.json({
          state: 'waiting',
          participant,
          eventConfig: {
            status: eventConfig.status,
            questionTimerSec: eventConfig.questionTimerSec,
            questionsPerQuiz: eventConfig.questionsPerQuiz,
            countdownTarget: eventConfig.countdownTarget,
          },
        });
      }

      if (eventConfig.status === 'paused') {
        let activeQuestion = null;
        if (participant.status === 'in_progress' && participant.quizQuestionIds[participant.currentIndex]) {
          const q = await db.getQuestionById(participant.quizQuestionIds[participant.currentIndex]);
          if (q) {
            const pausedMs = eventConfig.pausedAt ? new Date(eventConfig.pausedAt).getTime() : Date.now();
            const startedMs = participant.questionStartedAt ? new Date(participant.questionStartedAt).getTime() : pausedMs;
            const remainingMs = Math.max(0, eventConfig.questionTimerSec * 1000 - (pausedMs - startedMs));
            activeQuestion = toPublicQuestion(
              q,
              participant.currentIndex,
              participant.quizQuestionIds.length,
              participant.questionStartedAt,
              eventConfig.questionTimerSec,
              remainingMs
            );
          }
        }
        return res.json({
          state: 'paused',
          participant,
          question: activeQuestion,
          eventConfig: {
            status: eventConfig.status,
            questionTimerSec: eventConfig.questionTimerSec,
            questionsPerQuiz: eventConfig.questionsPerQuiz,
          },
        });
      }

      // Event is LIVE
      if (participant.status === 'registered' || participant.quizQuestionIds.length === 0) {
        return res.json({
          state: 'ready',
          participant,
          eventConfig: {
            status: eventConfig.status,
            questionTimerSec: eventConfig.questionTimerSec,
            questionsPerQuiz: eventConfig.questionsPerQuiz,
          },
        });
      }

      participant = await autoExpireIfElapsed(participant, eventConfig);
      if (participant.status === 'completed') {
        const leaderboard = rankLeaderboard(await db.listParticipants());
        const entry = leaderboard.find((p) => p.id === participant.id);
        return res.json({
          state: 'completed',
          participant,
          rank: entry ? entry.rank : null,
          totalParticipants: leaderboard.length,
          eventConfig: {
            status: eventConfig.status,
            questionTimerSec: eventConfig.questionTimerSec,
            questionsPerQuiz: eventConfig.questionsPerQuiz,
          },
        });
      }

      // If participant refreshed during post-answer reveal pause (questionStartedAt === null), start clock for current question
      if (!participant.questionStartedAt) {
        participant = await db.updateParticipant(participant.id, {
          questionStartedAt: new Date().toISOString(),
        });
      }

      const currentQId = participant.quizQuestionIds[participant.currentIndex];
      const question = await db.getQuestionById(currentQId);
      if (!question) {
        return res.status(500).json({ error: 'Question not found in quiz sequence.' });
      }

      const elapsedMs = Date.now() - new Date(participant.questionStartedAt).getTime();
      const remainingMs = Math.max(0, eventConfig.questionTimerSec * 1000 - elapsedMs);
      const leaderboard = rankLeaderboard(await db.listParticipants());
      const entry = leaderboard.find((p) => p.id === participant.id);

      return res.json({
        state: 'in_progress',
        participant,
        rank: entry ? entry.rank : null,
        totalParticipants: leaderboard.length,
        question: toPublicQuestion(
          question,
          participant.currentIndex,
          participant.quizQuestionIds.length,
          participant.questionStartedAt,
          eventConfig.questionTimerSec,
          remainingMs
        ),
        eventConfig: {
          status: eventConfig.status,
          questionTimerSec: eventConfig.questionTimerSec,
          questionsPerQuiz: participant.quizQuestionIds.length,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/start', async (req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      if (eventConfig.status !== 'live') {
        return res.status(400).json({
          error:
            eventConfig.status === 'waiting'
              ? 'The trivia event has not started yet. Please wait for the host.'
              : eventConfig.status === 'paused'
                ? 'The trivia event is currently paused.'
                : 'The trivia event has already ended.',
        });
      }

      let participant = await db.getParticipantById(req.participant.id);
      if (participant.status === 'completed') {
        return res.status(400).json({ error: 'You have already completed the quiz.' });
      }

      if (participant.status === 'registered' || participant.quizQuestionIds.length === 0) {
        const activeQuestions = await db.listQuestions({ activeOnly: true });
        if (activeQuestions.length === 0) {
          return res.status(500).json({ error: 'No active trivia questions are configured.' });
        }
        const selected = selectBalancedQuestions(activeQuestions, eventConfig.questionsPerQuiz);
        const nowIso = new Date().toISOString();
        participant = await db.updateParticipant(participant.id, {
          quizQuestionIds: selected.map((q) => q.id),
          currentIndex: 0,
          questionStartedAt: nowIso,
          status: 'in_progress',
        });
        realtime.broadcast('participants:update', { participantId: participant.id, status: 'in_progress' });
      } else if (!participant.questionStartedAt) {
        participant = await db.updateParticipant(participant.id, {
          questionStartedAt: new Date().toISOString(),
        });
      }

      const firstQId = participant.quizQuestionIds[participant.currentIndex];
      const question = await db.getQuestionById(firstQId);
      const elapsedMs = Date.now() - new Date(participant.questionStartedAt).getTime();
      const remainingMs = Math.max(0, eventConfig.questionTimerSec * 1000 - elapsedMs);

      res.json({
        participant,
        question: toPublicQuestion(
          question,
          participant.currentIndex,
          participant.quizQuestionIds.length,
          participant.questionStartedAt,
          eventConfig.questionTimerSec,
          remainingMs
        ),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/answer', async (req, res, next) => {
    try {
      const { questionId, selectedIndex, timedOut = false } = req.body || {};
      const eventConfig = await db.getEventConfig();

      if (eventConfig.status !== 'live') {
        return res.status(400).json({ error: `Cannot submit answer while event is ${eventConfig.status}.` });
      }

      const participant = await db.getParticipantById(req.participant.id);
      if (participant.status !== 'in_progress') {
        return res.status(400).json({ error: 'Quiz is not currently in progress for this participant.' });
      }

      const expectedQuestionId = participant.quizQuestionIds[participant.currentIndex];
      if (!expectedQuestionId || questionId !== expectedQuestionId) {
        return res.status(409).json({ error: 'Question mismatch or already advanced.' });
      }

      const existing = await db.getAnswer(participant.id, expectedQuestionId);
      if (existing) {
        return res.status(409).json({ error: 'Answer already submitted and locked for this question.' });
      }

      const question = await db.getQuestionById(expectedQuestionId);
      if (!question) {
        return res.status(404).json({ error: 'Question not found.' });
      }

      const timerMs = eventConfig.questionTimerSec * 1000;
      const startedMs = participant.questionStartedAt
        ? new Date(participant.questionStartedAt).getTime()
        : Date.now();
      const rawElapsedMs = Math.max(0, Date.now() - startedMs);
      const graceMs = 2500;

      const isExplicitTimeout = Boolean(timedOut) || selectedIndex === null || selectedIndex === undefined;
      let finalTimedOut = isExplicitTimeout;
      let finalSelectedIndex = null;
      let responseTimeMs = Math.min(rawElapsedMs, timerMs);

      if (!isExplicitTimeout) {
        if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
          return res.status(400).json({ error: 'selectedIndex must be an integer between 0 and 3.' });
        }
        if (rawElapsedMs > timerMs + graceMs) {
          finalTimedOut = true;
          responseTimeMs = timerMs;
        } else {
          finalSelectedIndex = selectedIndex;
          responseTimeMs = Math.min(rawElapsedMs, timerMs);
        }
      } else {
        responseTimeMs = timerMs;
      }

      const isCorrect = !finalTimedOut && finalSelectedIndex === question.correctIndex;
      const pointsEarned = calculatePoints({
        isCorrect,
        responseTimeMs,
        questionTimerSec: eventConfig.questionTimerSec,
        timedOut: finalTimedOut,
      });

      await db.recordAnswer({
        participantId: participant.id,
        questionId: question.id,
        questionOrder: participant.currentIndex,
        selectedIndex: finalSelectedIndex,
        isCorrect,
        responseTimeMs,
        pointsEarned,
        timedOut: finalTimedOut,
      });

      const answeredCount = participant.answeredCount + 1;
      const correctCount = participant.correctCount + (isCorrect ? 1 : 0);
      const incorrectCount = participant.incorrectCount + (isCorrect ? 0 : 1);
      const totalScore = participant.totalScore + pointsEarned;
      const totalResponseTimeMs = participant.totalResponseTimeMs + responseTimeMs;
      const avgResponseTimeMs = Math.round(totalResponseTimeMs / answeredCount);
      const nextIndex = participant.currentIndex + 1;
      const completed = nextIndex >= participant.quizQuestionIds.length;

      const updatedParticipant = await db.updateParticipant(participant.id, {
        currentIndex: nextIndex,
        questionStartedAt: null, // Clock for next question starts on /next (or refresh)
        status: completed ? 'completed' : 'in_progress',
        totalScore,
        correctCount,
        incorrectCount,
        answeredCount,
        totalResponseTimeMs,
        avgResponseTimeMs,
        completedAt: completed ? new Date().toISOString() : null,
      });

      const allParticipants = await db.listParticipants();
      const leaderboard = rankLeaderboard(allParticipants);
      const rankEntry = leaderboard.find((p) => p.id === updatedParticipant.id);

      realtime.broadcast('leaderboard:update', { leaderboard });
      realtime.broadcast('participants:update', { participantId: updatedParticipant.id, status: updatedParticipant.status });

      res.json({
        isCorrect,
        correctIndex: question.correctIndex,
        explanation: question.explanation || '',
        pointsEarned,
        responseTimeMs,
        timedOut: finalTimedOut,
        totalScore: updatedParticipant.totalScore,
        correctCount: updatedParticipant.correctCount,
        incorrectCount: updatedParticipant.incorrectCount,
        answeredCount: updatedParticipant.answeredCount,
        rank: rankEntry ? rankEntry.rank : null,
        totalParticipants: leaderboard.length,
        completed,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/next', async (req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      if (eventConfig.status !== 'live') {
        return res.status(400).json({ error: `Event is currently ${eventConfig.status}.` });
      }

      let participant = await db.getParticipantById(req.participant.id);
      if (participant.status === 'completed' || participant.currentIndex >= participant.quizQuestionIds.length) {
        return res.json({ completed: true, participant });
      }

      if (!participant.questionStartedAt) {
        participant = await db.updateParticipant(participant.id, {
          questionStartedAt: new Date().toISOString(),
        });
      }

      const nextQId = participant.quizQuestionIds[participant.currentIndex];
      const question = await db.getQuestionById(nextQId);
      if (!question) {
        return res.status(404).json({ error: 'Next question not found.' });
      }

      const elapsedMs = Date.now() - new Date(participant.questionStartedAt).getTime();
      const remainingMs = Math.max(0, eventConfig.questionTimerSec * 1000 - elapsedMs);

      res.json({
        completed: false,
        participant,
        question: toPublicQuestion(
          question,
          participant.currentIndex,
          participant.quizQuestionIds.length,
          participant.questionStartedAt,
          eventConfig.questionTimerSec,
          remainingMs
        ),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/results', async (req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      const participant = await db.getParticipantById(req.participant.id);

      if (participant.status !== 'completed' && eventConfig.status !== 'ended') {
        return res.status(403).json({
          error: 'Results and answer review are only available after completing the quiz or when the event ends.',
        });
      }

      const allParticipants = await db.listParticipants();
      const leaderboard = rankLeaderboard(allParticipants);
      const entry = leaderboard.find((p) => p.id === participant.id);
      const answers = await db.getAnswersByParticipant(participant.id);
      const allQuestions = await db.listQuestions();
      const questionMap = new Map(allQuestions.map((q) => [q.id, q]));

      const totalQuestions = participant.quizQuestionIds.length || answers.length;
      const accuracyPercent =
        totalQuestions > 0 ? Math.round((participant.correctCount / totalQuestions) * 100) : 0;

      const review = answers.map((ans) => {
        const q = questionMap.get(ans.questionId);
        return {
          questionId: ans.questionId,
          order: ans.questionOrder + 1,
          prompt: q ? q.prompt : 'Question removed',
          options: q ? q.options : [],
          category: q ? q.category : '',
          difficulty: q ? q.difficulty : '',
          correctIndex: q ? q.correctIndex : null,
          explanation: q ? q.explanation : '',
          selectedIndex: ans.selectedIndex,
          isCorrect: ans.isCorrect,
          timedOut: ans.timedOut,
          responseTimeMs: ans.responseTimeMs,
          pointsEarned: ans.pointsEarned,
        };
      });

      res.json({
        participant: {
          ...participant,
          totalQuestions,
          accuracyPercent,
          avgResponseTimeSec:
            participant.answeredCount > 0
              ? Number((participant.avgResponseTimeMs / 1000).toFixed(2))
              : 0,
        },
        rank: entry ? entry.rank : null,
        totalParticipants: leaderboard.length,
        topThree: leaderboard.slice(0, 3),
        review,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
