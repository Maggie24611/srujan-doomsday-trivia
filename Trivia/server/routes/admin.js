import crypto from 'node:crypto';
import { Router } from 'express';
import { CATEGORIES, DIFFICULTIES, config } from '../config.js';
import { requireAdmin, signToken } from '../auth.js';
import { rankLeaderboard } from '../scoring.js';

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escapeCsv(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function createAdminRouter({ db, realtime }) {
  const router = Router();

  router.post('/login', (req, res) => {
    const { password } = req.body || {};
    if (!password || !timingSafeMatch(password, config.adminPassword)) {
      return res.status(401).json({ error: 'Invalid admin access key.' });
    }
    const token = signToken({ role: 'admin' }, 12 * 60 * 60 * 1000);
    res.json({ token, expiresInHours: 12 });
  });

  router.use(requireAdmin);

  router.get('/overview', async (_req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      const questions = await db.listQuestions();
      const participants = await db.listParticipants();
      const leaderboard = rankLeaderboard(participants);

      const stats = {
        totalParticipants: participants.length,
        registeredOnly: participants.filter((p) => p.status === 'registered').length,
        inProgress: participants.filter((p) => p.status === 'in_progress').length,
        completed: participants.filter((p) => p.status === 'completed').length,
        totalQuestions: questions.length,
        activeQuestions: questions.filter((q) => q.active).length,
      };

      res.json({
        eventConfig,
        stats,
        participants,
        leaderboard,
        categories: CATEGORIES,
        difficulties: DIFFICULTIES,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/event', async (req, res, next) => {
    try {
      const { eventTitle, questionsPerQuiz, questionTimerSec, countdownTarget, registrationCode } = req.body || {};
      const patch = {};

      if (eventTitle !== undefined) {
        if (typeof eventTitle !== 'string' || eventTitle.trim().length < 2) {
          return res.status(400).json({ error: 'Event title must be at least 2 characters.' });
        }
        patch.eventTitle = eventTitle.trim();
      }
      if (questionsPerQuiz !== undefined) {
        const n = Number(questionsPerQuiz);
        if (!Number.isInteger(n) || n < 1 || n > 100) {
          return res.status(400).json({ error: 'questionsPerQuiz must be an integer between 1 and 100.' });
        }
        patch.questionsPerQuiz = n;
      }
      if (questionTimerSec !== undefined) {
        const t = Number(questionTimerSec);
        if (!Number.isInteger(t) || t < 10 || t > 300) {
          return res.status(400).json({ error: 'questionTimerSec must be an integer between 10 and 300 seconds.' });
        }
        patch.questionTimerSec = t;
      }
      if (countdownTarget !== undefined) {
        const parsed = new Date(countdownTarget);
        if (Number.isNaN(parsed.getTime())) {
          return res.status(400).json({ error: 'Invalid countdownTarget date/time.' });
        }
        patch.countdownTarget = parsed.toISOString();
      }
      if (registrationCode !== undefined) {
        patch.registrationCode = String(registrationCode).trim();
      }

      const updated = await db.updateEventConfig(patch);
      realtime.broadcast('event:config', {
        eventTitle: updated.eventTitle,
        questionsPerQuiz: updated.questionsPerQuiz,
        questionTimerSec: updated.questionTimerSec,
        countdownTarget: updated.countdownTarget,
        requiresRegistrationCode: Boolean(updated.registrationCode),
        status: updated.status,
      });

      res.json({ eventConfig: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/event/status', async (req, res, next) => {
    try {
      const { action } = req.body || {};
      const current = await db.getEventConfig();
      let updated;

      if (action === 'start') {
        updated = await db.updateEventConfig({ status: 'live', pausedAt: null });
      } else if (action === 'pause') {
        updated = await db.updateEventConfig({ status: 'paused', pausedAt: new Date().toISOString() });
      } else if (action === 'resume') {
        if (current.status === 'paused' && current.pausedAt) {
          const deltaMs = Math.max(0, Date.now() - new Date(current.pausedAt).getTime());
          await db.shiftActiveQuestionTimers(deltaMs);
        }
        updated = await db.updateEventConfig({ status: 'live', pausedAt: null });
      } else if (action === 'end') {
        updated = await db.updateEventConfig({ status: 'ended', pausedAt: null });
      } else if (action === 'reset_waiting') {
        updated = await db.updateEventConfig({ status: 'waiting', pausedAt: null });
      } else {
        return res.status(400).json({ error: 'Invalid action. Use start, pause, resume, end, or reset_waiting.' });
      }

      realtime.broadcast('event:status', { status: updated.status });
      realtime.broadcast('leaderboard:update', {
        leaderboard: rankLeaderboard(await db.listParticipants()),
      });

      res.json({ eventConfig: updated });
    } catch (err) {
      next(err);
    }
  });

  router.get('/questions', async (_req, res, next) => {
    try {
      const questions = await db.listQuestions();
      res.json({ questions });
    } catch (err) {
      next(err);
    }
  });

  router.post('/questions', async (req, res, next) => {
    try {
      const { prompt, options, correctIndex, category, difficulty, explanation = '', active = true } = req.body || {};
      if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 5) {
        return res.status(400).json({ error: 'Question prompt must be at least 5 characters.' });
      }
      if (!Array.isArray(options) || options.length !== 4 || options.some((o) => !o || !String(o).trim())) {
        return res.status(400).json({ error: 'Exactly 4 non-empty options are required.' });
      }
      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
        return res.status(400).json({ error: 'correctIndex must be an integer 0–3.' });
      }
      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({ error: 'Invalid category.' });
      }
      if (!DIFFICULTIES.includes(difficulty)) {
        return res.status(400).json({ error: 'Invalid difficulty (easy, medium, hard).' });
      }

      const created = await db.createQuestion({
        prompt: prompt.trim(),
        options: options.map((o) => String(o).trim()),
        correctIndex,
        category,
        difficulty,
        explanation: String(explanation || '').trim(),
        active: Boolean(active),
      });

      res.status(201).json({ question: created });
    } catch (err) {
      next(err);
    }
  });

  router.put('/questions/:id', async (req, res, next) => {
    try {
      const { prompt, options, correctIndex, category, difficulty, explanation, active } = req.body || {};
      if (options !== undefined && (!Array.isArray(options) || options.length !== 4 || options.some((o) => !String(o).trim()))) {
        return res.status(400).json({ error: 'Options must contain 4 non-empty strings.' });
      }
      if (correctIndex !== undefined && (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3)) {
        return res.status(400).json({ error: 'correctIndex must be 0–3.' });
      }
      if (category !== undefined && !CATEGORIES.includes(category)) {
        return res.status(400).json({ error: 'Invalid category.' });
      }
      if (difficulty !== undefined && !DIFFICULTIES.includes(difficulty)) {
        return res.status(400).json({ error: 'Invalid difficulty.' });
      }

      const updated = await db.updateQuestion(req.params.id, {
        prompt: prompt !== undefined ? String(prompt).trim() : undefined,
        options: options !== undefined ? options.map((o) => String(o).trim()) : undefined,
        correctIndex,
        category,
        difficulty,
        explanation: explanation !== undefined ? String(explanation).trim() : undefined,
        active,
      });

      if (!updated) {
        return res.status(404).json({ error: 'Question not found.' });
      }
      res.json({ question: updated });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/questions/:id', async (req, res, next) => {
    try {
      const deleted = await db.deleteQuestion(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: 'Question not found.' });
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/participants/:id/history', async (req, res, next) => {
    try {
      const participant = await db.getParticipantById(req.params.id);
      if (!participant) {
        return res.status(404).json({ error: 'Participant not found.' });
      }
      const answers = await db.getAnswersByParticipant(participant.id);
      const questions = await db.listQuestions();
      const qMap = new Map(questions.map((q) => [q.id, q]));

      const history = answers.map((ans) => {
        const q = qMap.get(ans.questionId);
        return {
          ...ans,
          prompt: q ? q.prompt : 'Deleted question',
          options: q ? q.options : [],
          correctIndex: q ? q.correctIndex : null,
          category: q ? q.category : '',
          difficulty: q ? q.difficulty : '',
        };
      });

      res.json({ participant, history });
    } catch (err) {
      next(err);
    }
  });

  router.post('/leaderboard/reset', async (req, res, next) => {
    try {
      const { includeParticipants = false } = req.body || {};
      await db.resetLeaderboard({ includeParticipants: Boolean(includeParticipants) });

      const leaderboard = rankLeaderboard(await db.listParticipants());
      realtime.broadcast('leaderboard:update', { leaderboard });
      realtime.broadcast('participants:update', { reset: true, includeParticipants: Boolean(includeParticipants) });

      res.json({ ok: true, leaderboard });
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', async (_req, res, next) => {
    try {
      const participants = await db.listParticipants();
      const ranked = rankLeaderboard(participants);

      const headers = [
        'Rank',
        'Participant ID',
        'Full Name',
        'College / Department',
        'Status',
        'Total Score',
        'Correct Answers',
        'Incorrect / Unanswered',
        'Answered Questions',
        'Total Questions',
        'Accuracy (%)',
        'Average Response Time (s)',
        'Registered At',
        'Completed At',
      ];

      const rows = ranked.map((p) => {
        const accuracy = p.totalQuestions > 0 ? Math.round((p.correctCount / p.totalQuestions) * 100) : 0;
        return [
          p.rank,
          p.participantCode,
          p.fullName,
          p.collegeDepartment,
          p.status,
          p.totalScore,
          p.correctCount,
          p.incorrectCount,
          p.answeredCount,
          p.totalQuestions,
          accuracy,
          p.avgResponseTimeSec,
          p.registeredAt,
          p.completedAt || '',
        ]
          .map(escapeCsv)
          .join(',');
      });

      const csv = [headers.join(','), ...rows].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="doomsday-marvel-trivia-results.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
