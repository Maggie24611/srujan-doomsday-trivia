import path from 'node:path';
import { config } from '../config.js';
import { SqliteAdapter } from './sqliteAdapter.js';
import { SupabaseAdapter } from './supabaseAdapter.js';

export function createDatabase(options = {}) {
  if (!options.sqlitePath && config.isSupabaseEnabled) {
    console.log('[DB] Using Supabase PostgreSQL adapter');
    return new SupabaseAdapter(config.supabaseUrl, config.supabaseServiceRoleKey);
  }
  const dbPath = options.sqlitePath || path.resolve(process.cwd(), 'data', 'doomsday.db');
  console.log(`[DB] Using local SQLite adapter (${dbPath})`);
  return new SqliteAdapter(dbPath);
}
