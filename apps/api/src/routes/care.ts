import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { docUpload } from '../lib/upload.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { deleteUpload, publicUrl } from '../lib/upload.js';
import { requireHealthConsent } from '../services/consent.js';
import { addDays, today, weekStart } from '../lib/util.js';
import { askAboutClient, clientReport, summarizeFile } from '../services/ai/client.js';
import { userCard } from '../services/stats.js';
import { freeWeek } from './nutrition.js';
import { requireClient } from './pro.js';
import { insertMeasure, measureDto, measureSchema } from './progress.js';

/** Follow-up of a client by their professional (progress, routine, attachments, AI) and consultations. */
export const care = Router();
type R = Record<string, any>;

// ------------------------------------------------------------ body progress
care.get('/pro/clients/:id/progress', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  res.json(await Promise.all((await db.prepare('SELECT * FROM measurements WHERE user_id = ? ORDER BY date, id').all(c) as R[]).map(measureDto)));
});

care.post('/pro/clients/:id/measurements', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  const b = parse(measureSchema, req.body);
  if (Object.entries(b).every(([k, v]) => k === 'date' || k === 'source' || v == null)) throw new HttpError(400, 'Preencha pelo menos uma medida.');
  res.status(201).json(await insertMeasure(c, b, req.userId));
});

care.delete('/pro/clients/:id/measurements/:mid', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  const m = await db.prepare('SELECT * FROM measurements WHERE id = ? AND user_id = ?').get(Number(req.params.mid), c) as R | undefined;
  if (!m) throw notFound('Medida');
  if (m.author_id !== req.userId) throw new HttpError(403, 'Só dá para apagar medidas que você registrou.');
  await db.prepare('DELETE FROM measurements WHERE id = ?').run(m.id);
  res.status(204).end();
});

// ------------------------------------------------------------ routine: a day of training, meals and water
care.get('/pro/clients/:id/routine', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  const t = today();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date)) ? String(req.query.date) : t;
  const days = await Promise.all(Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)).map(async (d) => ({
    date: d,
    trained: !!await db.prepare('SELECT 1 FROM activities WHERE user_id = ? AND substr(started_at, 1, 10) = ?').get(c, d),
    meals: (await db.prepare('SELECT COUNT(*) AS n FROM meal_logs WHERE user_id = ? AND date = ?').get(c, d) as R).n as number,
  })));
  const activities = (await db.prepare('SELECT * FROM activities WHERE user_id = ? AND substr(started_at, 1, 10) = ? ORDER BY started_at').all(c, date) as R[]).map((a) => {
    let completion: { done: number; total: number } | null = null;
    try { completion = a.completion ? JSON.parse(a.completion) : null; } catch { /* ignore */ }
    return { id: a.id, type: a.type, title: a.title, place: a.place, time: a.started_at.slice(11, 16), durationS: a.duration_s, distanceM: a.distance_m, setsCount: a.sets_count, isPr: !!a.is_pr, prLabel: a.pr_label, completion };
  });
  const planned = await db.prepare('SELECT title, est_minutes FROM plan_sessions WHERE user_id = ? AND date = ? ORDER BY id').all(c, date) as R[];
  const meals = await Promise.all((await db.prepare('SELECT * FROM meals WHERE user_id = ? ORDER BY time, position').all(c) as R[]).map(async (m) => {
    const log = await db.prepare('SELECT l.*, o.title AS option_title FROM meal_logs l LEFT JOIN meal_options o ON o.id = l.option_id WHERE l.meal_id = ? AND l.date = ?').get(m.id, date) as R | undefined;
    return { id: m.id, time: m.time, name: m.name, kcal: m.kcal, done: !!log, free: !!log?.free, freeNote: log?.free_note ?? null, chosen: log?.option_title ?? null, photoUrl: log?.photo_url ?? null };
  }));
  const water = (await db.prepare('SELECT COALESCE(SUM(ml), 0) AS ml FROM water_logs WHERE user_id = ? AND date = ?').get(c, date) as R).ml as number;
  const tg = await db.prepare('SELECT water_ml FROM nutrition_targets WHERE user_id = ?').get(c) as R | undefined;
  res.json({ date, days, activities, planned: planned.map((p) => ({ title: p.title, minutes: p.est_minutes })), meals, water: { ml: water, target: tg?.water_ml ?? 2500 }, freeWeek: await freeWeek(c, date) });
});

// ------------------------------------------------------------ overview: one panel with how the client is doing
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
care.get('/pro/clients/:id/overview', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  const t = today();
  const lastOf = async (sql: string) => ((await db.prepare(sql).get(c) as R).d as string | null) ?? null;
  const lastTrain = await lastOf('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?');
  const lastMeal = await lastOf('SELECT MAX(date) AS d FROM meal_logs WHERE user_id = ?');
  const lastWater = await lastOf('SELECT MAX(date) AS d FROM water_logs WHERE user_id = ?');
  const last = [lastTrain, lastMeal, lastWater].filter(Boolean).sort().pop() ?? null;
  const since = String((await db.prepare('SELECT MIN(created_at) AS d FROM coaching WHERE pro_id = ? AND client_id = ?').get(req.userId, c) as R).d ?? t).slice(0, 10);
  const idle = last ? daysBetween(last, t) : null;
  const status = idle == null ? (daysBetween(since, t) < 7 ? 'new' : 'stopped') : idle <= 3 ? 'active' : idle <= 9 ? 'cooling' : 'stopped';

  const mealsPerDay = (await db.prepare('SELECT COUNT(*) AS n FROM meals WHERE user_id = ?').get(c) as R).n as number;
  const plan = await db.prepare('SELECT weekday FROM workouts WHERE user_id = ? AND template_id IS NULL').all(c) as R[];
  const workoutsPerWeek = Math.min(7, plan.some((w) => w.weekday != null) ? new Set(plan.filter((w) => w.weekday != null).map((w) => w.weekday)).size : plan.length);
  const ws = weekStart(t);
  const weeks = await Promise.all([3, 2, 1, 0].map(async (back) => {
    const start = addDays(ws, -7 * back), end = addDays(start, 7);
    const days = back ? 7 : daysBetween(start, t) + 1;
    const workouts = (await db.prepare('SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ?').get(c, start, end) as R).n as number;
    const meals = (await db.prepare('SELECT COUNT(*) AS n FROM meal_logs WHERE user_id = ? AND date >= ? AND date < ?').get(c, start, end) as R).n as number;
    return { start, workouts, workoutsGoal: workoutsPerWeek, meals, mealsGoal: mealsPerDay * days };
  }));

  const ms = await db.prepare('SELECT date, weight_kg, body_fat_pct FROM measurements WHERE user_id = ? AND weight_kg IS NOT NULL ORDER BY date, id').all(c) as R[];
  const now = ms[ms.length - 1];
  const before = now ? [...ms].reverse().find((m) => m.date <= addDays(now.date, -28)) ?? ms[0] : undefined;
  const fat = [...(await db.prepare('SELECT date, body_fat_pct FROM measurements WHERE user_id = ? AND body_fat_pct IS NOT NULL ORDER BY date, id').all(c) as R[])].pop();
  const files = await db.prepare('SELECT name, kind, created_at FROM client_files WHERE client_id = ? AND pro_id = ? ORDER BY created_at DESC, id DESC').all(c, req.userId) as R[];
  const records = (await db.prepare('SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND is_pr = 1 AND started_at >= ?').get(c, addDays(t, -30)) as R).n as number;
  res.json({
    status, idleDays: idle, lastActivity: last, lastTrain, lastMeal, since,
    weeks, workoutsPerWeek, mealsPerDay, records,
    weight: now ? { kg: now.weight_kg, date: now.date, changeKg: before && before !== now ? Math.round((now.weight_kg - before.weight_kg) * 10) / 10 : null, fromDate: before && before !== now ? before.date : null } : null,
    bodyFat: fat ? { pct: fat.body_fat_pct, date: fat.date } : null,
    files: { count: files.length, latest: files.slice(0, 3).map((f) => ({ name: f.name, kind: f.kind, createdAt: String(f.created_at).slice(0, 10) })) },
  });
});

// ------------------------------------------------------------ attachments + AI
const fileDto = (f: R) => ({ id: f.id, name: f.name, kind: f.kind, note: f.note, url: f.url, mime: f.mime, size: f.size, summary: f.summary, provider: f.provider, createdAt: f.created_at });

care.get('/pro/clients/:id/files', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  res.json((await db.prepare('SELECT * FROM client_files WHERE client_id = ? AND pro_id = ? ORDER BY created_at DESC, id DESC').all(c, req.userId) as R[]).map(fileDto));
});

care.post('/pro/clients/:id/files', docUpload.single('file'), async (req, res) => {
  const c = idParam(req);
  try { await requireClient(req.userId, c); await requireHealthConsent(c, true); } catch (e) { if (req.file) await deleteUpload(publicUrl(req.file.filename)); throw e; }
  if (!req.file) throw new HttpError(400, 'Escolha um arquivo.');
  const b = parse(z.object({ name: z.string().trim().max(80).optional(), kind: z.enum(['exame', 'bioimpedancia', 'avaliacao', 'outro']).default('outro'), note: z.string().trim().max(300).default('') }), req.body ?? {});
  const url = publicUrl(req.file.filename);
  const name = b.name || req.file.originalname?.replace(/\.[a-z0-9]+$/i, '') || 'Anexo';
  const createdAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
  let s = { summary: '', provider: 'demo' };
  try { s = await summarizeFile({ name, kind: b.kind, note: b.note, url, mime: req.file.mimetype, createdAt }, c, req.userId); } catch (e) { console.error(e); s = { summary: 'Não consegui resumir agora. Toque em “Resumir de novo” em instantes.', provider: 'erro' }; }
  const id = Number((await db.prepare('INSERT INTO client_files (client_id, pro_id, name, kind, note, url, mime, size, summary, provider) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(c, req.userId, name, b.kind, b.note, url, req.file.mimetype, req.file.size, s.summary, s.provider)).lastInsertRowid);
  res.status(201).json(fileDto(await db.prepare('SELECT * FROM client_files WHERE id = ?').get(id) as R));
});

async function ownFile(req: { userId: number; params: Record<string, string> }) {
  const c = Number(req.params.id);
  await requireClient(req.userId, c);
  const f = await db.prepare('SELECT * FROM client_files WHERE id = ? AND client_id = ?').get(Number(req.params.fid), c) as R | undefined;
  if (!f) throw notFound('Anexo');
  if (f.pro_id !== req.userId) throw forbidden();
  return f;
}

care.post('/pro/clients/:id/files/:fid/summary', async (req, res) => {
  const f = await ownFile(req);
  const s = await summarizeFile({ name: f.name, kind: f.kind, note: f.note, url: f.url, mime: f.mime, createdAt: f.created_at }, f.client_id, req.userId).catch((e) => { throw e instanceof HttpError ? e : new HttpError(502, 'A IA não conseguiu resumir agora. Tente de novo em instantes.'); });
  await db.prepare('UPDATE client_files SET summary = ?, provider = ? WHERE id = ?').run(s.summary, s.provider, f.id);
  res.json(fileDto(await db.prepare('SELECT * FROM client_files WHERE id = ?').get(f.id) as R));
});

care.delete('/pro/clients/:id/files/:fid', async (req, res) => {
  const f = await ownFile(req);
  await db.prepare('DELETE FROM client_files WHERE id = ?').run(f.id);
  await deleteUpload(f.url);
  res.status(204).end();
});

const aiDto = (m: R) => ({ id: m.id, role: m.role, content: m.content, provider: m.provider, createdAt: m.created_at });
care.get('/pro/clients/:id/ai', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  res.json((await db.prepare('SELECT * FROM client_ai_messages WHERE pro_id = ? AND client_id = ? ORDER BY id').all(req.userId, c) as R[]).map(aiDto));
});

care.post('/pro/clients/:id/ai', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  const { content } = parse(z.object({ content: z.string().trim().min(1, 'Escreva a pergunta').max(1000) }), req.body);
  const history = await db.prepare('SELECT role, content FROM client_ai_messages WHERE pro_id = ? AND client_id = ? ORDER BY id').all(req.userId, c) as { role: 'user' | 'assistant'; content: string }[];
  let reply;
  try { reply = await askAboutClient(content, await clientReport(c, req.userId), history, { clientId: c, proId: req.userId }); } catch (e) { if (e instanceof HttpError) throw e; console.error(e); throw new HttpError(502, 'O assistente não conseguiu responder agora. Tente de novo em instantes.'); }
  const ins = db.prepare('INSERT INTO client_ai_messages (pro_id, client_id, role, content, provider) VALUES (?, ?, ?, ?, ?)');
  const u = Number((await ins.run(req.userId, c, 'user', content, 'user')).lastInsertRowid);
  const a = Number((await ins.run(req.userId, c, 'assistant', reply.content, reply.provider)).lastInsertRowid);
  res.status(201).json(await Promise.all([u, a].map(async (id) => aiDto(await db.prepare('SELECT * FROM client_ai_messages WHERE id = ?').get(id) as R))));
});

care.delete('/pro/clients/:id/ai', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  await db.prepare('DELETE FROM client_ai_messages WHERE pro_id = ? AND client_id = ?').run(req.userId, c);
  res.status(204).end();
});

// ------------------------------------------------------------ consultations
const MODES = ['video', 'call', 'presencial'] as const;
const consultDto = async (k: R, me: number) => ({
  id: k.id, startsAt: k.starts_at, minutes: k.minutes, mode: k.mode, reason: k.reason, status: k.status,
  joinUrl: k.mode === 'presencial' ? null : `https://meet.jit.si/${k.room}${k.mode === 'call' ? '#config.startWithVideoMuted=true' : ''}`,
  client: await userCard(k.client_id), pro: await userCard(k.pro_id), mine: k.created_by === me, iAmPro: k.pro_id === me,
});
/** The professionals this person can book with: the ones who follow them. */
const prosOf = async (client: number) => (await db.prepare('SELECT DISTINCT pro_id FROM coaching WHERE client_id = ?').all(client) as R[]).map((r) => r.pro_id as number);

care.get('/consultations', async (req, res) => {
  const t = today();
  const rows = await db.prepare(`SELECT * FROM consultations WHERE (client_id = ? OR pro_id = ?) AND status = 'scheduled' AND starts_at >= ? ORDER BY starts_at`).all(req.userId, req.userId, `${addDays(t, -1)}T00:00`) as R[];
  const clientId = req.query.clientId ? Number(req.query.clientId) : null;
  res.json(await Promise.all(rows.filter((r) => !clientId || r.client_id === clientId).map(async (r) => await consultDto(r, req.userId))));
});

care.get('/consultations/pros', async (req, res) => {
  res.json(await Promise.all((await prosOf(req.userId)).map(async (id) => ({ ...(await userCard(id))!, kinds: (await db.prepare('SELECT kind FROM coaching WHERE pro_id = ? AND client_id = ?').all(id, req.userId) as R[]).map((r) => r.kind) }))));
});

/** Free times of a professional on a day: 07:00 to 20:00, every 30 minutes, minus what is booked and what has passed. */
care.get('/consultations/slots', async (req, res) => {
  const proId = Number(req.query.proId);
  const date = String(req.query.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !proId) throw new HttpError(400, 'Informe o profissional e o dia.');
  const busy = new Set((await db.prepare(`SELECT substr(starts_at, 12, 5) AS hm FROM consultations WHERE pro_id = ? AND status = 'scheduled' AND substr(starts_at, 1, 10) = ?`).all(proId, date) as R[]).map((r) => r.hm));
  const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T');
  const slots = [];
  for (let m = 7 * 60; m <= 20 * 60; m += 30) {
    const hm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    slots.push({ time: hm, free: !busy.has(hm) && `${date}T${hm}` > now });
  }
  res.json(slots);
});

const bookSchema = z.object({
  proId: z.number().int().optional(), clientId: z.number().int().optional(),
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Escolha dia e horário'), mode: z.enum(MODES), reason: z.string().trim().max(300).default(''),
});
care.post('/consultations', async (req, res) => {
  const b = parse(bookSchema, req.body);
  let client: number, proId: number;
  if (b.clientId) { await requireClient(req.userId, b.clientId); client = b.clientId; proId = req.userId; } // the professional books for a client
  else {
    if (!b.proId || !(await prosOf(req.userId)).includes(b.proId)) throw new HttpError(400, 'Escolha um dos profissionais que acompanham você.');
    client = req.userId; proId = b.proId;
  }
  if (b.startsAt < today()) throw new HttpError(400, 'Escolha uma data a partir de hoje.');
  if (await db.prepare(`SELECT 1 FROM consultations WHERE pro_id = ? AND starts_at = ? AND status = 'scheduled'`).get(proId, b.startsAt)) throw new HttpError(409, 'Esse horário acabou de ser ocupado. Escolha outro.');
  const id = Number((await db.prepare('INSERT INTO consultations (client_id, pro_id, starts_at, mode, reason, room, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(client, proId, b.startsAt, b.mode, b.reason, `stayon-${randomUUID().slice(0, 13)}`, req.userId)).lastInsertRowid);
  res.status(201).json(await consultDto(await db.prepare('SELECT * FROM consultations WHERE id = ?').get(id) as R, req.userId));
});

care.delete('/consultations/:id', async (req, res) => {
  const k = await db.prepare('SELECT * FROM consultations WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!k) throw notFound('Consulta');
  if (k.client_id !== req.userId && k.pro_id !== req.userId) throw forbidden();
  await db.prepare(`UPDATE consultations SET status = 'cancelled' WHERE id = ?`).run(k.id);
  res.status(204).end();
});
