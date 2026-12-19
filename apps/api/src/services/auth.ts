import { randomUUID } from 'node:crypto';
import { db } from '../db/index.js';
import { hashCode, newCode, newToken, sameHash, sha256 } from '../lib/passwords.js';
import { sendMail } from '../lib/mailer.js';

export const ACCESS_TTL = 15 * 60_000; // 15 min
export const REFRESH_TTL = 30 * 24 * 3600_000; // 30 days, renewed at each use
export const CODE_TTL = 30 * 60_000; // 30 min
export const CODE_MAX_ATTEMPTS = 5;

export type Tokens = { accessToken: string; refreshToken: string; expiresIn: number; sessionId: string };

export function audit(userId: number | null, event: string, ip = '', meta: Record<string, unknown> = {}) {
  db.prepare('INSERT INTO audit_log (user_id, event, ip, meta) VALUES (?, ?, ?, ?)').run(userId, event, ip, JSON.stringify(meta));
}

/** Starts a session for a device and returns its tokens (shown once, stored only as hashes). */
export function createSession(userId: number, device: string, ip: string): Tokens {
  const id = randomUUID();
  const accessToken = newToken('sa'), refreshToken = newToken('sr');
  const now = Date.now();
  db.prepare(`INSERT INTO sessions (id, user_id, access_hash, access_expires_at, refresh_hash, refresh_expires_at, device, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, userId, sha256(accessToken), now + ACCESS_TTL, sha256(refreshToken), now + REFRESH_TTL, device.slice(0, 80), ip);
  return { accessToken, refreshToken, expiresIn: ACCESS_TTL / 1000, sessionId: id };
}

type SessionRow = { id: string; user_id: number; refresh_expires_at: number; revoked_at: string | null };

/**
 * Exchanges a refresh token for new tokens (rotation). Presenting a refresh token that was already
 * rotated means it leaked: that session is revoked.
 */
export function rotateSession(refreshToken: string, ip: string): { tokens: Tokens; userId: number } | null {
  const h = sha256(refreshToken);
  const s = db.prepare('SELECT id, user_id, refresh_expires_at, revoked_at FROM sessions WHERE refresh_hash = ?').get(h) as SessionRow | undefined;
  if (!s) {
    const stolen = db.prepare('SELECT id, user_id FROM sessions WHERE prev_refresh_hash = ? AND revoked_at IS NULL').get(h) as SessionRow | undefined;
    if (stolen) { revokeSession(stolen.id); audit(stolen.user_id, 'refresh_reuse_revoked', ip); }
    return null;
  }
  if (s.revoked_at || s.refresh_expires_at <= Date.now()) return null;
  const accessToken = newToken('sa'), next = newToken('sr');
  const now = Date.now();
  db.prepare(`UPDATE sessions SET access_hash = ?, access_expires_at = ?, prev_refresh_hash = refresh_hash, refresh_hash = ?, refresh_expires_at = ?, ip = ?, last_used_at = datetime('now') WHERE id = ?`)
    .run(sha256(accessToken), now + ACCESS_TTL, sha256(next), now + REFRESH_TTL, ip, s.id);
  return { tokens: { accessToken, refreshToken: next, expiresIn: ACCESS_TTL / 1000, sessionId: s.id }, userId: s.user_id };
}

/** The session behind a valid, unexpired access token. */
export function sessionForAccess(accessToken: string): { id: string; userId: number } | null {
  const s = db.prepare(`SELECT s.id, s.user_id, s.last_used_at FROM sessions s WHERE s.access_hash = ? AND s.revoked_at IS NULL AND s.access_expires_at > ?`)
    .get(sha256(accessToken), Date.now()) as { id: string; user_id: number; last_used_at: string } | undefined;
  if (!s) return null;
  if (Date.parse(`${s.last_used_at.replace(' ', 'T')}Z`) < Date.now() - 60_000) db.prepare(`UPDATE sessions SET last_used_at = datetime('now') WHERE id = ?`).run(s.id);
  return { id: s.id, userId: s.user_id };
}

export function revokeSession(id: string) {
  db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE id = ? AND revoked_at IS NULL`).run(id);
}

/** Signs out every device of the user, except `keep` when given. Returns how many were closed. */
export function revokeAll(userId: number, keep?: string): number {
  return db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL AND id != ?`).run(userId, keep ?? '').changes;
}

/** Expired and revoked sessions are deleted after a while. */
export function pruneSessions() {
  db.prepare(`DELETE FROM sessions WHERE refresh_expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < datetime('now', '-30 days'))`).run(Date.now());
  db.prepare(`DELETE FROM auth_codes WHERE expires_at < ?`).run(Date.now() - 24 * 3600_000);
  // Retention (LGPD): the security log is kept for 1 year.
  db.prepare(`DELETE FROM audit_log WHERE created_at < datetime('now', '-1 year')`).run();
}

// ------------------------------------------------------------------ one-time codes

/** Creates a new code (older unused codes of the same purpose stop working) and e-mails it. */
export function issueCode(userId: number, email: string, purpose: 'reset' | 'verify') {
  const code = newCode();
  db.prepare(`UPDATE auth_codes SET used_at = datetime('now') WHERE user_id = ? AND purpose = ? AND used_at IS NULL`).run(userId, purpose);
  db.prepare('INSERT INTO auth_codes (user_id, purpose, code_hash, expires_at) VALUES (?, ?, ?, ?)').run(userId, purpose, hashCode(code), Date.now() + CODE_TTL);
  const mail = purpose === 'reset'
    ? { subject: 'Seu código para redefinir a senha do StayOn', text: `Use este código para criar uma nova senha no app StayOn:\n\n${code}\n\nEle vale por 30 minutos e só pode ser usado uma vez.\nSe não foi você que pediu, ignore este e-mail: a sua senha continua a mesma.` }
    : { subject: 'Confirme seu e-mail no StayOn', text: `Use este código no app StayOn para confirmar o seu e-mail:\n\n${code}\n\nEle vale por 30 minutos.` };
  // Not awaited: the answer must take the same time whether or not the account exists.
  void sendMail({ to: email, ...mail }).catch((e) => console.error('Falha ao enviar e-mail:', (e as Error).message));
}

/**
 * Checks a code and consumes it on success. Each code allows CODE_MAX_ATTEMPTS tries; after that it
 * is burned and a new one must be requested.
 */
export function consumeCode(userId: number, purpose: 'reset' | 'verify', code: string): boolean {
  const row = db.prepare(`SELECT id, code_hash, attempts FROM auth_codes WHERE user_id = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1`)
    .get(userId, purpose, Date.now()) as { id: number; code_hash: string; attempts: number } | undefined;
  if (!row) return false;
  if (!sameHash(row.code_hash, hashCode(code))) {
    db.prepare(`UPDATE auth_codes SET attempts = attempts + 1, used_at = CASE WHEN attempts + 1 >= ? THEN datetime('now') ELSE NULL END WHERE id = ?`).run(CODE_MAX_ATTEMPTS, row.id);
    return false;
  }
  db.prepare(`UPDATE auth_codes SET used_at = datetime('now') WHERE id = ?`).run(row.id);
  return true;
}
