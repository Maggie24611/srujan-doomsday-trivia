-- DOOMSDAY: THE ULTIMATE MARVEL TRIVIA
-- Supabase PostgreSQL Schema
-- Run this SQL in your Supabase SQL Editor when deploying with Supabase.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Event Configuration (singleton row id = 1)
CREATE TABLE IF NOT EXISTS event_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  event_title TEXT NOT NULL DEFAULT 'DOOMSDAY: THE ULTIMATE MARVEL TRIVIA',
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'live', 'paused', 'ended')),
  questions_per_quiz INTEGER NOT NULL DEFAULT 20 CHECK (questions_per_quiz >= 1 AND questions_per_quiz <= 100),
  question_timer_sec INTEGER NOT NULL DEFAULT 90 CHECK (question_timer_sec >= 10 AND question_timer_sec <= 300),
  countdown_target TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours'),
  registration_code TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Trivia Questions
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt TEXT NOT NULL,
  options JSONB NOT NULL CHECK (jsonb_array_length(options) = 4),
  correct_index INTEGER NOT NULL CHECK (correct_index >= 0 AND correct_index <= 3),
  category TEXT NOT NULL CHECK (category IN (
    'Marvel Movies',
    'Avengers & Superhero Teams',
    'Heroes & Villains',
    'Marvel Series',
    'Powers & Origin Stories',
    'Multiverse & Alternate Timelines',
    'Iconic Dialogues & Memorable Scenes',
    'Marvel Comics & Lore'
  )),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  explanation TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Participants
CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  college_department TEXT DEFAULT '',
  quiz_question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  current_index INTEGER NOT NULL DEFAULT 0,
  question_started_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'in_progress', 'completed')),
  total_score INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  answered_count INTEGER NOT NULL DEFAULT 0,
  total_response_time_ms BIGINT NOT NULL DEFAULT 0,
  avg_response_time_ms INTEGER NOT NULL DEFAULT 0,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_participants_code ON participants (participant_code);
CREATE INDEX IF NOT EXISTS idx_participants_leaderboard ON participants (total_score DESC, correct_count DESC, avg_response_time_ms ASC);

-- 4. Answers (immutable per participant + question)
CREATE TABLE IF NOT EXISTS answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL,
  selected_index INTEGER, -- NULL if timed out / unanswered
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  response_time_ms INTEGER NOT NULL DEFAULT 0,
  points_earned INTEGER NOT NULL DEFAULT 0,
  timed_out BOOLEAN NOT NULL DEFAULT FALSE,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (participant_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_answers_participant ON answers (participant_id, question_order);

-- Enable Row Level Security (backend uses service_role key; anon clients cannot read correct_index or tamper with scores)
ALTER TABLE event_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE answers ENABLE ROW LEVEL SECURITY;

-- Public read access ONLY for safe event_config fields if needed; all quiz & admin writes go through Express backend with service_role.
DROP POLICY IF EXISTS "Public read event_config" ON event_config;
CREATE POLICY "Public read event_config" ON event_config FOR SELECT USING (true);

-- Insert default event config row
INSERT INTO event_config (id, status, questions_per_quiz, question_timer_sec)
VALUES (1, 'waiting', 20, 90)
ON CONFLICT (id) DO NOTHING;
