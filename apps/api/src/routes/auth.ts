import { Router, type Request } from 'express';
import { z } from 'zod';
import { db, tx } from '../db/index.js';
import { HttpError, notFound, parse } from '../lib/http.js';
import { hashPassword, needsRehash, passwordProblem, sha256, verifyPassword } from '../lib/passwords.js';
import { clearEvents, clientIp, countEvent, eventsSince, rateLimit } from '../lib/rateLimit.js';
import { initialsOf } from '../lib/util.js';
import { PRIVACY_VERSION, recordConsent } from '../services/consent.js';
import { audit, consumeCode, createSession, issueCode, revokeAll, revokeSession, rotateSession } from '../services/auth.js';
import { clearWebCookie, isWeb, readWebCookie, sendTokens } from '../lib/webSession.js';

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

async function uniqueUsername(base: string): Promise<string> {
  const clean = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 16) || 'atleta';
  const root = clean.length >= 3 ? clean : `${clean}fit`;
  for (let i = 0; i < 50; i++) {
    const u = i === 0 ? root : `${root}${Math.floor(Math.random() * 9000 + 1000)}`;
    if (!await db.prepare('SELECT 1 FROM profiles WHERE username = ?').get(u)) return u;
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
  if (await db.prepare('SELECT 1 FROM users WHERE lower(email) = ?').get(b.email)) {
    // Generic on purpose: points to sign in or recovery without confirming more than needed.
    throw new HttpError(409, 'Não foi possível criar a conta com esse e-mail. Se ela já é sua, entre ou recupere a senha.', [{ path: 'email', message: 'Use outro e-mail ou entre na sua conta' }]);
  }
  const hash = await hashPassword(b.password);
  const userId = await tx(async () => {
    const id = Number((await db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'user')`).run(b.email, hash)).lastInsertRowid);
    await db.prepare(`INSERT INTO profiles (user_id, display_name, username, initials, password_changed_at) VALUES (?, ?, ?, ?, UTC_DATE())`)
      .run(id, b.displayName, await uniqueUsername(b.displayName.split(' ')[0] || b.email.split('@')[0]), initialsOf(b.displayName));
    await recordConsent(id, 'terms', true);
    await recordConsent(id, 'health', true);
    // Starts following the suggested profiles, so the feed isn't empty (unfollow any time).
    await db.prepare('INSERT INTO follows (follower_id, following_id) SELECT ?, user_id FROM profiles WHERE featured = 1 AND user_id != ?').run(id, id);
    return id;
  });
  await audit(userId, 'signup', clientIp(req), { terms: TERMS_VERSION });
  await issueCode(userId, b.email, 'verify');
  res.status(201);
  sendTokens(req, res, await createSession(userId, device(req), clientIp(req)), { id: userId, role: 'user' });
});

authPublic.post('/login', loginLimit, async (req, res) => {
  const b = parse(z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(200) }), req.body);
  const key = `login:${sha256(b.email)}`;
  // Same limit for any e-mail, registered or not: it doesn't reveal which ones exist.
  if (await eventsSince(key, 15 * MIN) >= 5) throw new HttpError(429, 'Muitas tentativas para esta conta. Espere 15 minutos ou recupere a senha.');
  const u = await db.prepare('SELECT id, role, password_hash FROM users WHERE lower(email) = ?').get(b.email) as R | undefined;
  const ok = await verifyPassword(b.password, u?.password_hash);
  if (!u || !ok) {
    await countEvent(key);
    await audit(u?.id ?? null, 'login_failed', clientIp(req));
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  await clearEvents(key);
  if (needsRehash(u.password_hash)) await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(b.password), u.id);
  await audit(u.id, 'login', clientIp(req));
  sendTokens(req, res, await createSession(u.id, device(req), clientIp(req)), { id: u.id, role: u.role });
});

authPublic.post('/refresh', refreshLimit, async (req, res) => {
  // The phone sends the token in the body; the web app (PWA) has it only in an HttpOnly cookie.
  const fromCookie = isWeb(req) ? readWebCookie(req) : undefined;
  // Web app opened without a session: nothing to renew (not an error worth retrying).
  if (isWeb(req) && !fromCookie && !req.body?.refreshToken) throw new HttpError(401, 'Entre na sua conta.', undefined, 'no_session');
  const b = parse(z.object({ refreshToken: z.string().min(10).max(200) }), fromCookie ? { refreshToken: fromCookie } : req.body ?? {});
  const r = await rotateSession(b.refreshToken, clientIp(req), !!fromCookie);
  if (!r) throw new HttpError(401, 'Sua sessão terminou. Entre de novo.');
  const u = await db.prepare('SELECT role FROM users WHERE id = ?').get(r.userId) as R;
  sendTokens(req, res, r.tokens, { id: r.userId, role: u.role });
});

const SENT = { ok: true, message: 'Se existir uma conta com esse e-mail, enviamos um código para redefinir a senha.' };

authPublic.post('/password/forgot', forgotLimit, async (req, res) => {
  const b = parse(z.object({ email }), req.body);
  const key = `forgot:${sha256(b.email)}`;
  // At most 3 codes per e-mail per hour; above that we silently stop sending.
  if (await eventsSince(key, 60 * MIN) < 3) {
    await countEvent(key);
    const u = await db.prepare('SELECT id, email FROM users WHERE lower(email) = ?').get(b.email) as R | undefined;
    if (u) { await issueCode(u.id, u.email, 'reset'); await audit(u.id, 'password_reset_requested', clientIp(req)); }
    else console.log('Esqueci a senha: nenhuma conta com esse e-mail (nada enviado).');
  }
  res.json(SENT);
});

authPublic.post('/password/reset', resetLimit, async (req, res) => {
  const b = parse(z.object({ email, code: z.string().trim().min(6).max(20), password: z.string() }), req.body);
  newPassword(b.password, b.email); // checked first, so a weak password doesn't spend the code
  const u = await db.prepare('SELECT id, email FROM users WHERE lower(email) = ?').get(b.email) as R | undefined;
  if (!u || !await consumeCode(u.id, 'reset', b.code)) throw new HttpError(400, 'Código inválido ou expirado. Peça um novo.', [{ path: 'code', message: 'Código inválido ou expirado' }]);
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(b.password), u.id);
  await db.prepare(`UPDATE profiles SET password_changed_at = UTC_DATE() WHERE user_id = ?`).run(u.id);
  // Whoever had the old password is signed out everywhere. Proving access to the e-mail also verifies it.
  const closed = await revokeAll(u.id);
  await db.prepare(`UPDATE users SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP()) WHERE id = ?`).run(u.id);
  await clearEvents(`login:${sha256(b.email)}`);
  await audit(u.id, 'password_reset', clientIp(req), { sessionsClosed: closed });
  res.json({ ok: true, message: 'Senha alterada. Entre com a nova senha.' });
});

// ================================================================== signed in
export const authPrivate = Router();

authPrivate.post('/auth/logout', async (req, res) => {
  await revokeSession(req.sessionId);
  await audit(req.userId, 'logout', clientIp(req));
  clearWebCookie(res);
  res.status(204).end();
});

authPrivate.get('/auth/sessions', async (req, res) => {
  const rows = await db.prepare(`SELECT id, device, ip, created_at, last_used_at FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND refresh_expires_at > ? ORDER BY last_used_at DESC`).all(req.userId, Date.now()) as R[];
  res.json(rows.map((s) => ({ id: s.id, device: s.device || 'Aparelho', createdAt: s.created_at, lastUsedAt: s.last_used_at, current: s.id === req.sessionId })));
});

authPrivate.delete('/auth/sessions/:sid', async (req, res) => {
  const sid = String(req.params.sid);
  const own = await db.prepare('SELECT 1 FROM sessions WHERE id = ? AND user_id = ?').get(sid, req.userId);
  if (!own) throw notFound('Sessão');
  await revokeSession(sid);
  await audit(req.userId, 'session_revoked', clientIp(req));
  res.status(204).end();
});

authPrivate.post('/auth/sessions/revoke-others', async (req, res) => {
  const closed = await revokeAll(req.userId, req.sessionId);
  await audit(req.userId, 'sessions_revoked', clientIp(req), { closed });
  res.json({ closed });
});

const verifyLimit = rateLimit({ name: 'verify', windowMs: 60 * MIN, max: 10, key: (req) => String(req.userId) });

authPrivate.post('/auth/email/send-code', verifyLimit, async (req, res) => {
  const u = await db.prepare('SELECT email, email_verified_at FROM users WHERE id = ?').get(req.userId) as R;
  if (u.email_verified_at) { res.json({ ok: true, verified: true }); return; }
  await issueCode(req.userId, u.email, 'verify');
  res.json({ ok: true, verified: false });
});

authPrivate.post('/auth/email/verify', verifyLimit, async (req, res) => {
  const b = parse(z.object({ code: z.string().trim().min(6).max(20) }), req.body);
  if (!await consumeCode(req.userId, 'verify', b.code)) throw new HttpError(400, 'Código inválido ou expirado. Peça um novo.', [{ path: 'code', message: 'Código inválido ou expirado' }]);
  await db.prepare(`UPDATE users SET email_verified_at = UTC_TIMESTAMP() WHERE id = ?`).run(req.userId);
  await audit(req.userId, 'email_verified', clientIp(req));
  res.json({ ok: true, verified: true });
});
