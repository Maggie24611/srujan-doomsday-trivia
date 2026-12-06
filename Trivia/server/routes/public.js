import { Router } from 'express';
import { CATEGORIES, DIFFICULTIES, config } from '../config.js';
import { SCORING_TIERS, rankLeaderboard } from '../scoring.js';
import { requireParticipant, signToken } from '../auth.js';

export function createPublicRouter({ db, realtime }) {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      dbMode: config.isSupabaseEnabled ? 'supabase' : 'sqlite',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/event', async (_req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      const activeQuestions = await db.listQuestions({ activeOnly: true });
      const participants = await db.listParticipants();

      res.json({
        eventTitle: eventConfig.eventTitle,
        status: eventConfig.status,
        questionsPerQuiz: Math.min(eventConfig.questionsPerQuiz, activeQuestions.length || eventConfig.questionsPerQuiz),
        configuredQuestionsPerQuiz: eventConfig.questionsPerQuiz,
        questionTimerSec: eventConfig.questionTimerSec,
        countdownTarget: eventConfig.countdownTarget,
        requiresRegistrationCode: Boolean(eventConfig.registrationCode),
        totalActiveQuestions: activeQuestions.length,
        totalParticipants: participants.length,
        categories: CATEGORIES,
        difficulties: DIFFICULTIES,
        scoringTiers: SCORING_TIERS,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/register', async (req, res, next) => {
    try {
      const { fullName, collegeDepartment = '', participantCode, registrationCode = '' } = req.body || {};

      if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
        return res.status(400).json({ error: 'Full Name is required (at least 2 characters).' });
      }
      if (!participantCode || typeof participantCode !== 'string' || participantCode.trim().length < 2) {
        return res.status(400).json({ error: 'Unique Participant ID is required (at least 2 characters).' });
      }

      const cleanCode = participantCode.trim();
      if (!/^[a-zA-Z0-9_-]{2,40}$/.test(cleanCode)) {
        return res.status(400).json({
          error: 'Participant ID must be 2–40 characters using letters, numbers, hyphens (-), or underscores (_).',
        });
      }

      const eventConfig = await db.getEventConfig();
      if (eventConfig.status === 'ended') {
        return res.status(400).json({ error: 'The event has already ended. Registration is closed.' });
      }

      if (eventConfig.registrationCode && registrationCode.trim() !== eventConfig.registrationCode.trim()) {
        return res.status(403).json({ error: 'Invalid event registration code.' });
      }

      const existing = await db.getParticipantByCode(cleanCode);
      if (existing) {
        return res.status(409).json({
          error: `Participant ID "${cleanCode}" is already registered. Duplicate registrations are not permitted.`,
        });
      }

      const participant = await db.createParticipant({
        participantCode: cleanCode,
        fullName: fullName.trim(),
        collegeDepartment: typeof collegeDepartment === 'string' ? collegeDepartment.trim() : '',
      });

      const token = signToken({
        role: 'participant',
        participantId: participant.id,
        participantCode: participant.participantCode,
      });

      const allParticipants = await db.listParticipants();
      const leaderboard = rankLeaderboard(allParticipants);
      realtime.broadcast('leaderboard:update', { leaderboard });
      realtime.broadcast('participants:update', { totalParticipants: allParticipants.length });

      res.status(201).json({
        message: `Welcome to DOOMSDAY, ${participant.fullName}! Your Multiverse ID is locked in.`,
        token,
        participant,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireParticipant(db), async (req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      const participants = await db.listParticipants();
      const leaderboard = rankLeaderboard(participants);
      const entry = leaderboard.find((p) => p.id === req.participant.id);

      res.json({
        participant: req.participant,
        rank: entry ? entry.rank : null,
        totalParticipants: leaderboard.length,
        eventStatus: eventConfig.status,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/leaderboard', async (_req, res, next) => {
    try {
      const eventConfig = await db.getEventConfig();
      const participants = await db.listParticipants();
      const leaderboard = rankLeaderboard(participants);

      res.json({
        leaderboard,
        eventStatus: eventConfig.status,
        totalParticipants: leaderboard.length,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
