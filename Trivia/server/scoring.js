/**
 * Server-authoritative time-based scoring and leaderboard ranking logic.
 *
 * Official DOOMSDAY scoring table (90s default):
 *  0–15 seconds  -> 100
 *  16–30 seconds -> 80
 *  31–45 seconds -> 60
 *  46–60 seconds -> 40
 *  61–75 seconds -> 20
 *  76–90 seconds -> 10
 *  Incorrect / Unanswered -> 0
 */

export const SCORING_TIERS = [
  { minSec: 0, maxSec: 15, points: 100, label: '0–15s' },
  { minSec: 16, maxSec: 30, points: 80, label: '16–30s' },
  { minSec: 31, maxSec: 45, points: 60, label: '31–45s' },
  { minSec: 46, maxSec: 60, points: 40, label: '46–60s' },
  { minSec: 61, maxSec: 75, points: 20, label: '61–75s' },
  { minSec: 76, maxSec: 90, points: 10, label: '76–90s' },
];

/**
 * Compute points earned for a single answer.
 * @param {object} params
 * @param {boolean} params.isCorrect
 * @param {number} params.responseTimeMs
 * @param {number} [params.questionTimerSec=90]
 * @param {boolean} [params.timedOut=false]
 * @returns {number}
 */
export function calculatePoints({
  isCorrect,
  responseTimeMs,
  questionTimerSec = 90,
  timedOut = false,
}) {
  if (!isCorrect || timedOut) return 0;

  const safeTimerSec = Math.max(10, Number(questionTimerSec) || 90);
  const clampedMs = Math.max(0, Number(responseTimeMs) || 0);
  const elapsedSec = Math.floor(clampedMs / 1000);

  if (elapsedSec > safeTimerSec) return 0;

  // When using the standard 90s timer, use exact second buckets.
  // If admin customizes timer duration, scale proportionally across the 6 tiers.
  const effectiveSec =
    safeTimerSec === 90
      ? elapsedSec
      : Math.floor((elapsedSec / safeTimerSec) * 90);

  if (effectiveSec <= 15) return 100;
  if (effectiveSec <= 30) return 80;
  if (effectiveSec <= 45) return 60;
  if (effectiveSec <= 60) return 40;
  if (effectiveSec <= 75) return 20;
  if (effectiveSec <= 90) return 10;
  return 0;
}

/**
 * Sort and rank leaderboard participants using exact tie-breaking rules:
 * 1. Higher total score
 * 2. More correct answers
 * 3. Lower average response time (participants with 0 answered sort after those with answers if tied at 0)
 * 4. Earlier completion / registration time
 */
export function rankLeaderboard(participants) {
  const sorted = [...participants].sort((a, b) => {
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    if (b.correctCount !== a.correctCount) {
      return b.correctCount - a.correctCount;
    }

    const aHasAnswers = a.answeredCount > 0;
    const bHasAnswers = b.answeredCount > 0;
    if (aHasAnswers !== bHasAnswers) {
      return aHasAnswers ? -1 : 1;
    }

    if (a.avgResponseTimeMs !== b.avgResponseTimeMs) {
      return a.avgResponseTimeMs - b.avgResponseTimeMs;
    }

    const aTime = new Date(a.completedAt || a.registeredAt || 0).getTime();
    const bTime = new Date(b.completedAt || b.registeredAt || 0).getTime();
    return aTime - bTime;
  });

  return sorted.map((p, index) => ({
    rank: index + 1,
    id: p.id,
    participantCode: p.participantCode,
    fullName: p.fullName,
    collegeDepartment: p.collegeDepartment || '',
    totalScore: p.totalScore,
    correctCount: p.correctCount,
    incorrectCount: p.incorrectCount,
    answeredCount: p.answeredCount,
    totalQuestions: Array.isArray(p.quizQuestionIds) ? p.quizQuestionIds.length : p.totalQuestions || 0,
    avgResponseTimeMs: p.avgResponseTimeMs,
    avgResponseTimeSec: p.answeredCount > 0 ? Number((p.avgResponseTimeMs / 1000).toFixed(2)) : 0,
    status: p.status,
    completedAt: p.completedAt || null,
    registeredAt: p.registeredAt,
  }));
}
