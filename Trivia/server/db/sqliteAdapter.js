import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { SAMPLE_QUESTIONS } from './seedQuestions.js';
import { config } from '../config.js';

function mapEventConfig(row) {
  if (!row) return null;
  return {
    id: row.id,
    eventTitle: row.event_title,
    status: row.status,
    questionsPerQuiz: row.questions_per_quiz,
    questionTimerSec: row.question_timer_sec,
    countdownTarget: row.countdown_target,
    registrationCode: row.registration_code || '',
    pausedAt: row.paused_at || null,
    updatedAt: row.updated_at,
  };
}

function mapQuestion(row) {
  if (!row) return null;
  return {
    id: row.id,
    prompt: row.prompt,
    options: JSON.parse(row.options),
    correctIndex: row.correct_index,
    category: row.category,
    difficulty: row.difficulty,
    explanation: row.explanation || '',
    active: Boolean(row.active),
    createdAt: row.created_at,
  };
}

function mapParticipant(row) {
  if (!row) return null;
  return {
    id: row.id,
    participantCode: row.participant_code,
    fullName: row.full_name,
    collegeDepartment: row.college_department || '',
    quizQuestionIds: JSON.parse(row.quiz_question_ids || '[]'),
    currentIndex: row.current_index,
    questionStartedAt: row.question_started_at || null,
    status: row.status,
    totalScore: row.total_score,
    correctCount: row.correct_count,
    incorrectCount: row.incorrect_count,
    answeredCount: row.answered_count,
    totalResponseTimeMs: row.total_response_time_ms,
    avgResponseTimeMs: row.avg_response_time_ms,
    registeredAt: row.registered_at,
    completedAt: row.completed_at || null,
  };
}

function mapAnswer(row) {
  if (!row) return null;
  return {
    id: row.id,
    participantId: row.participant_id,
    questionId: row.question_id,
    questionOrder: row.question_order,
    selectedIndex: row.selected_index,
    isCorrect: Boolean(row.is_correct),
    responseTimeMs: row.response_time_ms,
    pointsEarned: row.points_earned,
    timedOut: Boolean(row.timed_out),
    answeredAt: row.answered_at,
  };
}

export class SqliteAdapter {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  async init() {
    const dir = path.dirname(this.dbPath);
    fs.mkdirSync(dir, { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS event_config (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        event_title TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'waiting',
        questions_per_quiz INTEGER NOT NULL DEFAULT 20,
        question_timer_sec INTEGER NOT NULL DEFAULT 90,
        countdown_target TEXT NOT NULL,
        registration_code TEXT NOT NULL DEFAULT '',
        paused_at TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        prompt TEXT NOT NULL,
        options TEXT NOT NULL,
        correct_index INTEGER NOT NULL,
        category TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        explanation TEXT DEFAULT '',
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS participants (
        id TEXT PRIMARY KEY,
        participant_code TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        college_department TEXT DEFAULT '',
        quiz_question_ids TEXT NOT NULL DEFAULT '[]',
        current_index INTEGER NOT NULL DEFAULT 0,
        question_started_at TEXT,
        status TEXT NOT NULL DEFAULT 'registered',
        total_score INTEGER NOT NULL DEFAULT 0,
        correct_count INTEGER NOT NULL DEFAULT 0,
        incorrect_count INTEGER NOT NULL DEFAULT 0,
        answered_count INTEGER NOT NULL DEFAULT 0,
        total_response_time_ms INTEGER NOT NULL DEFAULT 0,
        avg_response_time_ms INTEGER NOT NULL DEFAULT 0,
        registered_at TEXT NOT NULL,
        completed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS answers (
        id TEXT PRIMARY KEY,
        participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        question_order INTEGER NOT NULL,
        selected_index INTEGER,
        is_correct INTEGER NOT NULL DEFAULT 0,
        response_time_ms INTEGER NOT NULL DEFAULT 0,
        points_earned INTEGER NOT NULL DEFAULT 0,
        timed_out INTEGER NOT NULL DEFAULT 0,
        answered_at TEXT NOT NULL,
        UNIQUE(participant_id, question_id)
      );
    `);

    const existingConfig = this.db.prepare('SELECT * FROM event_config WHERE id = 1').get();
    if (!existingConfig) {
      const now = new Date();
      const target = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
      this.db
        .prepare(
          `INSERT INTO event_config (id, event_title, status, questions_per_quiz, question_timer_sec, countdown_target, registration_code, paused_at, updated_at)
           VALUES (1, ?, 'waiting', 20, 90, ?, ?, NULL, ?)`
        )
        .run(
          'DOOMSDAY: THE ULTIMATE MARVEL TRIVIA',
          target,
          config.defaultRegistrationCode,
          now.toISOString()
        );
    }

    const qCount = this.db.prepare('SELECT COUNT(*) as count FROM questions').get();
    if (!qCount || qCount.count === 0) {
      const insertStmt = this.db.prepare(
        `INSERT INTO questions (id, prompt, options, correct_index, category, difficulty, explanation, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
      );
      const nowIso = new Date().toISOString();
      for (const q of SAMPLE_QUESTIONS) {
        insertStmt.run(
          crypto.randomUUID(),
          q.prompt,
          JSON.stringify(q.options),
          q.correctIndex,
          q.category,
          q.difficulty,
          q.explanation || '',
          nowIso
        );
      }
    }
  }

  async getEventConfig() {
    const row = this.db.prepare('SELECT * FROM event_config WHERE id = 1').get();
    return mapEventConfig(row);
  }

  async updateEventConfig(patch) {
    const current = await this.getEventConfig();
    const next = {
      eventTitle: patch.eventTitle ?? current.eventTitle,
      status: patch.status ?? current.status,
      questionsPerQuiz: patch.questionsPerQuiz ?? current.questionsPerQuiz,
      questionTimerSec: patch.questionTimerSec ?? current.questionTimerSec,
      countdownTarget: patch.countdownTarget ?? current.countdownTarget,
      registrationCode: patch.registrationCode ?? current.registrationCode,
      pausedAt: patch.pausedAt !== undefined ? patch.pausedAt : current.pausedAt,
      updatedAt: new Date().toISOString(),
    };
    this.db
      .prepare(
        `UPDATE event_config
         SET event_title = ?, status = ?, questions_per_quiz = ?, question_timer_sec = ?,
             countdown_target = ?, registration_code = ?, paused_at = ?, updated_at = ?
         WHERE id = 1`
      )
      .run(
        next.eventTitle,
        next.status,
        next.questionsPerQuiz,
        next.questionTimerSec,
        next.countdownTarget,
        next.registrationCode,
        next.pausedAt,
        next.updatedAt
      );
    return this.getEventConfig();
  }

  async shiftActiveQuestionTimers(deltaMs) {
    if (!deltaMs || deltaMs <= 0) return;
    const active = this.db
      .prepare(`SELECT id, question_started_at FROM participants WHERE status = 'in_progress' AND question_started_at IS NOT NULL`)
      .all();
    const stmt = this.db.prepare(`UPDATE participants SET question_started_at = ? WHERE id = ?`);
    for (const row of active) {
      const shifted = new Date(new Date(row.question_started_at).getTime() + deltaMs).toISOString();
      stmt.run(shifted, row.id);
    }
  }

  async listQuestions({ activeOnly = false } = {}) {
    const sql = activeOnly
      ? 'SELECT * FROM questions WHERE active = 1 ORDER BY created_at ASC'
      : 'SELECT * FROM questions ORDER BY created_at DESC';
    return this.db.prepare(sql).all().map(mapQuestion);
  }

  async getQuestionById(id) {
    const row = this.db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
    return mapQuestion(row);
  }

  async createQuestion({ prompt, options, correctIndex, category, difficulty, explanation = '', active = true }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO questions (id, prompt, options, correct_index, category, difficulty, explanation, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, prompt, JSON.stringify(options), correctIndex, category, difficulty, explanation, active ? 1 : 0, now);
    return this.getQuestionById(id);
  }

  async updateQuestion(id, patch) {
    const existing = await this.getQuestionById(id);
    if (!existing) return null;
    const next = {
      prompt: patch.prompt ?? existing.prompt,
      options: patch.options ?? existing.options,
      correctIndex: patch.correctIndex ?? existing.correctIndex,
      category: patch.category ?? existing.category,
      difficulty: patch.difficulty ?? existing.difficulty,
      explanation: patch.explanation ?? existing.explanation,
      active: patch.active !== undefined ? patch.active : existing.active,
    };
    this.db
      .prepare(
        `UPDATE questions
         SET prompt = ?, options = ?, correct_index = ?, category = ?, difficulty = ?, explanation = ?, active = ?
         WHERE id = ?`
      )
      .run(
        next.prompt,
        JSON.stringify(next.options),
        next.correctIndex,
        next.category,
        next.difficulty,
        next.explanation,
        next.active ? 1 : 0,
        id
      );
    return this.getQuestionById(id);
  }

  async deleteQuestion(id) {
    const res = this.db.prepare('DELETE FROM questions WHERE id = ?').run(id);
    return res.changes > 0;
  }

  async getParticipantByCode(code) {
    const row = this.db
      .prepare('SELECT * FROM participants WHERE LOWER(participant_code) = LOWER(?)')
      .get(code.trim());
    return mapParticipant(row);
  }

  async getParticipantById(id) {
    const row = this.db.prepare('SELECT * FROM participants WHERE id = ?').get(id);
    return mapParticipant(row);
  }

  async listParticipants() {
    return this.db
      .prepare('SELECT * FROM participants ORDER BY registered_at ASC')
      .all()
      .map(mapParticipant);
  }

  async createParticipant({ participantCode, fullName, collegeDepartment = '' }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO participants (
          id, participant_code, full_name, college_department,
          quiz_question_ids, current_index, question_started_at, status,
          total_score, correct_count, incorrect_count, answered_count,
          total_response_time_ms, avg_response_time_ms, registered_at, completed_at
        ) VALUES (?, ?, ?, ?, '[]', 0, NULL, 'registered', 0, 0, 0, 0, 0, 0, ?, NULL)`
      )
      .run(id, participantCode.trim(), fullName.trim(), collegeDepartment.trim(), now);
    return this.getParticipantById(id);
  }

  async updateParticipant(id, patch) {
    const current = await this.getParticipantById(id);
    if (!current) return null;
    const next = {
      quizQuestionIds: patch.quizQuestionIds ?? current.quizQuestionIds,
      currentIndex: patch.currentIndex ?? current.currentIndex,
      questionStartedAt: patch.questionStartedAt !== undefined ? patch.questionStartedAt : current.questionStartedAt,
      status: patch.status ?? current.status,
      totalScore: patch.totalScore ?? current.totalScore,
      correctCount: patch.correctCount ?? current.correctCount,
      incorrectCount: patch.incorrectCount ?? current.incorrectCount,
      answeredCount: patch.answeredCount ?? current.answeredCount,
      totalResponseTimeMs: patch.totalResponseTimeMs ?? current.totalResponseTimeMs,
      avgResponseTimeMs: patch.avgResponseTimeMs ?? current.avgResponseTimeMs,
      completedAt: patch.completedAt !== undefined ? patch.completedAt : current.completedAt,
    };

    this.db
      .prepare(
        `UPDATE participants
         SET quiz_question_ids = ?, current_index = ?, question_started_at = ?, status = ?,
             total_score = ?, correct_count = ?, incorrect_count = ?, answered_count = ?,
             total_response_time_ms = ?, avg_response_time_ms = ?, completed_at = ?
         WHERE id = ?`
      )
      .run(
        JSON.stringify(next.quizQuestionIds),
        next.currentIndex,
        next.questionStartedAt,
        next.status,
        next.totalScore,
        next.correctCount,
        next.incorrectCount,
        next.answeredCount,
        next.totalResponseTimeMs,
        next.avgResponseTimeMs,
        next.completedAt,
        id
      );

    return this.getParticipantById(id);
  }

  async getAnswersByParticipant(participantId) {
    return this.db
      .prepare('SELECT * FROM answers WHERE participant_id = ? ORDER BY question_order ASC')
      .all(participantId)
      .map(mapAnswer);
  }

  async getAnswer(participantId, questionId) {
    const row = this.db
      .prepare('SELECT * FROM answers WHERE participant_id = ? AND question_id = ?')
      .get(participantId, questionId);
    return mapAnswer(row);
  }

  async recordAnswer({
    participantId,
    questionId,
    questionOrder,
    selectedIndex,
    isCorrect,
    responseTimeMs,
    pointsEarned,
    timedOut,
  }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO answers (
          id, participant_id, question_id, question_order, selected_index,
          is_correct, response_time_ms, points_earned, timed_out, answered_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        participantId,
        questionId,
        questionOrder,
        selectedIndex,
        isCorrect ? 1 : 0,
        responseTimeMs,
        pointsEarned,
        timedOut ? 1 : 0,
        now
      );
    return this.getAnswer(participantId, questionId);
  }

  async resetLeaderboard({ includeParticipants = false } = {}) {
    this.db.exec('DELETE FROM answers;');
    if (includeParticipants) {
      this.db.exec('DELETE FROM participants;');
    } else {
      this.db.exec(`
        UPDATE participants
        SET quiz_question_ids = '[]',
            current_index = 0,
            question_started_at = NULL,
            status = 'registered',
            total_score = 0,
            correct_count = 0,
            incorrect_count = 0,
            answered_count = 0,
            total_response_time_ms = 0,
            avg_response_time_ms = 0,
            completed_at = NULL;
      `);
    }
  }

  async close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}
