import os from 'node:os';
import path from 'node:path';
import { config } from '../config.js';
import { SqliteAdapter } from './sqliteAdapter.js';
import { SupabaseAdapter } from './supabaseAdapter.js';

export function createDatabase(options = {}) {
  if (!options.sqlitePath && config.isSupabaseEnabled) {
    console.log('[DB] Using Supabase PostgreSQL adapter');
    return new SupabaseAdapter(config.supabaseUrl, config.supabaseServiceRoleKey);
  }
  const defaultDbPath = process.env.VERCEL
    ? path.join(os.tmpdir(), 'doomsday.db')
    : path.resolve(process.cwd(), 'data', 'doomsday.db');
  const dbPath = options.sqlitePath || process.env.TRIVIA_SQLITE_DB_PATH || defaultDbPath;
  console.log(`[DB] Using local SQLite adapter (${dbPath})`);
  return new SqliteAdapter(dbPath);
}
