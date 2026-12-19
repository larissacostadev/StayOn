import { Router, type Request } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { HttpError, notFound, parse } from '../lib/http.js';
import { hashPassword, needsRehash, passwordProblem, sha256, verifyPassword } from '../lib/passwords.js';
import { clearEvents, clientIp, countEvent, eventsSince, rateLimit } from '../lib/rateLimit.js';
import { initialsOf } from '../lib/util.js';
import { PRIVACY_VERSION, recordConsent } from '../services/consent.js';
import { audit, consumeCode, createSession, issueCode, revokeAll, revokeSession, rotateSession } from '../services/auth.js';

type R = Record<string, any>;
const MIN = 60_000;
const TERMS_VERSION = PRIVACY_VERSION;

const email = z.string().trim().toLowerCase().email('E-mail inválido').max(254);
const device = (req: Request) => String(req.header('x-device-name') ?? req.header('user-agent') ?? '').slice(0, 80);
const newPassword = (pwd: string, mail?: string | null) => {
  const p = passwordProblem(pwd, mail);
  if (p) throw new HttpError(400, p, [{ path: 'password', message: p }]);
};

// ================================================================== public: no session needed
export const authPublic = Router();

const signUpLimit = rateLimit({ name: 'signup', windowMs: 60 * MIN, max: 10 });
const loginLimit = rateLimit({ name: 'login', windowMs: 15 * MIN, max: 30 });
const forgotLimit = rateLimit({ name: 'forgot', windowMs: 60 * MIN, max: 10 });
const resetLimit = rateLimit({ name: 'reset', windowMs: 60 * MIN, max: 20 });
const refreshLimit = rateLimit({ name: 'refresh', windowMs: 15 * MIN, max: 120 });

function uniqueUsername(base: string): string {
  const clean = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 16) || 'atleta';
  const root = clean.length >= 3 ? clean : `${clean}fit`;
  for (let i = 0; i < 50; i++) {
    const u = i === 0 ? root : `${root}${Math.floor(Math.random() * 9000 + 1000)}`;
    if (!db.prepare('SELECT 1 FROM profiles WHERE username = ?').get(u)) return u;
  }
  return `${root}${Date.now().toString(36)}`;
}

authPublic.post('/register', signUpLimit, async (req, res) => {
  const b = parse(z.object({
    email,
    password: z.string(),
    displayName: z.string().trim().min(2, 'Como podemos te chamar?').max(40),
    acceptTerms: z.literal(true, { message: 'Aceite os termos para continuar' }),
    // Separate, specific consent for health data (LGPD art. 11). Required: the app is built around it.
    acceptHealth: z.literal(true, { message: 'Autorize o uso dos dados de saúde para continuar' }),
  }), req.body);
  newPassword(b.password, b.email);
  if (db.prepare('SELECT 1 FROM users WHERE lower(email) = ?').get(b.email)) {
    // Generic on purpose: points to sign in or recovery without confirming more than needed.
    throw new HttpError(409, 'Não foi possível criar a conta com esse e-mail. Se ela já é sua, entre ou recupere a senha.', [{ path: 'email', message: 'Use outro e-mail ou entre na sua conta' }]);
  }
  const hash = await hashPassword(b.password);
  const userId = db.transaction(() => {
    const id = Number(db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'user')`).run(b.email, hash).lastInsertRowid);
    db.prepare(`INSERT INTO profiles (user_id, display_name, username, initials, password_changed_at) VALUES (?, ?, ?, ?, date('now'))`)
      .run(id, b.displayName, uniqueUsername(b.displayName.split(' ')[0] || b.email.split('@')[0]), initialsOf(b.displayName));
    recordConsent(id, 'terms', true);
    recordConsent(id, 'health', true);
    return id;
  })();
  audit(userId, 'signup', clientIp(req), { terms: TERMS_VERSION });
  issueCode(userId, b.email, 'verify');
  res.status(201).json({ ...createSession(userId, device(req), clientIp(req)), user: { id: userId, role: 'user' } });
});

authPublic.post('/login', loginLimit, async (req, res) => {
  const b = parse(z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(200) }), req.body);
  const key = `login:${sha256(b.email)}`;
  // Same limit for any e-mail, registered or not: it doesn't reveal which ones exist.
  if (eventsSince(key, 15 * MIN) >= 5) throw new HttpError(429, 'Muitas tentativas para esta conta. Espere 15 minutos ou recupere a senha.');
  const u = db.prepare('SELECT id, role, password_hash FROM users WHERE lower(email) = ?').get(b.email) as R | undefined;
  const ok = await verifyPassword(b.password, u?.password_hash);
  if (!u || !ok) {
    countEvent(key);
    audit(u?.id ?? null, 'login_failed', clientIp(req));
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  clearEvents(key);
  if (needsRehash(u.password_hash)) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(b.password), u.id);
  audit(u.id, 'login', clientIp(req));
  res.json({ ...createSession(u.id, device(req), clientIp(req)), user: { id: u.id, role: u.role } });
});

authPublic.post('/refresh', refreshLimit, (req, res) => {
  const b = parse(z.object({ refreshToken: z.string().min(10).max(200) }), req.body);
  const r = rotateSession(b.refreshToken, clientIp(req));
  if (!r) throw new HttpError(401, 'Sua sessão terminou. Entre de novo.');
  const u = db.prepare('SELECT role FROM users WHERE id = ?').get(r.userId) as R;
  res.json({ ...r.tokens, user: { id: r.userId, role: u.role } });
});

const SENT = { ok: true, message: 'Se existir uma conta com esse e-mail, enviamos um código para redefinir a senha.' };

authPublic.post('/password/forgot', forgotLimit, (req, res) => {
  const b = parse(z.object({ email }), req.body);
  const key = `forgot:${sha256(b.email)}`;
  // At most 3 codes per e-mail per hour; above that we silently stop sending.
  if (eventsSince(key, 60 * MIN) < 3) {
    countEvent(key);
    const u = db.prepare('SELECT id, email FROM users WHERE lower(email) = ?').get(b.email) as R | undefined;
    if (u) { issueCode(u.id, u.email, 'reset'); audit(u.id, 'password_reset_requested', clientIp(req)); }
  }
  res.json(SENT);
});

authPublic.post('/password/reset', resetLimit, async (req, res) => {
  const b = parse(z.object({ email, code: z.string().trim().min(6).max(20), password: z.string() }), req.body);
  newPassword(b.password, b.email); // checked first, so a weak password doesn't spend the code
  const u = db.prepare('SELECT id, email FROM users WHERE lower(email) = ?').get(b.email) as R | undefined;
  if (!u || !consumeCode(u.id, 'reset', b.code)) throw new HttpError(400, 'Código inválido ou expirado. Peça um novo.', [{ path: 'code', message: 'Código inválido ou expirado' }]);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(b.password), u.id);
  db.prepare(`UPDATE profiles SET password_changed_at = date('now') WHERE user_id = ?`).run(u.id);
  // Whoever had the old password is signed out everywhere. Proving access to the e-mail also verifies it.
  const closed = revokeAll(u.id);
  db.prepare(`UPDATE users SET email_verified_at = COALESCE(email_verified_at, datetime('now')) WHERE id = ?`).run(u.id);
  clearEvents(`login:${sha256(b.email)}`);
  audit(u.id, 'password_reset', clientIp(req), { sessionsClosed: closed });
  res.json({ ok: true, message: 'Senha alterada. Entre com a nova senha.' });
});

// ================================================================== signed in
export const authPrivate = Router();

authPrivate.post('/auth/logout', (req, res) => {
  revokeSession(req.sessionId);
  audit(req.userId, 'logout', clientIp(req));
  res.status(204).end();
});

authPrivate.get('/auth/sessions', (req, res) => {
  const rows = db.prepare(`SELECT id, device, ip, created_at, last_used_at FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND refresh_expires_at > ? ORDER BY last_used_at DESC`).all(req.userId, Date.now()) as R[];
  res.json(rows.map((s) => ({ id: s.id, device: s.device || 'Aparelho', createdAt: s.created_at, lastUsedAt: s.last_used_at, current: s.id === req.sessionId })));
});

authPrivate.delete('/auth/sessions/:sid', (req, res) => {
  const sid = String(req.params.sid);
  const own = db.prepare('SELECT 1 FROM sessions WHERE id = ? AND user_id = ?').get(sid, req.userId);
  if (!own) throw notFound('Sessão');
  revokeSession(sid);
  audit(req.userId, 'session_revoked', clientIp(req));
  res.status(204).end();
});

authPrivate.post('/auth/sessions/revoke-others', (req, res) => {
  const closed = revokeAll(req.userId, req.sessionId);
  audit(req.userId, 'sessions_revoked', clientIp(req), { closed });
  res.json({ closed });
});

const verifyLimit = rateLimit({ name: 'verify', windowMs: 60 * MIN, max: 10, key: (req) => String(req.userId) });

authPrivate.post('/auth/email/send-code', verifyLimit, (req, res) => {
  const u = db.prepare('SELECT email, email_verified_at FROM users WHERE id = ?').get(req.userId) as R;
  if (u.email_verified_at) { res.json({ ok: true, verified: true }); return; }
  issueCode(req.userId, u.email, 'verify');
  res.json({ ok: true, verified: false });
});

authPrivate.post('/auth/email/verify', verifyLimit, (req, res) => {
  const b = parse(z.object({ code: z.string().trim().min(6).max(20) }), req.body);
  if (!consumeCode(req.userId, 'verify', b.code)) throw new HttpError(400, 'Código inválido ou expirado. Peça um novo.', [{ path: 'code', message: 'Código inválido ou expirado' }]);
  db.prepare(`UPDATE users SET email_verified_at = datetime('now') WHERE id = ?`).run(req.userId);
  audit(req.userId, 'email_verified', clientIp(req));
  res.json({ ok: true, verified: true });
});
