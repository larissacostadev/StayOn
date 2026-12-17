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
