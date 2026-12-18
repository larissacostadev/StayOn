import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXERCISE_LIBRARY, photosFor } from './exercise-library.js';
import { DB_PATH } from './paths.js';
import { RECIPES } from './recipes.js';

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
  if (!cols.includes('completion')) db.exec('ALTER TABLE activities ADD COLUMN completion TEXT');
  const pcols = (db.prepare('PRAGMA table_info(profiles)').all() as { name: string }[]).map((c) => c.name);
  if (!pcols.includes('pro_profile')) db.exec("ALTER TABLE profiles ADD COLUMN pro_profile TEXT NOT NULL DEFAULT '{}'");
  const ecols = (db.prepare('PRAGMA table_info(exercises)').all() as { name: string }[]).map((c) => c.name);
  if (!ecols.includes('media_url_2')) db.exec('ALTER TABLE exercises ADD COLUMN media_url_2 TEXT');
  const mlcols = (db.prepare('PRAGMA table_info(meal_logs)').all() as { name: string }[]).map((c) => c.name);
  if (!mlcols.includes('option_id')) db.exec('ALTER TABLE meal_logs ADD COLUMN option_id INTEGER REFERENCES meal_options(id) ON DELETE SET NULL');
  if (!mlcols.includes('photo_url')) db.exec('ALTER TABLE meal_logs ADD COLUMN photo_url TEXT');
  syncLibraryPhotos();
  syncRecipes();
}

/** Library recipes are kept in code (db/recipes.ts) and upserted by slug. */
export function syncRecipes(): void {
  const up = db.prepare(`INSERT INTO recipes (author_id, slug, name, category, minutes, difficulty, portion, ingredients, steps, tip) VALUES (NULL, @slug, @name, @category, @minutes, @difficulty, @portion, @ingredients, @steps, @tip)
    ON CONFLICT(slug) DO UPDATE SET name = excluded.name, category = excluded.category, minutes = excluded.minutes, difficulty = excluded.difficulty, portion = excluded.portion, ingredients = excluded.ingredients, steps = excluded.steps, tip = excluded.tip`);
  for (const r of RECIPES) up.run({ slug: r.key, name: r.name, category: r.category, minutes: r.minutes, difficulty: r.difficulty, portion: r.portion, ingredients: JSON.stringify(r.ingredients), steps: JSON.stringify(r.steps), tip: r.tip ?? '' });
}

/** Library exercises get the bundled photos; media someone uploaded is never overwritten. */
export function syncLibraryPhotos(): void {
  const upd = db.prepare(`UPDATE exercises SET media_url = ?, media_url_2 = ? WHERE owner_id IS NULL AND name = ? AND (media_url IS NULL OR media_url LIKE '/static/%')`);
  for (const e of EXERCISE_LIBRARY) {
    const ph = photosFor(e.name);
    if (ph) upd.run(ph[0], ph[1], e.name);
  }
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
