import Database from 'better-sqlite3';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXERCISE_LIBRARY, photosFor } from './exercise-library.js';
import { DB_PATH } from './paths.js';
import { FOOD_LIBRARY } from './foods.js';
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
  if (!pcols.includes('color_theme')) db.exec("ALTER TABLE profiles ADD COLUMN color_theme TEXT NOT NULL DEFAULT 'aurora'");
  if (!pcols.includes('pro_profile')) db.exec("ALTER TABLE profiles ADD COLUMN pro_profile TEXT NOT NULL DEFAULT '{}'");
  const ecols = (db.prepare('PRAGMA table_info(exercises)').all() as { name: string }[]).map((c) => c.name);
  if (!ecols.includes('media_url_2')) db.exec('ALTER TABLE exercises ADD COLUMN media_url_2 TEXT');
  const mlcols = (db.prepare('PRAGMA table_info(meal_logs)').all() as { name: string }[]).map((c) => c.name);
  const mcols = (db.prepare('PRAGMA table_info(meals)').all() as { name: string }[]).map((c) => c.name);
  if (!mcols.includes('foods')) db.exec('ALTER TABLE meals ADD COLUMN foods TEXT');
  if (!mlcols.includes('option_id')) db.exec('ALTER TABLE meal_logs ADD COLUMN option_id INTEGER REFERENCES meal_options(id) ON DELETE SET NULL');
  if (!mlcols.includes('photo_url')) db.exec('ALTER TABLE meal_logs ADD COLUMN photo_url TEXT');
  if (!mlcols.includes('free')) db.exec('ALTER TABLE meal_logs ADD COLUMN free INTEGER NOT NULL DEFAULT 0');
  if (!mlcols.includes('free_note')) db.exec('ALTER TABLE meal_logs ADD COLUMN free_note TEXT');
  const mscols = (db.prepare('PRAGMA table_info(measurements)').all() as { name: string }[]).map((c) => c.name);
  for (const [c, def] of [['chest_cm', 'REAL'], ['calf_cm', 'REAL'], ['visceral_fat', 'REAL'], ['bmr_kcal', 'REAL'], ['author_id', 'INTEGER REFERENCES users(id) ON DELETE SET NULL']]) if (!mscols.includes(c)) db.exec(`ALTER TABLE measurements ADD COLUMN ${c} ${def}`);
  const ntcols = (db.prepare('PRAGMA table_info(nutrition_targets)').all() as { name: string }[]).map((c) => c.name);
  if (!ntcols.includes('free_meals')) db.exec('ALTER TABLE nutrition_targets ADD COLUMN free_meals INTEGER NOT NULL DEFAULT 1');
  runMigrations();
  syncLibraryPhotos();
  syncRecipes();
  syncFoods();
}

/**
 * Versioned migrations: every file in db/migrations runs once, in name order, inside a transaction,
 * and is recorded in schema_migrations. schema.sql above is the baseline; new changes go in a new file.
 */
export function runMigrations(): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))');
  const done = new Set((db.prepare('SELECT name FROM schema_migrations').all() as { name: string }[]).map((r) => r.name));
  const dir = join(here, 'migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    db.transaction(() => {
      db.exec(readFileSync(join(dir, file), 'utf8'));
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(file);
    })();
  }
}

/** The StayOn food list lives in code (db/foods.ts); missing entries are added by name. */
export function syncFoods(): void {
  const has = db.prepare('SELECT 1 FROM foods WHERE owner_id IS NULL AND name = ?');
  const ins = db.prepare('INSERT INTO foods (owner_id, name, measure, grams, kcal, protein_g, carbs_g, fat_g) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?)');
  for (const f of FOOD_LIBRARY) if (!has.get(f.name)) ins.run(f.name, f.measure, f.grams, f.kcal, f.proteinG, f.carbsG, f.fatG);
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
