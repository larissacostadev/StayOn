import { AsyncLocalStorage } from 'node:async_hooks';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from 'mysql2/promise';
import { config } from '../lib/config.js';
import { ACHIEVEMENTS } from './achievements.js';
import { EXERCISE_LIBRARY, photosFor } from './exercise-library.js';
import { STARTER_TEMPLATES, targetsOf } from './diet-templates.js';
import { FOOD_LIBRARY } from './foods.js';
import { RECIPES } from './recipes.js';

export { API_ROOT, DATA_DIR } from './paths.js';
const here = dirname(fileURLToPath(import.meta.url));

/**
 * MySQL / TiDB access. The API keeps the familiar `db.prepare(sql).get / all / run` shape, but every call
 * returns a Promise. Placeholders are `?` (or `@name` with one object argument). Times written by the
 * database are UTC; the connection runs in time_zone '+00:00' and returns DATETIME as 'YYYY-MM-DD HH:MM:SS'.
 */
function poolOptions(urlText: string): mysql.PoolOptions {
  const url = new URL(urlText);
  const local = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ''),
    // Cloud databases (TiDB Cloud) only accept encrypted connections, checked against public CAs.
    ssl: local && url.searchParams.get('ssl') !== 'true' ? undefined : { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    // Local MySQL 8 without TLS: the password exchange needs the server key (only on this machine).
    allowPublicKeyRetrieval: local,
    connectionLimit: Number(url.searchParams.get('connectionLimit') ?? 5),
    waitForConnections: true,
    enableKeepAlive: true,
    charset: 'utf8mb4',
    timezone: 'Z',
    dateStrings: true,
    decimalNumbers: true,
    supportBigNumbers: true,
    multipleStatements: true,
  };
}

export const pool: Pool = mysql.createPool(poolOptions(config.databaseUrl));
pool.on('connection', (c) => { c.query("SET time_zone = '+00:00'"); });

export type Row = Record<string, any>;
type Runner = Pool | PoolConnection;
const txConn = new AsyncLocalStorage<PoolConnection>();
const runner = (): Runner => txConn.getStore() ?? pool;

/** Turns `@name` placeholders (outside quotes) into `?` and remembers their order. */
function compile(sql: string): { text: string; names: string[] | null } {
  if (!sql.includes('@')) return { text: sql, names: null };
  const names: string[] = [];
  let out = '';
  let quote: string | null = null;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    if (quote) { out += ch; if (ch === quote) quote = null; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; out += ch; continue; }
    const m = ch === '@' ? /^@([A-Za-z_][A-Za-z0-9_]*)/.exec(sql.slice(i)) : null;
    if (m) { names.push(m[1]!); out += '?'; i += m[0].length - 1; continue; }
    out += ch;
  }
  return { text: out, names: names.length ? names : null };
}

function bind(names: string[] | null, args: unknown[]): unknown[] {
  if (names) {
    const obj = (args[0] ?? {}) as Record<string, unknown>;
    return names.map((n) => (obj[n] === undefined ? null : obj[n]));
  }
  const list = args.length === 1 && Array.isArray(args[0]) ? (args[0] as unknown[]) : args;
  return list.map((v) => (v === undefined ? null : v));
}

export type RunResult = { lastInsertRowid: number; changes: number };
export interface Statement {
  get<T = Row>(...args: unknown[]): Promise<T | undefined>;
  all<T = Row>(...args: unknown[]): Promise<T[]>;
  run(...args: unknown[]): Promise<RunResult>;
}

async function query(sql: string, params: unknown[]): Promise<unknown> {
  const [rows] = await runner().query(sql, params);
  return rows;
}

export const db = {
  prepare(sql: string): Statement {
    const { text, names } = compile(sql);
    return {
      get: async <T,>(...args: unknown[]) => ((await query(text, bind(names, args))) as T[])[0],
      all: async <T,>(...args: unknown[]) => (await query(text, bind(names, args))) as T[],
      run: async (...args: unknown[]) => {
        const r = (await query(text, bind(names, args))) as ResultSetHeader;
        return { lastInsertRowid: Number(r.insertId), changes: Number(r.affectedRows) };
      },
    };
  },
  /** Runs one or more statements (no parameters). */
  async exec(sql: string): Promise<void> { await runner().query(sql); },
};

/**
 * Runs `fn` in one transaction: every db call inside it (in any module) uses the same connection.
 * Nested calls join the outer transaction.
 */
export async function tx<T>(fn: () => Promise<T>): Promise<T> {
  if (txConn.getStore()) return fn();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const out = await txConn.run(conn, fn);
    await conn.commit();
    return out;
  } catch (e) {
    await conn.rollback().catch(() => undefined);
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * Versioned migrations: every file in db/migrations runs once, in name order, and is recorded in
 * schema_migrations. 001_base.sql is the baseline; new changes go in a new file.
 * (MySQL commits each schema change on its own: keep one change per file.)
 */
export async function runMigrations(): Promise<void> {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(191) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  const done = new Set((await db.prepare('SELECT name FROM schema_migrations').all<{ name: string }>()).map((r) => r.name));
  const dir = join(here, 'migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    await db.exec(readFileSync(join(dir, file), 'utf8'));
    await db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(file);
  }
}

/** Drops every table (used by `npm run db:reset` and the tests). */
export async function dropAll(): Promise<void> {
  const tables = await db.prepare('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()').all<{ t: string }>();
  if (!tables.length) return;
  await db.exec(`SET FOREIGN_KEY_CHECKS = 0; DROP TABLE IF EXISTS ${tables.map((r) => `\`${r.t}\``).join(', ')}; SET FOREIGN_KEY_CHECKS = 1;`);
}

/** The StayOn food list lives in code (db/foods.ts); missing entries are added by name. */
export async function syncFoods(): Promise<void> {
  const have = new Set((await db.prepare('SELECT name FROM foods WHERE owner_id IS NULL').all<{ name: string }>()).map((r) => r.name));
  const missing = FOOD_LIBRARY.filter((f) => !have.has(f.name));
  if (!missing.length) return;
  await db.prepare(`INSERT INTO foods (owner_id, name, measure, grams, kcal, protein_g, carbs_g, fat_g) VALUES ${missing.map(() => '(NULL, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`)
    .run(missing.flatMap((f) => [f.name, f.measure, f.grams, f.kcal, f.proteinG, f.carbsG, f.fatG]));
}

/** Library recipes are kept in code (db/recipes.ts) and upserted by slug. */
export async function syncRecipes(): Promise<void> {
  if (!RECIPES.length) return;
  await db.prepare(`INSERT INTO recipes (author_id, slug, name, category, minutes, difficulty, portion, ingredients, steps, tip, photo_url) VALUES ${RECIPES.map(() => '(NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}
    ON DUPLICATE KEY UPDATE name = VALUES(name), category = VALUES(category), minutes = VALUES(minutes), difficulty = VALUES(difficulty), portion = VALUES(portion), ingredients = VALUES(ingredients), steps = VALUES(steps), tip = VALUES(tip), photo_url = VALUES(photo_url)`)
    .run(RECIPES.flatMap((r) => [r.key, r.name, r.category, r.minutes, r.difficulty, r.portion, JSON.stringify(r.ingredients), JSON.stringify(r.steps), r.tip ?? '', r.photo ?? null]));
}

/** The StayOn exercise library lives in code (db/exercise-library.ts); missing entries are added by name. */
export async function syncExercises(): Promise<void> {
  const have = new Set((await db.prepare('SELECT name FROM exercises WHERE owner_id IS NULL').all<{ name: string }>()).map((r) => r.name));
  const missing = EXERCISE_LIBRARY.filter((e) => !have.has(e.name));
  if (!missing.length) return;
  await db.prepare(`INSERT INTO exercises (owner_id, name, muscle_group, category, equipment, description, instructions, difficulty) VALUES ${missing.map(() => '(NULL, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`)
    .run(missing.flatMap((e) => [e.name, e.muscle_group, e.category, e.equipment, e.description, e.instructions, e.difficulty]));
}

/** Achievement definitions (db/achievements.ts), added by code. */
export async function syncAchievements(): Promise<void> {
  await db.prepare(`INSERT IGNORE INTO achievements (code, title, icon, kind) VALUES ${ACHIEVEMENTS.map(() => '(?, ?, ?, ?)').join(', ')}`).run(ACHIEVEMENTS.flat());
}

/** Library exercises get the bundled photos; media someone uploaded is never overwritten. */
export async function syncLibraryPhotos(): Promise<void> {
  const rows = (await db.prepare(`SELECT id, name, media_url, media_url_2 FROM exercises WHERE owner_id IS NULL AND (media_url IS NULL OR media_url LIKE '/static/%')`).all<Row>());
  for (const r of rows) {
    const ph = photosFor(r.name);
    if (ph && (ph[0] !== r.media_url || ph[1] !== r.media_url_2)) await db.prepare('UPDATE exercises SET media_url = ?, media_url_2 = ? WHERE id = ?').run(ph[0], ph[1], r.id);
  }
}

/** StayOn starting diet templates (db/diet-templates.ts), upserted by slug, with the ids of the StayOn foods. */
export async function syncDietTemplates(): Promise<void> {
  const ids = new Map((await db.prepare('SELECT id, name FROM foods WHERE owner_id IS NULL').all<{ id: number; name: string }>()).map((r) => [r.name, r.id]));
  for (const t of STARTER_TEMPLATES) {
    const meals = t.meals.map((m) => ({ ...m, foods: m.foods.map((f) => ({ ...f, foodId: ids.get(f.name) ?? null })) }));
    await db.prepare(`INSERT INTO diet_templates (pro_id, slug, name, description, targets, meals) VALUES (NULL, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), targets = VALUES(targets), meals = VALUES(meals)`)
      .run(t.slug, t.name, t.description, JSON.stringify(targetsOf(meals, t.waterMl)), JSON.stringify(meals));
  }
}

export async function applySchema(): Promise<void> {
  await runMigrations();
  await syncExercises();
  await syncLibraryPhotos();
  await syncAchievements();
  await syncRecipes();
  await syncFoods();
  await syncDietTemplates();
}

/** The database is ready (migrations applied) before any route runs: importers wait for it. */
await applySchema();

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
