import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/**
 * Server configuration. Imported first by everything else, so apps/api/.env is loaded before
 * any module reads process.env. Secrets live only here, on the server: the mobile app never sees them.
 */
const here = dirname(fileURLToPath(import.meta.url));
const API_ROOT = join(here, '..', '..');
try { process.loadEnvFile?.(join(API_ROOT, '.env')); } catch { /* no .env: fine */ }

const env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  STAYON_DATA_DIR: z.string().optional(),
  /**
   * MySQL / TiDB connection: mysql://user:password@host:port/database. Required in production.
   * Hosts other than localhost use TLS. In development it defaults to a local MySQL.
   */
  DATABASE_URL: z.string().url().optional(),
  /** HMAC key for signed file links. Required in production. */
  FILES_SECRET: z.string().min(32).optional(),
  /** Extra secret mixed into one-time codes before hashing. Required in production. */
  AUTH_PEPPER: z.string().min(32).optional(),
  /** Web origins allowed by CORS (the native app sends no Origin). Comma separated. */
  CORS_ORIGINS: z.string().default('http://localhost:8081,http://localhost:19006'),
  /** E-mail: 'console' prints messages in the terminal (development). 'resend' uses the free tier of resend.com. */
  /** 'brevo' (free: 300/day, works on Render's free plan, no domain needed) or 'resend' (needs your own domain). */
  MAIL_PROVIDER: z.enum(['console', 'resend', 'brevo']).default('console'),
  MAIL_FROM: z.string().default('StayOn <nao-responda@stayon.app>'),
  RESEND_API_KEY: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),
  /**
   * Assistant. 'demo' answers from the database with fixed rules (no outside service).
   * Free tiers: 'groq', 'gemini', 'openrouter'. 'anthropic' is paid. The app never switches provider by itself.
   */
  AI_PROVIDER: z.enum(['demo', 'groq', 'gemini', 'openrouter', 'anthropic', 'openai-compatible']).optional(),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  /** Only for 'openai-compatible' (or to point a provider elsewhere, e.g. a local test server). */
  AI_BASE_URL: z.string().url().optional(),
  /** Questions per person per day, and for the whole server per day (keeps inside the free quota). */
  /** Speech-to-text model for dictation and voice calls (Groq: whisper-large-v3-turbo by default). */
  AI_STT_MODEL: z.string().optional(),
  AI_DAILY_LIMIT: z.coerce.number().int().min(1).default(30),
  AI_GLOBAL_DAILY_LIMIT: z.coerce.number().int().min(1).default(500),
  /** Older setup, still accepted: AI_PROVIDER=anthropic with ANTHROPIC_API_KEY. */
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().optional(),
}).parse(process.env);

export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

/** In development, missing secrets are generated once and kept in data/dev-secrets.json (git-ignored). */
function devSecret(name: 'FILES_SECRET' | 'AUTH_PEPPER'): string {
  const given = env[name];
  if (given) return given;
  if (isProd) throw new Error(`Defina ${name} no ambiente do servidor (mínimo 32 caracteres).`);
  const dir = env.STAYON_DATA_DIR ?? join(API_ROOT, 'data');
  const file = join(dir, 'dev-secrets.json');
  let all: Record<string, string> = {};
  try { if (existsSync(file)) all = JSON.parse(readFileSync(file, 'utf8')); } catch { all = {}; }
  if (!all[name]) {
    all[name] = randomBytes(32).toString('base64url');
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(all, null, 2), { mode: 0o600 });
  }
  return all[name];
}

if (isProd && !env.DATABASE_URL) throw new Error('Defina DATABASE_URL no ambiente do servidor (o banco MySQL/TiDB).');
if (isProd && env.MAIL_PROVIDER === 'console') console.warn('⚠️  MAIL_PROVIDER=console em produção: os e-mails não serão enviados.');
if (env.MAIL_PROVIDER === 'resend' && !env.RESEND_API_KEY) throw new Error('MAIL_PROVIDER=resend precisa de RESEND_API_KEY.');
if (env.MAIL_PROVIDER === 'brevo' && !env.BREVO_API_KEY) throw new Error('MAIL_PROVIDER=brevo precisa de BREVO_API_KEY.');
if (env.MAIL_PROVIDER === 'brevo' && !/<[^@\s>]+@[^\s>]+>|^[^@\s]+@[^\s]+$/.test(env.MAIL_FROM)) throw new Error('MAIL_FROM precisa ter o e-mail confirmado no Brevo, ex.: StayOn <voce@gmail.com>.');

export const config = {
  ...env,
  apiRoot: API_ROOT,
  filesSecret: devSecret('FILES_SECRET'),
  authPepper: devSecret('AUTH_PEPPER'),
  databaseUrl: env.DATABASE_URL ?? 'mysql://stayon:stayon@127.0.0.1:3306/stayon',
  /** Running behind HTTPS and a proxy (production or staging). */
  isProdLike: env.NODE_ENV === 'production',
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
};
