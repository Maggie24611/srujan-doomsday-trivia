import { createClient } from '@supabase/supabase-js';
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
    options: Array.isArray(row.options) ? row.options : JSON.parse(row.options),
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
    quizQuestionIds: Array.isArray(row.quiz_question_ids)
      ? row.quiz_question_ids
      : JSON.parse(row.quiz_question_ids || '[]'),
    currentIndex: row.current_index,
    questionStartedAt: row.question_started_at || null,
    status: row.status,
    totalScore: row.total_score,
    correctCount: row.correct_count,
    incorrectCount: row.incorrect_count,
    answeredCount: row.answered_count,
    totalResponseTimeMs: Number(row.total_response_time_ms || 0),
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

export class SupabaseAdapter {
  constructor(url, serviceRoleKey) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async init() {
    const { data: existingConfig, error: cfgErr } = await this.client
      .from('event_config')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (cfgErr) throw cfgErr;

    if (!existingConfig) {
      const target = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const { error } = await this.client.from('event_config').insert({
        id: 1,
        event_title: 'DOOMSDAY: THE ULTIMATE MARVEL TRIVIA',
        status: 'waiting',
        questions_per_quiz: 20,
        question_timer_sec: 90,
        countdown_target: target,
        registration_code: config.defaultRegistrationCode,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    }

    const { count, error: countErr } = await this.client
      .from('questions')
      .select('*', { count: 'exact', head: true });
    if (countErr) throw countErr;

    if (!count || count === 0) {
      const rows = SAMPLE_QUESTIONS.map((q) => ({
        prompt: q.prompt,
        options: q.options,
        correct_index: q.correctIndex,
        category: q.category,
        difficulty: q.difficulty,
        explanation: q.explanation || '',
        active: true,
      }));
      const { error: seedErr } = await this.client.from('questions').insert(rows);
      if (seedErr) throw seedErr;
    }
  }

  async getEventConfig() {
    const { data, error } = await this.client
      .from('event_config')
      .select('*')
      .eq('id', 1)
      .single();
    if (error) throw error;
    return mapEventConfig(data);
  }

  async updateEventConfig(patch) {
    const updatePayload = { updated_at: new Date().toISOString() };
    if (patch.eventTitle !== undefined) updatePayload.event_title = patch.eventTitle;
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.questionsPerQuiz !== undefined) updatePayload.questions_per_quiz = patch.questionsPerQuiz;
    if (patch.questionTimerSec !== undefined) updatePayload.question_timer_sec = patch.questionTimerSec;
    if (patch.countdownTarget !== undefined) updatePayload.countdown_target = patch.countdownTarget;
    if (patch.registrationCode !== undefined) updatePayload.registration_code = patch.registrationCode;
    if (patch.pausedAt !== undefined) updatePayload.paused_at = patch.pausedAt;

    const { data, error } = await this.client
      .from('event_config')
      .update(updatePayload)
      .eq('id', 1)
      .select('*')
      .single();
    if (error) throw error;
    return mapEventConfig(data);
  }

  async shiftActiveQuestionTimers(deltaMs) {
    if (!deltaMs || deltaMs <= 0) return;
    const { data: active, error } = await this.client
      .from('participants')
      .select('id, question_started_at')
      .eq('status', 'in_progress')
      .not('question_started_at', 'is', null);
    if (error) throw error;

    for (const row of active || []) {
      const shifted = new Date(new Date(row.question_started_at).getTime() + deltaMs).toISOString();
      await this.client.from('participants').update({ question_started_at: shifted }).eq('id', row.id);
    }
  }

  async listQuestions({ activeOnly = false } = {}) {
    let query = this.client.from('questions').select('*');
    if (activeOnly) {
      query = query.eq('active', true).order('created_at', { ascending: true });
    } else {
      query = query.order('created_at', { ascending: false });
    }
    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(mapQuestion);
  }

  async getQuestionById(id) {
    const { data, error } = await this.client.from('questions').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return mapQuestion(data);
  }

  async createQuestion({ prompt, options, correctIndex, category, difficulty, explanation = '', active = true }) {
    const { data, error } = await this.client
      .from('questions')
      .insert({
        prompt,
        options,
        correct_index: correctIndex,
        category,
        difficulty,
        explanation,
        active,
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapQuestion(data);
  }

  async updateQuestion(id, patch) {
    const updatePayload = {};
    if (patch.prompt !== undefined) updatePayload.prompt = patch.prompt;
    if (patch.options !== undefined) updatePayload.options = patch.options;
    if (patch.correctIndex !== undefined) updatePayload.correct_index = patch.correctIndex;
    if (patch.category !== undefined) updatePayload.category = patch.category;
    if (patch.difficulty !== undefined) updatePayload.difficulty = patch.difficulty;
    if (patch.explanation !== undefined) updatePayload.explanation = patch.explanation;
    if (patch.active !== undefined) updatePayload.active = patch.active;

    const { data, error } = await this.client
      .from('questions')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return mapQuestion(data);
  }

  async deleteQuestion(id) {
    const { error, count } = await this.client
      .from('questions')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) throw error;
    return (count || 0) > 0;
  }

  async getParticipantByCode(code) {
    const { data, error } = await this.client
      .from('participants')
      .select('*')
      .ilike('participant_code', code.trim())
      .maybeSingle();
    if (error) throw error;
    return mapParticipant(data);
  }

  async getParticipantById(id) {
    const { data, error } = await this.client.from('participants').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return mapParticipant(data);
  }

  async listParticipants() {
    const { data, error } = await this.client
      .from('participants')
      .select('*')
      .order('registered_at', { ascending: true });
    if (error) throw error;
    return (data || []).map(mapParticipant);
  }

  async createParticipant({ participantCode, fullName, collegeDepartment = '' }) {
    const { data, error } = await this.client
      .from('participants')
      .insert({
        participant_code: participantCode.trim(),
        full_name: fullName.trim(),
        college_department: collegeDepartment.trim(),
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapParticipant(data);
  }

  async updateParticipant(id, patch) {
    const updatePayload = {};
    if (patch.quizQuestionIds !== undefined) updatePayload.quiz_question_ids = patch.quizQuestionIds;
    if (patch.currentIndex !== undefined) updatePayload.current_index = patch.currentIndex;
    if (patch.questionStartedAt !== undefined) updatePayload.question_started_at = patch.questionStartedAt;
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.totalScore !== undefined) updatePayload.total_score = patch.totalScore;
    if (patch.correctCount !== undefined) updatePayload.correct_count = patch.correctCount;
    if (patch.incorrectCount !== undefined) updatePayload.incorrect_count = patch.incorrectCount;
    if (patch.answeredCount !== undefined) updatePayload.answered_count = patch.answeredCount;
    if (patch.totalResponseTimeMs !== undefined) updatePayload.total_response_time_ms = patch.totalResponseTimeMs;
    if (patch.avgResponseTimeMs !== undefined) updatePayload.avg_response_time_ms = patch.avgResponseTimeMs;
    if (patch.completedAt !== undefined) updatePayload.completed_at = patch.completedAt;

    const { data, error } = await this.client
      .from('participants')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return mapParticipant(data);
  }

  async getAnswersByParticipant(participantId) {
    const { data, error } = await this.client
      .from('answers')
      .select('*')
      .eq('participant_id', participantId)
      .order('question_order', { ascending: true });
    if (error) throw error;
    return (data || []).map(mapAnswer);
  }

  async getAnswer(participantId, questionId) {
    const { data, error } = await this.client
      .from('answers')
      .select('*')
      .eq('participant_id', participantId)
      .eq('question_id', questionId)
      .maybeSingle();
    if (error) throw error;
    return mapAnswer(data);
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
    const { data, error } = await this.client
      .from('answers')
      .insert({
        participant_id: participantId,
        question_id: questionId,
        question_order: questionOrder,
        selected_index: selectedIndex,
        is_correct: isCorrect,
        response_time_ms: responseTimeMs,
        points_earned: pointsEarned,
        timed_out: timedOut,
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapAnswer(data);
  }

  async resetLeaderboard({ includeParticipants = false } = {}) {
    await this.client.from('answers').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (includeParticipants) {
      await this.client.from('participants').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    } else {
      await this.client
        .from('participants')
        .update({
          quiz_question_ids: [],
          current_index: 0,
          question_started_at: null,
          status: 'registered',
          total_score: 0,
          correct_count: 0,
          incorrect_count: 0,
          answered_count: 0,
          total_response_time_ms: 0,
          avg_response_time_ms: 0,
          completed_at: null,
        })
        .neq('id', '00000000-0000-0000-0000-000000000000');
    }
  }
}
