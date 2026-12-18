import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_PATH } from './paths.js';

export { API_ROOT, DATA_DIR, DB_PATH, UPLOADS_DIR } from './paths.js';
const here = dirname(fileURLToPath(import.meta.url));

mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function applySchema(): void {
  db.exec(readFileSync(join(here, 'schema.sql'), 'utf8'));
  // Lightweight migrations for databases created by older versions
  const cols = (db.prepare('PRAGMA table_info(activities)').all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes('route')) db.exec('ALTER TABLE activities ADD COLUMN route TEXT');
  const pcols = (db.prepare('PRAGMA table_info(profiles)').all() as { name: string }[]).map((c) => c.name);
  if (!pcols.includes('pro_profile')) db.exec("ALTER TABLE profiles ADD COLUMN pro_profile TEXT NOT NULL DEFAULT '{}'");
}

applySchema();

/** Run several statements atomically. */
export function tx<T>(fn: () => T): T {
  return db.transaction(fn)();
}

export type Row = Record<string, unknown>;

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
