import dotenv from 'dotenv';

dotenv.config();

export const CATEGORIES = [
  'Marvel Movies',
  'Avengers & Superhero Teams',
  'Heroes & Villains',
  'Marvel Series',
  'Powers & Origin Stories',
  'Multiverse & Alternate Timelines',
  'Iconic Dialogues & Memorable Scenes',
  'Marvel Comics & Lore',
];

export const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const EVENT_STATUSES = ['waiting', 'live', 'paused', 'ended'];

export const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  sessionSecret: process.env.SESSION_SECRET || 'doomsday-multiverse-dev-secret-key-2026',
  adminPassword: process.env.TRIVIA_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || 'doomsday-admin-2026',
  defaultRegistrationCode: process.env.EVENT_REGISTRATION_CODE || '',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  isSupabaseEnabled: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
};
