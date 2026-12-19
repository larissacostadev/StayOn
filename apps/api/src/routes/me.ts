import { Router } from 'express';
import { z } from 'zod';
import { db, tx, parseJson } from '../db/index.js';
import { HttpError, parse } from '../lib/http.js';
import { deleteUpload, publicUrl, upload } from '../lib/upload.js';
import { initialsOf, today } from '../lib/util.js';
import { hashPassword, passwordProblem, verifyPassword } from '../lib/passwords.js';
import { clientIp } from '../lib/rateLimit.js';
import { audit, issueCode, revokeAll } from '../services/auth.js';
import { PURPOSES, accountFiles, consentState, deleteHealthData, recordConsent } from '../services/consent.js';
import { achievementsOf, dayStreak, levelOf, followCounts, weekStreak, weekSummary } from '../services/stats.js';

export const me = Router();

type P = Record<string, any>;

export async function serializeProfile(userId: number) {
  const p = await db.prepare(`SELECT p.*, u.email, u.role, u.email_verified_at FROM profiles p JOIN users u ON u.id = p.user_id WHERE p.user_id = ?`).get(userId) as P | undefined;
  if (!p) throw new HttpError(404, 'Perfil não encontrado.');
  return {
    id: userId, email: p.email, emailVerified: !!p.email_verified_at, role: p.role,
    displayName: p.display_name, fullName: p.full_name, username: p.username, initials: p.initials, bio: p.bio, city: p.city,
    avatarUrl: p.avatar_url, avatarTone: p.avatar_tone, level: (await levelOf(userId)).label, startLevel: p.level, focusModality: p.focus_modality,
    modalities: parseJson<string[]>(p.modalities, []), goals: parseJson<string[]>(p.goals, []), trainingDays: parseJson<number[]>(p.training_days, []), reminderSlot: p.reminder_slot,
    phone: p.phone, birthDate: p.birth_date, sex: p.sex, heightCm: p.height_cm, address: parseJson<Record<string, string>>(p.address, {}),
    showLevel: !!p.show_level, showStreak: !!p.show_streak, theme: p.theme, colorTheme: p.color_theme ?? 'aurora', unitsDistance: p.units_distance, unitsWeight: p.units_weight,
    notifications: parseJson<Record<string, boolean>>(p.notifications, {}), privacy: p.privacy, hideRouteEnds: !!p.hide_route_ends,
    weeklyGoal: p.weekly_goal, proTitle: p.pro_title, onboardingDone: !!p.onboarding_done, passwordChangedAt: p.password_changed_at,
    proProfile: parseJson<Record<string, unknown>>(p.pro_profile, {}),
  };
}

me.get('/', async (req, res) => {
  const profile = await serializeProfile(req.userId);
  const coaches = await db.prepare(`SELECT c.kind, p.user_id AS id, p.display_name AS name, p.initials, p.avatar_tone AS tone, p.avatar_url AS avatarUrl, p.pro_title AS title
    FROM coaching c JOIN profiles p ON p.user_id = c.pro_id WHERE c.client_id = ?`).all(req.userId);
  const sub = { plan: 'StayOn Pro', trialEndsAt: null as string | null, status: 'trial' };
  res.json({ profile, counts: await followCounts(req.userId), streakDays: await dayStreak(req.userId), weekStreak: await weekStreak(req.userId), week: await weekSummary(req.userId),
    medals: (await achievementsOf(req.userId)).filter((a) => a.earned && a.kind === 'medal').length, coaches, subscription: sub });
});

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Nome muito curto').max(40).optional(),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._]{3,24}$/, 'Use de 3 a 24 letras, números, ponto ou _').optional(),
  bio: z.string().max(150, 'Bio com no máximo 150 caracteres').optional(),
  city: z.string().max(60).optional(),
  modalities: z.array(z.string()).max(8).optional(),
  showLevel: z.boolean().optional(),
  showStreak: z.boolean().optional(),
});

me.patch('/profile', async (req, res) => {
  const b = parse(profileSchema, req.body);
  if (b.username) {
    const taken = await db.prepare('SELECT 1 FROM profiles WHERE username = ? AND user_id != ?').get(b.username, req.userId);
    if (taken) throw new HttpError(409, 'Esse nome de usuário já está em uso.');
  }
  const map: Record<string, unknown> = {
    display_name: b.displayName, username: b.username, bio: b.bio, city: b.city,
    modalities: b.modalities && JSON.stringify(b.modalities), show_level: b.showLevel === undefined ? undefined : Number(b.showLevel), show_streak: b.showStreak === undefined ? undefined : Number(b.showStreak),
    initials: b.displayName ? initialsOf(b.displayName) : undefined,
  };
  await update(req.userId, map);
  res.json(await serializeProfile(req.userId));
});

me.get('/username-available', async (req, res) => {
  const u = String(req.query.u ?? '').toLowerCase();
  const ok = /^[a-z0-9._]{3,24}$/.test(u) && !await db.prepare('SELECT 1 FROM profiles WHERE username = ? AND user_id != ?').get(u, req.userId);
  res.json({ available: ok });
});

const personalSchema = z.object({
  fullName: z.string().trim().min(3).max(80).optional(),
  email: z.string().trim().email('E-mail inválido').optional(),
  phone: z.string().trim().max(20).optional().nullable(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD').optional().nullable(),
  sex: z.enum(['Feminino', 'Masculino', 'Não dizer']).optional().nullable(),
  heightCm: z.number().min(100).max(250).optional().nullable(),
  address: z.object({ cep: z.string().max(10), street: z.string().max(80), number: z.string().max(10), complement: z.string().max(40), city: z.string().max(60) }).partial().optional(),
});

me.patch('/personal', async (req, res) => {
  const b = parse(personalSchema, req.body);
  if (b.email) {
    const taken = await db.prepare('SELECT 1 FROM users WHERE lower(email) = lower(?) AND id != ?').get(b.email, req.userId);
    if (taken) throw new HttpError(409, 'Esse e-mail já está em uso.');
    const cur = (await db.prepare('SELECT email FROM users WHERE id = ?').get(req.userId) as P).email as string;
    if (cur.toLowerCase() !== b.email.toLowerCase()) {
      await db.prepare('UPDATE users SET email = ?, email_verified_at = NULL WHERE id = ?').run(b.email.toLowerCase(), req.userId);
      await audit(req.userId, 'email_changed', clientIp(req));
      await issueCode(req.userId, b.email.toLowerCase(), 'verify');
    }
  }
  await update(req.userId, { full_name: b.fullName, phone: b.phone, birth_date: b.birthDate, sex: b.sex, height_cm: b.heightCm, address: b.address && JSON.stringify(b.address) });
  res.json(await serializeProfile(req.userId));
});

const settingsSchema = z.object({
  theme: z.enum(['light', 'dark', 'auto']).optional(),
  colorTheme: z.enum(['aurora', 'brasa']).optional(),
  unitsDistance: z.enum(['km', 'mi']).optional(),
  unitsWeight: z.enum(['kg', 'lb']).optional(),
  notifications: z.object({ reminders: z.boolean(), messages: z.boolean(), reactions: z.boolean(), news: z.boolean() }).partial().optional(),
  privacy: z.enum(['public', 'followers']).optional(),
  hideRouteEnds: z.boolean().optional(),
  weeklyGoal: z.number().int().min(1).max(7).optional(),
  trainingDays: z.array(z.number().int().min(0).max(6)).optional(),
  reminderSlot: z.string().max(30).optional(),
});

me.patch('/settings', async (req, res) => {
  const b = parse(settingsSchema, req.body);
  let notifications: string | undefined;
  if (b.notifications) {
    const cur = parseJson<Record<string, boolean>>((await db.prepare('SELECT notifications FROM profiles WHERE user_id = ?').get(req.userId) as P).notifications, {});
    notifications = JSON.stringify({ ...cur, ...b.notifications });
  }
  await update(req.userId, { theme: b.theme, color_theme: b.colorTheme, units_distance: b.unitsDistance, units_weight: b.unitsWeight, notifications, privacy: b.privacy,
    hide_route_ends: b.hideRouteEnds === undefined ? undefined : Number(b.hideRouteEnds), weekly_goal: b.weeklyGoal, training_days: b.trainingDays && JSON.stringify(b.trainingDays), reminder_slot: b.reminderSlot });
  res.json(await serializeProfile(req.userId));
});

me.post('/avatar', upload.single('photo', 'image'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Envie uma foto.');
  if (!req.file.mimetype.startsWith('image/')) throw new HttpError(415, 'A foto de perfil precisa ser uma imagem.');
  const old = (await db.prepare('SELECT avatar_url FROM profiles WHERE user_id = ?').get(req.userId) as P).avatar_url;
  await db.prepare('UPDATE profiles SET avatar_url = ? WHERE user_id = ?').run(publicUrl(req.file.filename), req.userId);
  await deleteUpload(old);
  res.json(await serializeProfile(req.userId));
});

me.delete('/avatar', async (req, res) => {
  const old = (await db.prepare('SELECT avatar_url FROM profiles WHERE user_id = ?').get(req.userId) as P).avatar_url;
  await db.prepare('UPDATE profiles SET avatar_url = NULL WHERE user_id = ?').run(req.userId);
  await deleteUpload(old);
  res.json(await serializeProfile(req.userId));
});

const passwordSchema = z.object({
  current: z.string().min(1, 'Digite a senha atual'),
  next: z.string(),
  confirm: z.string(),
  signOutOthers: z.boolean().optional(),
}).refine((v) => v.next === v.confirm, { message: 'As senhas não são iguais', path: ['confirm'] });

me.post('/password', async (req, res) => {
  const b = parse(passwordSchema, req.body);
  const row = await db.prepare('SELECT email, password_hash FROM users WHERE id = ?').get(req.userId) as P;
  if (!(await verifyPassword(b.current, row.password_hash))) throw new HttpError(400, 'A senha atual está incorreta.', [{ path: 'current', message: 'Senha atual incorreta' }]);
  const problem = passwordProblem(b.next, row.email);
  if (problem) throw new HttpError(400, problem, [{ path: 'next', message: problem }]);
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(b.next), req.userId);
  await db.prepare('UPDATE profiles SET password_changed_at = ? WHERE user_id = ?').run(today(), req.userId);
  // Other devices are signed out unless the person chose to keep them.
  const closed = b.signOutOthers === false ? 0 : await revokeAll(req.userId, req.sessionId);
  await audit(req.userId, 'password_changed', clientIp(req), { sessionsClosed: closed });
  res.json({ ok: true, sessionsClosed: closed });
});

const onboardingSchema = z.object({
  role: z.enum(['user', 'pro']).default('user'),
  displayName: z.string().trim().min(2).max(40).optional(),
  modalities: z.array(z.string()).min(1).optional(),
  focusModality: z.string().optional(),
  level: z.enum(['Iniciante', 'Intermediário', 'Avançado', 'Performance']).optional(),
  goals: z.array(z.string()).optional(),
  trainingDays: z.array(z.number().int().min(0).max(6)).optional(),
  reminderSlot: z.string().optional(),
  inviteCode: z.string().trim().toUpperCase().optional(),
  heightCm: z.number().min(100).max(250).optional(),
  weightKg: z.number().min(30).max(300).optional(),
  birthDate: z.string().optional(),
  sex: z.enum(['Feminino', 'Masculino', 'Não dizer']).optional(),
  proTitle: z.string().optional(),
  done: z.boolean().default(true),
});

me.post('/onboarding', async (req, res) => {
  const b = parse(onboardingSchema, req.body);
  await db.prepare('UPDATE users SET role = ? WHERE id = ?').run(b.role, req.userId);
  await update(req.userId, {
    display_name: b.displayName, initials: b.displayName ? initialsOf(b.displayName) : undefined, modalities: b.modalities && JSON.stringify(b.modalities), focus_modality: b.focusModality,
    level: b.level, goals: b.goals && JSON.stringify(b.goals), training_days: b.trainingDays && JSON.stringify(b.trainingDays), weekly_goal: b.trainingDays?.length || undefined,
    reminder_slot: b.reminderSlot, height_cm: b.heightCm, birth_date: b.birthDate, sex: b.sex, pro_title: b.proTitle, onboarding_done: Number(b.done),
  });
  if (b.weightKg) await db.prepare(`INSERT INTO measurements (user_id, date, source, weight_kg) VALUES (?, ?, 'manual', ?)`).run(req.userId, today(), b.weightKg);
  if (b.inviteCode) await linkInvite(req.userId, b.inviteCode);
  res.json(await serializeProfile(req.userId));
});

me.get('/invite/:code', async (req, res) => {
  const row = await db.prepare(`SELECT c.pro_id, c.kind, p.display_name AS name, p.initials, p.avatar_tone AS tone, p.pro_title AS title
    FROM coaching c JOIN profiles p ON p.user_id = c.pro_id WHERE c.invite_code = ? LIMIT 1`).get(String(req.params.code).toUpperCase());
  if (!row) throw new HttpError(404, 'Código não encontrado. Confira com o seu profissional.');
  res.json(row);
});

async function linkInvite(userId: number, code: string) {
  const row = await db.prepare('SELECT pro_id, kind FROM coaching WHERE invite_code = ? LIMIT 1').get(code) as P | undefined;
  if (!row) throw new HttpError(404, 'Código de convite não encontrado.');
  await db.prepare('INSERT IGNORE INTO coaching (pro_id, client_id, kind, invite_code) VALUES (?, ?, ?, ?)').run(row.pro_id, userId, row.kind, code);
}

async function update(userId: number, fields: Record<string, unknown>) {
  const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
  if (!entries.length) return;
  await db.prepare(`UPDATE profiles SET ${entries.map(([k]) => `${k} = ?`).join(', ')} WHERE user_id = ?`).run(...entries.map(([, v]) => v as never), userId);
}

/** Data portability (LGPD art. 18, V): everything the account holds about the person, as JSON. Never secrets or hashes. */
me.get('/export', async (req, res) => {
  const u = req.userId;
  const all = async (sql: string, ...more: unknown[]) => await db.prepare(sql).all(u, ...more);
  const account = await db.prepare('SELECT id, email, role, created_at, email_verified_at FROM users WHERE id = ?').get(u);
  res.setHeader('Content-Disposition', `attachment; filename="stayon-meus-dados-${today()}.json"`);
  res.json({
    exportedAt: new Date().toISOString(),
    account,
    profile: await serializeProfile(u),
    consents: await all('SELECT purpose, version, granted, created_at FROM consents WHERE user_id = ? ORDER BY id'),
    activities: await all('SELECT * FROM activities WHERE user_id = ? ORDER BY started_at'),
    sets: await all('SELECT * FROM set_logs WHERE user_id = ? ORDER BY session_date, set_number'),
    workouts: await all('SELECT * FROM workouts WHERE user_id = ?'),
    customExercises: await all('SELECT * FROM exercises WHERE owner_id = ?'),
    measurements: await all('SELECT * FROM measurements WHERE user_id = ? ORDER BY date'),
    nutritionTargets: await all('SELECT * FROM nutrition_targets WHERE user_id = ?'),
    meals: await all('SELECT * FROM meals WHERE user_id = ?'),
    mealLogs: await all('SELECT * FROM meal_logs WHERE user_id = ? ORDER BY date'),
    water: await all('SELECT date, ml, created_at FROM water_logs WHERE user_id = ? ORDER BY id'),
    fasts: await all('SELECT hours, started_at, planned_end, ended_at FROM fasts WHERE user_id = ? ORDER BY id'),
    shoppingLists: await all('SELECT kind, checked, custom, started_at, saved_at FROM shopping_lists WHERE user_id = ?'),
    dietTemplates: await all('SELECT name, description, targets, meals, created_at, updated_at FROM diet_templates WHERE pro_id = ? ORDER BY id'),
    healthConnections: await all('SELECT source, name, scopes, connected_at, last_sync_at, revoked_at FROM devices WHERE user_id = ?'),
    healthSamples: await all('SELECT type, start_at, end_at, value, origin FROM health_samples WHERE user_id = ? ORDER BY start_at'),
    posts: await all('SELECT * FROM posts WHERE user_id = ? ORDER BY created_at'),
    postMedia: await all('SELECT m.* FROM post_media m JOIN posts p ON p.id = m.post_id WHERE p.user_id = ?'),
    comments: await all('SELECT * FROM comments WHERE user_id = ? ORDER BY created_at'),
    following: await all('SELECT following_id AS user_id, created_at FROM follows WHERE follower_id = ?'),
    followers: await all('SELECT follower_id AS user_id, created_at FROM follows WHERE following_id = ?'),
    coaching: await all('SELECT pro_id, client_id, kind, created_at FROM coaching WHERE client_id = ? OR pro_id = ?', u),
    consultations: await all('SELECT * FROM consultations WHERE client_id = ? OR pro_id = ?', u),
    filesAboutMe: await all('SELECT id, pro_id, name, kind, note, mime, size, summary, created_at FROM client_files WHERE client_id = ?'),
    messagesSent: await all('SELECT conversation_id, body, attachment, created_at FROM messages WHERE sender_id = ? ORDER BY id'),
    aiChats: await all(`SELECT m.role, m.content, m.created_at FROM ai_messages m JOIN ai_conversations c ON c.id = m.conversation_id WHERE c.user_id = ? ORDER BY m.id`),
    achievements: await all('SELECT a.code, ua.earned_at FROM user_achievements ua JOIN achievements a ON a.id = ua.achievement_id WHERE ua.user_id = ?'),
    devices: await all('SELECT device, ip, created_at, last_used_at, revoked_at FROM sessions WHERE user_id = ?'),
    securityLog: await all('SELECT event, ip, created_at FROM audit_log WHERE user_id = ? ORDER BY id'),
  });
});

// ------------------------------------------------------------------ LGPD: consents and erasure

me.get('/consents', async (req, res) => {
  res.json({
    current: await consentState(req.userId),
    history: await db.prepare('SELECT purpose, version, granted, created_at AS at FROM consents WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(req.userId),
  });
});

me.put('/consents/:purpose', async (req, res) => {
  const purpose = z.enum(PURPOSES).safeParse(req.params.purpose);
  if (!purpose.success) throw new HttpError(404, 'Consentimento não encontrado.');
  if (purpose.data === 'terms') throw new HttpError(400, 'Os termos de uso são necessários para ter conta. Se não concorda mais, você pode excluir a conta.');
  const b = parse(z.object({ granted: z.boolean() }), req.body);
  await recordConsent(req.userId, purpose.data, b.granted);
  await audit(req.userId, b.granted ? 'consent_granted' : 'consent_revoked', clientIp(req), { purpose: purpose.data });
  res.json({ current: await consentState(req.userId) });
});

/** Erases only the health records (the account stays). */
me.delete('/health-data', async (req, res) => {
  const counts = await deleteHealthData(req.userId);
  await audit(req.userId, 'health_data_deleted', clientIp(req), counts);
  res.json({ ok: true, deleted: counts });
});

/** Deletes the account and everything tied to it (LGPD art. 18, VI). Asks for the password again. */
me.delete('/', async (req, res) => {
  const b = parse(z.object({ password: z.string().min(1, 'Digite sua senha').max(200) }), req.body ?? {});
  const row = await db.prepare('SELECT password_hash, role FROM users WHERE id = ?').get(req.userId) as P;
  if (!(await verifyPassword(b.password, row.password_hash))) throw new HttpError(400, 'Senha incorreta.', [{ path: 'password', message: 'Senha incorreta' }]);
  const files = await accountFiles(req.userId);
  await tx(async () => {
    // 1:1 chats would be left with nobody on the other side: removed. In groups only the person's own messages go (cascade).
    await db.prepare(`DELETE FROM conversations WHERE is_group = 0 AND id IN (SELECT conversation_id FROM conversation_members WHERE user_id = ?)`).run(req.userId);
    await db.prepare('DELETE FROM users WHERE id = ?').run(req.userId); // everything else cascades
    // No personal data in this record: only that an account was deleted and its role.
    await audit(null, 'account_deleted', '', { role: row.role });
  });
  files.forEach(deleteUpload);
  res.json({ ok: true });
});
