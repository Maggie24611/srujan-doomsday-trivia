import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { calculatePoints, rankLeaderboard } from '../server/scoring.js';
import { createApp } from '../server/index.js';

describe('Scoring & Tie-breaker Engine', () => {
  it('awards exact points per 90-second response time tier', () => {
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 0 })).toBe(100);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 15000 })).toBe(100);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 16000 })).toBe(80);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 30000 })).toBe(80);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 31000 })).toBe(60);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 45000 })).toBe(60);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 46000 })).toBe(40);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 60000 })).toBe(40);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 61000 })).toBe(20);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 75000 })).toBe(20);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 76000 })).toBe(10);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 90000 })).toBe(10);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 95000 })).toBe(0);
    expect(calculatePoints({ isCorrect: false, responseTimeMs: 2000 })).toBe(0);
    expect(calculatePoints({ isCorrect: true, responseTimeMs: 2000, timedOut: true })).toBe(0);
  });

  it('ranks leaderboard by score, then correct count, then lower average response time', () => {
    const ranked = rankLeaderboard([
      {
        id: 'p1',
        participantCode: 'P1',
        fullName: 'Slow Tie',
        totalScore: 200,
        correctCount: 2,
        incorrectCount: 0,
        answeredCount: 2,
        avgResponseTimeMs: 14000,
        registeredAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'p2',
        participantCode: 'P2',
        fullName: 'Fast Tie',
        totalScore: 200,
        correctCount: 2,
        incorrectCount: 0,
        answeredCount: 2,
        avgResponseTimeMs: 5000,
        registeredAt: '2026-01-01T00:01:00Z',
      },
      {
        id: 'p3',
        participantCode: 'P3',
        fullName: 'More Correct',
        totalScore: 200,
        correctCount: 3,
        incorrectCount: 0,
        answeredCount: 3,
        avgResponseTimeMs: 25000,
        registeredAt: '2026-01-01T00:02:00Z',
      },
      {
        id: 'p4',
        participantCode: 'P4',
        fullName: 'Highest Score',
        totalScore: 300,
        correctCount: 3,
        incorrectCount: 0,
        answeredCount: 3,
        avgResponseTimeMs: 10000,
        registeredAt: '2026-01-01T00:03:00Z',
      },
    ]);

    expect(ranked.map((r) => r.participantCode)).toEqual(['P4', 'P3', 'P2', 'P1']);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });
});

describe('Full API Integration Flow', () => {
  let server;
  let baseUrl;
  let tmpDir;
  let realtimeHub;
  let dbInstance;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'doomsday-test-'));
    const sqlitePath = path.join(tmpDir, 'test.db');
    const created = await createApp({ sqlitePath });
    server = created.server;
    realtimeHub = created.realtime;
    dbInstance = created.db;

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    realtimeHub.close();
    await new Promise((resolve) => server.close(resolve));
    if (dbInstance?.close) await dbInstance.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('runs registration, admin protection, quiz gameplay, scoring, leaderboard, and CSV export', async () => {
    // 1. Event seeded with 40 sample questions across 8 categories
    const eventRes = await fetch(`${baseUrl}/api/event`);
    expect(eventRes.status).toBe(200);
    const eventData = await eventRes.json();
    expect(eventData.totalActiveQuestions).toBe(40);
    expect(eventData.categories).toHaveLength(8);

    // 2. Register participant
    const regRes = await fetch(`${baseUrl}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Tony Stark',
        collegeDepartment: 'MIT Robotics',
        participantCode: 'IRON-001',
      }),
    });
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.token).toBeTruthy();
    const pToken = regData.token;

    // 3. Duplicate registration blocked
    const dupRes = await fetch(`${baseUrl}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Tony Clone',
        participantCode: 'iron-001',
      }),
    });
    expect(dupRes.status).toBe(409);

    // 4. Participant cannot access admin routes or quiz questions before admin starts event
    const unauthAdmin = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${pToken}` },
    });
    expect(unauthAdmin.status).toBe(403);

    const waitingStateRes = await fetch(`${baseUrl}/api/quiz/state`, {
      headers: { Authorization: `Bearer ${pToken}` },
    });
    expect(waitingStateRes.status).toBe(200);
    const waitingState = await waitingStateRes.json();
    expect(waitingState.state).toBe('waiting');
    expect(waitingState.question).toBeUndefined();

    const blockedStartRes = await fetch(`${baseUrl}/api/quiz/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${pToken}` },
    });
    expect(blockedStartRes.status).toBe(400);

    // 5. Admin login
    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' }),
    });
    expect(badLogin.status).toBe(401);

    const adminLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: process.env.ADMIN_PASSWORD || 'doomsday-admin-2026' }),
    });
    expect(adminLogin.status).toBe(200);
    const { token: adminToken } = await adminLogin.json();

    // 6. Admin sets 2 questions per quiz & starts event
    const patchCfg = await fetch(`${baseUrl}/api/admin/event`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ questionsPerQuiz: 2, questionTimerSec: 90 }),
    });
    expect(patchCfg.status).toBe(200);

    const startEvt = await fetch(`${baseUrl}/api/admin/event/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'start' }),
    });
    expect(startEvt.status).toBe(200);

    // 7. Participant starts quiz & never receives correctIndex
    const startQuiz = await fetch(`${baseUrl}/api/quiz/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${pToken}` },
    });
    expect(startQuiz.status).toBe(200);
    const q1Data = await startQuiz.json();
    expect(q1Data.question.correctIndex).toBeUndefined();
    expect(q1Data.question.options).toHaveLength(4);

    // Look up actual correct index via admin questions endpoint to verify server scoring
    const adminQRes = await fetch(`${baseUrl}/api/admin/questions`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const { questions: allAdminQs } = await adminQRes.json();
    const q1Obj = allAdminQs.find((q) => q.id === q1Data.question.id);

    // 8. Submit answer for Q1
    const ans1Res = await fetch(`${baseUrl}/api/quiz/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pToken}` },
      body: JSON.stringify({ questionId: q1Data.question.id, selectedIndex: q1Obj.correctIndex }),
    });
    expect(ans1Res.status).toBe(200);
    const ans1 = await ans1Res.json();
    expect(ans1.isCorrect).toBe(true);
    expect(ans1.pointsEarned).toBe(100);
    expect(ans1.completed).toBe(false);

    // 9. Re-submitting same question is blocked
    const resubmit = await fetch(`${baseUrl}/api/quiz/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pToken}` },
      body: JSON.stringify({ questionId: q1Data.question.id, selectedIndex: 0 }),
    });
    expect(resubmit.status).toBe(409);

    // 10. Advance to Q2 & submit wrong answer
    const nextRes = await fetch(`${baseUrl}/api/quiz/next`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${pToken}` },
    });
    const q2Data = await nextRes.json();
    expect(q2Data.question.correctIndex).toBeUndefined();
    const q2Obj = allAdminQs.find((q) => q.id === q2Data.question.id);
    const wrongIdx = (q2Obj.correctIndex + 1) % 4;

    const ans2Res = await fetch(`${baseUrl}/api/quiz/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pToken}` },
      body: JSON.stringify({ questionId: q2Data.question.id, selectedIndex: wrongIdx }),
    });
    const ans2 = await ans2Res.json();
    expect(ans2.isCorrect).toBe(false);
    expect(ans2.pointsEarned).toBe(0);
    expect(ans2.completed).toBe(true);
    expect(ans2.totalScore).toBe(100);

    // 11. Results review accessible after completion
    const resultsRes = await fetch(`${baseUrl}/api/quiz/results`, {
      headers: { Authorization: `Bearer ${pToken}` },
    });
    expect(resultsRes.status).toBe(200);
    const resultsData = await resultsRes.json();
    expect(resultsData.participant.accuracyPercent).toBe(50);
    expect(resultsData.review).toHaveLength(2);

    // 12. CSV export works for admin
    const csvRes = await fetch(`${baseUrl}/api/admin/export.csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain('IRON-001');
    expect(csvText).toContain('Tony Stark');
  });
});
