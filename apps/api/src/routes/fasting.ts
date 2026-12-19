import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { HttpError, idParam, notFound, parse } from '../lib/http.js';
import { requireHealthConsent } from '../services/consent.js';

/** Intermittent fasting: start (now or at a chosen time), adjust, end, history. */
export const fasting = Router();
type R = Record<string, any>;
export const FAST_HOURS = [6, 8, 12, 14, 16, 24];
const H = 3600_000;

const dto = (f: R, now = Date.now()) => {
  const start = Date.parse(f.started_at), end = Date.parse(f.planned_end);
  const stop = f.ended_at ? Date.parse(f.ended_at) : null;
  return {
    id: f.id, hours: f.hours, startedAt: f.started_at, plannedEnd: f.planned_end, endedAt: f.ended_at ?? null,
    status: stop != null ? 'done' : start > now ? 'scheduled' : 'active',
    /** Minutes fasted so far (or in total, once ended). */
    fastedMin: Math.max(0, Math.round(((stop ?? now) - start) / 60_000)),
    completed: stop != null && stop >= end - 60_000,
  };
};

async function current(userId: number) {
  return await db.prepare('SELECT * FROM fasts WHERE user_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1').get(userId) as R | undefined;
}

fasting.get('/fasting', async (req, res) => {
  const cur = await current(req.userId);
  const history = await db.prepare('SELECT * FROM fasts WHERE user_id = ? AND ended_at IS NOT NULL ORDER BY started_at DESC LIMIT 20').all(req.userId) as R[];
  const done = history.map((f) => dto(f));
  res.json({ current: cur ? dto(cur) : null, history: done.slice(0, 10), completedCount: done.filter((f) => f.completed).length, hours: FAST_HOURS });
});

const iso = z.string().datetime({ offset: true });
fasting.post('/fasting', async (req, res) => {
  await requireHealthConsent(req.userId);
  const b = parse(z.object({ hours: z.number().int().refine((h) => FAST_HOURS.includes(h), 'Escolha 6, 8, 12, 14, 16 ou 24 horas'), startAt: iso.optional() }), req.body);
  if (await current(req.userId)) throw new HttpError(409, 'Você já tem um jejum em andamento. Encerre ou cancele antes de começar outro.');
  const start = b.startAt ? Date.parse(b.startAt) : Date.now();
  if (start < Date.now() - 24 * H || start > Date.now() + 24 * H) throw new HttpError(400, 'O início precisa ser nas últimas ou nas próximas 24 horas.');
  const r = await db.prepare('INSERT INTO fasts (user_id, hours, started_at, planned_end) VALUES (?, ?, ?, ?)')
    .run(req.userId, b.hours, new Date(start).toISOString(), new Date(start + b.hours * H).toISOString());
  res.status(201).json(dto(await db.prepare('SELECT * FROM fasts WHERE id = ?').get(r.lastInsertRowid) as R));
});

async function own(req: { userId: number }, id: number) {
  const f = await db.prepare('SELECT * FROM fasts WHERE id = ? AND user_id = ?').get(id, req.userId) as R | undefined;
  if (!f) throw notFound('Jejum');
  return f;
}

/** Move the start or the planned end (e.g. "comecei às 20h, não agora"). */
fasting.patch('/fasting/:id', async (req, res) => {
  const f = await own(req, idParam(req));
  if (f.ended_at) throw new HttpError(409, 'Esse jejum já terminou.');
  const b = parse(z.object({ startAt: iso.optional(), plannedEnd: iso.optional() }), req.body);
  const start = b.startAt ? Date.parse(b.startAt) : Date.parse(f.started_at);
  const end = b.plannedEnd ? Date.parse(b.plannedEnd) : b.startAt ? start + f.hours * H : Date.parse(f.planned_end);
  if (start < Date.now() - 48 * H || start > Date.now() + 24 * H) throw new HttpError(400, 'Esse horário de início não vale.');
  if (end - start < H || end - start > 48 * H) throw new HttpError(400, 'O jejum precisa ter entre 1 e 48 horas.');
  await db.prepare('UPDATE fasts SET started_at = ?, planned_end = ? WHERE id = ?').run(new Date(start).toISOString(), new Date(end).toISOString(), f.id);
  res.json(dto(await db.prepare('SELECT * FROM fasts WHERE id = ?').get(f.id) as R));
});

fasting.post('/fasting/:id/end', async (req, res) => {
  const f = await own(req, idParam(req));
  if (f.ended_at) throw new HttpError(409, 'Esse jejum já terminou.');
  if (Date.parse(f.started_at) > Date.now()) throw new HttpError(409, 'Esse jejum ainda não começou. Cancele em vez de encerrar.');
  await db.prepare('UPDATE fasts SET ended_at = ? WHERE id = ?').run(new Date().toISOString(), f.id);
  res.json(dto(await db.prepare('SELECT * FROM fasts WHERE id = ?').get(f.id) as R));
});

fasting.delete('/fasting/:id', async (req, res) => {
  const f = await own(req, idParam(req));
  await db.prepare('DELETE FROM fasts WHERE id = ?').run(f.id);
  res.status(204).end();
});
