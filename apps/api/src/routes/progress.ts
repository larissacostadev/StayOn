import { requireHealthConsent } from '../services/consent.js';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { forbidden, idParam, notFound, parse } from '../lib/http.js';
import { addDays, paceSecondsPerKm, today, weekStart } from '../lib/util.js';
import { TIERS, XP, achievementsOf, dayStreak, levelOf, personalRecords, weekSummary } from '../services/stats.js';

export const progress = Router();
type R = Record<string, any>;

/** Dashboard for period = week | month | year. */
progress.get('/progress', async (req, res) => {
  const period = (['week', 'month', 'year'].includes(String(req.query.period)) ? String(req.query.period) : 'month') as 'week' | 'month' | 'year';
  const t = today();
  let from: string, to: string, prevFrom: string, buckets: { label: string; from: string; to: string }[] = [];
  if (period === 'week') {
    from = weekStart(t); to = addDays(from, 7); prevFrom = addDays(from, -7);
    const names = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
    buckets = names.map((n, i) => ({ label: n, from: addDays(from, i), to: addDays(from, i + 1) }));
  } else if (period === 'month') {
    from = `${t.slice(0, 7)}-01`;
    const d = new Date(`${from}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); to = d.toISOString().slice(0, 10);
    const p = new Date(`${from}T12:00:00Z`); p.setUTCMonth(p.getUTCMonth() - 1); prevFrom = p.toISOString().slice(0, 10);
    for (let s = from, i = 0; s < to; s = addDays(s, 7), i++) {
      const e = addDays(s, 7) < to ? addDays(s, 7) : to;
      const isNow = t >= s && t < e;
      buckets.push({ label: isNow ? 'esta semana' : `${Number(s.slice(8))}–${Number(addDays(e, -1).slice(8))}`, from: s, to: e });
    }
  } else {
    const y = t.slice(0, 4);
    from = `${y}-01-01`; to = `${Number(y) + 1}-01-01`; prevFrom = `${Number(y) - 1}-01-01`;
    const m = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    buckets = m.map((label, i) => ({ label, from: `${y}-${String(i + 1).padStart(2, '0')}-01`, to: i === 11 ? to : `${y}-${String(i + 2).padStart(2, '0')}-01` }));
  }
  const count = async (a: string, b: string) => (await db.prepare('SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ?').get(req.userId, a, b) as R).n as number;
  const total = await count(from, to);
  const prev = await count(prevFrom, from);
  const secs = (await db.prepare('SELECT COALESCE(SUM(duration_s), 0) AS s FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ?').get(req.userId, from, to) as R).s as number;
  const byType = await db.prepare('SELECT type, COUNT(*) AS n FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ? GROUP BY type ORDER BY n DESC').all(req.userId, from, to);

  const measures = await Promise.all((await db.prepare('SELECT * FROM measurements WHERE user_id = ? ORDER BY date').all(req.userId) as R[]).map(measureDto));
  const runs = await db.prepare(`SELECT started_at, distance_m, duration_s FROM activities WHERE user_id = ? AND type = 'run' AND distance_m >= 3000 ORDER BY started_at DESC LIMIT 7`).all(req.userId) as R[];
  const paces = runs.reverse().map((r) => ({ date: r.started_at.slice(0, 10), paceSPerKm: paceSecondsPerKm(r.distance_m, r.duration_s) }));
  const monthAgo = addDays(t, -30);
  const avg = async (a: string, b: string) => (await db.prepare(`SELECT AVG(duration_s * 1000.0 / distance_m) AS p FROM activities WHERE user_id = ? AND type = 'run' AND distance_m >= 3000 AND started_at >= ? AND started_at < ?`).get(req.userId, a, b) as R).p as number | null;
  const paceNow = await avg(monthAgo, addDays(t, 1));
  const pacePrev = await avg(addDays(monthAgo, -30), monthAgo);
  const lastPr = await db.prepare(`SELECT id, started_at, pr_label FROM activities WHERE user_id = ? AND is_pr = 1 ORDER BY started_at DESC LIMIT 1`).get(req.userId) as R | undefined;

  res.json({
    period, from, to, total, delta: total - prev, activeSeconds: secs, streakDays: await dayStreak(req.userId), week: await weekSummary(req.userId), byType,
    buckets: await Promise.all(buckets.map(async (b) => ({ label: b.label, count: await count(b.from, b.to), current: t >= b.from && t < b.to }))),
    measurements: measures,
    pace: { series: paces, avgNow: paceNow ? Math.round(paceNow) : null, avgPrev: pacePrev ? Math.round(pacePrev) : null },
    records: await personalRecords(req.userId), lastPr: lastPr ? { activityId: lastPr.id, date: lastPr.started_at.slice(0, 10), label: lastPr.pr_label } : null,
    level: await levelOf(req.userId),
  });
});

export const measureDto = async (m: R) => ({
  id: m.id, date: m.date, source: m.source, weightKg: m.weight_kg, bodyFatPct: m.body_fat_pct, muscleKg: m.muscle_kg, fatKg: m.fat_kg, waterPct: m.water_pct,
  waistCm: m.waist_cm, hipCm: m.hip_cm, armCm: m.arm_cm, thighCm: m.thigh_cm, chestCm: m.chest_cm ?? null, calfCm: m.calf_cm ?? null, visceralFat: m.visceral_fat ?? null, bmrKcal: m.bmr_kcal ?? null,
  authorId: m.author_id ?? null, authorName: m.author_id ? (await db.prepare('SELECT display_name FROM profiles WHERE user_id = ?').get(m.author_id) as R | undefined)?.display_name ?? null : null,
});

export const measureSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  source: z.enum(['manual', 'scale']).default('manual'),
  weightKg: z.number().min(20).max(300).nullable().optional(),
  bodyFatPct: z.number().min(2).max(70).nullable().optional(),
  muscleKg: z.number().min(5).max(150).nullable().optional(),
  waterPct: z.number().min(20).max(80).nullable().optional(),
  waistCm: z.number().min(30).max(250).nullable().optional(),
  hipCm: z.number().min(30).max(250).nullable().optional(),
  armCm: z.number().min(10).max(80).nullable().optional(),
  thighCm: z.number().min(20).max(120).nullable().optional(),
  chestCm: z.number().min(40).max(200).nullable().optional(),
  calfCm: z.number().min(15).max(80).nullable().optional(),
  visceralFat: z.number().min(1).max(60).nullable().optional(),
  bmrKcal: z.number().min(600).max(5000).nullable().optional(),
});

/** Saves a measurement for userId; authorId is the professional who took it (null when the person logs it). */
export async function insertMeasure(userId: number, b: z.infer<typeof measureSchema>, authorId: number | null) {
  await requireHealthConsent(userId, authorId != null && authorId !== userId);
  const fatKg = b.weightKg && b.bodyFatPct ? Math.round(b.weightKg * b.bodyFatPct) / 100 : null;
  const id = Number((await db.prepare(`INSERT INTO measurements (user_id, date, source, weight_kg, body_fat_pct, muscle_kg, fat_kg, water_pct, waist_cm, hip_cm, arm_cm, thigh_cm, chest_cm, calf_cm, visceral_fat, bmr_kcal, author_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(userId, b.date ?? today(), b.source, b.weightKg ?? null, b.bodyFatPct ?? null, b.muscleKg ?? null, fatKg, b.waterPct ?? null, b.waistCm ?? null, b.hipCm ?? null, b.armCm ?? null, b.thighCm ?? null,
      b.chestCm ?? null, b.calfCm ?? null, b.visceralFat ?? null, b.bmrKcal ?? null, authorId)).lastInsertRowid);
  return await measureDto(await db.prepare('SELECT * FROM measurements WHERE id = ?').get(id) as R);
}

progress.get('/measurements', async (req, res) => {
  res.json(await Promise.all((await db.prepare('SELECT * FROM measurements WHERE user_id = ? ORDER BY date DESC').all(req.userId) as R[]).map(measureDto)));
});

progress.post('/measurements', async (req, res) => {
  res.status(201).json(await insertMeasure(req.userId, parse(measureSchema, req.body), null));
});

progress.patch('/measurements/:id', async (req, res) => {
  const id = idParam(req);
  const m = await ownMeasure(id, req.userId);
  const b = parse(measureSchema.partial(), req.body);
  const cur = { ...await measureDto(m), ...b };
  await db.prepare(`UPDATE measurements SET date = ?, weight_kg = ?, body_fat_pct = ?, muscle_kg = ?, water_pct = ?, waist_cm = ?, hip_cm = ?, arm_cm = ?, thigh_cm = ?, chest_cm = ?, calf_cm = ?, visceral_fat = ?, bmr_kcal = ? WHERE id = ?`)
    .run(cur.date, cur.weightKg ?? null, cur.bodyFatPct ?? null, cur.muscleKg ?? null, cur.waterPct ?? null, cur.waistCm ?? null, cur.hipCm ?? null, cur.armCm ?? null, cur.thighCm ?? null, cur.chestCm ?? null, cur.calfCm ?? null, cur.visceralFat ?? null, cur.bmrKcal ?? null, id);
  res.json(await measureDto(await db.prepare('SELECT * FROM measurements WHERE id = ?').get(id) as R));
});

progress.delete('/measurements/:id', async (req, res) => {
  const id = idParam(req);
  await ownMeasure(id, req.userId);
  await db.prepare('DELETE FROM measurements WHERE id = ?').run(id);
  res.status(204).end();
});

async function ownMeasure(id: number, me: number) {
  const m = await db.prepare('SELECT * FROM measurements WHERE id = ?').get(id) as R | undefined;
  if (!m) throw notFound('Medida');
  if (m.user_id !== me) throw forbidden();
  return m;
}

// ============================================================ gamification
progress.get('/achievements', async (req, res) => {
  res.json({ level: await levelOf(req.userId), tiers: TIERS, xpRules: XP, all: await achievementsOf(req.userId) });
});

progress.get('/challenges', async (req, res) => {
  const rows = await db.prepare(`SELECT c.*, cp.progress_km, cp.joined_at, (SELECT COUNT(*) FROM challenge_participants x WHERE x.challenge_id = c.id) AS participants
    FROM challenges c LEFT JOIN challenge_participants cp ON cp.challenge_id = c.id AND cp.user_id = ? WHERE c.ends_at >= ? ORDER BY c.ends_at`).all(req.userId, today()) as R[];
  res.json(rows.map((c) => ({ id: c.id, title: c.title, description: c.description, modality: c.modality, goalKm: c.goal_km, maxSessions: c.max_sessions, endsAt: c.ends_at, physicalMedal: !!c.physical_medal,
    joined: !!c.joined_at, progressKm: c.progress_km ?? 0, participants: c.participants })));
});

progress.post('/challenges/:id/join', async (req, res) => {
  const id = idParam(req);
  if (!await db.prepare('SELECT 1 FROM challenges WHERE id = ?').get(id)) throw notFound('Desafio');
  await db.prepare('INSERT IGNORE INTO challenge_participants (challenge_id, user_id) VALUES (?, ?)').run(id, req.userId);
  res.json({ ok: true });
});

progress.delete('/challenges/:id/join', async (req, res) => {
  await db.prepare('DELETE FROM challenge_participants WHERE challenge_id = ? AND user_id = ?').run(idParam(req), req.userId);
  res.status(204).end();
});

progress.get('/challenges/:id/ranking', async (req, res) => {
  const rows = await db.prepare(`SELECT cp.user_id, cp.progress_km FROM challenge_participants cp WHERE cp.challenge_id = ? ORDER BY cp.progress_km DESC LIMIT 50`).all(idParam(req)) as R[];
  res.json(await Promise.all(rows.map(async (r, i) => ({ position: i + 1, userId: r.user_id, progressKm: r.progress_km, me: r.user_id === req.userId,
    name: (await db.prepare('SELECT display_name FROM profiles WHERE user_id = ?').get(r.user_id) as R).display_name }))));
});
