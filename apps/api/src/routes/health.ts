import { Router } from 'express';
import { z } from 'zod';
import { db, tx } from '../db/index.js';
import { idParam, notFound, parse } from '../lib/http.js';
import { addDays, localDateTime, today } from '../lib/util.js';
import { requireHealthConsent } from '../services/consent.js';

/**
 * Health hubs on the phone (Apple Saúde on iPhone, Health Connect on Android) → API.
 * The phone reads what the person allowed and sends batches here; the API stores them without duplicates.
 * Nothing is fetched from watch makers' clouds: Mi Band / Redmi / Amazfit (Zepp, Mi Fitness), Apple Watch
 * and Garmin Connect write into the hubs, and the app reads from there.
 */
export const health = Router();
type R = Record<string, any>;

const SOURCES = ['apple_health', 'health_connect'] as const;
const SAMPLE_TYPES = ['steps', 'active_kcal', 'resting_hr', 'avg_hr', 'sleep_min', 'distance_m'] as const;
const LIMITS: Record<(typeof SAMPLE_TYPES)[number], [number, number]> = {
  steps: [0, 120_000], active_kcal: [0, 15_000], resting_hr: [25, 220], avg_hr: [25, 240], sleep_min: [0, 1440], distance_m: [0, 400_000],
};
const WORKOUT_TYPES = ['run', 'walk', 'bike', 'swim', 'yoga', 'gym', 'functional', 'other'] as const;
const TITLE: Record<string, string> = { run: 'Corrida', walk: 'Caminhada', bike: 'Pedal', swim: 'Natação', yoga: 'Yoga', gym: 'Musculação', functional: 'Funcional', other: 'Treino' };

/** ISO date-time within the last 2 years and not in the future (1 day of slack for time zones). */
const when = z.string().refine((s) => {
  const t = Date.parse(s);
  return Number.isFinite(t) && t <= Date.now() + 864e5 && t >= Date.now() - 2 * 365 * 864e5;
}, 'Data fora do intervalo aceito');
const extId = z.string().trim().min(1).max(120);
const origin = z.string().trim().max(60).default('');

const syncSchema = z.object({
  deviceId: z.number().int().positive(),
  samples: z.array(z.object({ id: extId, type: z.enum(SAMPLE_TYPES), start: when, end: when, value: z.number(), origin })).max(2000).default([]),
  workouts: z.array(z.object({
    id: extId, type: z.enum(WORKOUT_TYPES), start: when, durationS: z.number().int().min(60).max(24 * 3600),
    distanceM: z.number().min(0).max(400_000).nullable().optional(), kcal: z.number().int().min(0).max(15_000).nullable().optional(),
    avgHr: z.number().int().min(25).max(240).nullable().optional(), origin,
  })).max(300).default([]),
  weights: z.array(z.object({
    id: extId, date: when, weightKg: z.number().min(25).max(350).nullable().optional(), bodyFatPct: z.number().min(2).max(75).nullable().optional(),
    muscleKg: z.number().min(5).max(200).nullable().optional(),
  })).max(200).default([]),
});

async function ownDevice(userId: number, id: number) {
  const d = await db.prepare('SELECT * FROM devices WHERE id = ? AND user_id = ? AND revoked_at IS NULL').get(id, userId) as R | undefined;
  if (!d) throw notFound('Conexão');
  return d;
}
const deviceDto = async (d: R) => ({
  id: d.id, source: d.source, name: d.name, scopes: JSON.parse(d.scopes || '[]'), connectedAt: d.connected_at, lastSyncAt: d.last_sync_at,
  samples: (await db.prepare('SELECT COUNT(*) AS n FROM health_samples WHERE device_id = ?').get(d.id) as R).n,
});

health.get('/health/devices', async (req, res) => {
  res.json(await Promise.all((await db.prepare('SELECT * FROM devices WHERE user_id = ? AND revoked_at IS NULL ORDER BY id').all(req.userId) as R[]).map(deviceDto)));
});

/** The phone registers itself after the person allowed reading in Apple Saúde / Health Connect. */
health.post('/health/devices', async (req, res) => {
  await requireHealthConsent(req.userId);
  const b = parse(z.object({ source: z.enum(SOURCES), name: z.string().trim().max(60).default(''), scopes: z.array(z.string().max(40)).max(20).default([]) }), req.body);
  const existing = await db.prepare('SELECT * FROM devices WHERE user_id = ? AND source = ? AND name = ? AND revoked_at IS NULL').get(req.userId, b.source, b.name) as R | undefined;
  if (existing) {
    await db.prepare('UPDATE devices SET scopes = ? WHERE id = ?').run(JSON.stringify(b.scopes), existing.id);
    res.json(await deviceDto({ ...existing, scopes: JSON.stringify(b.scopes) }));
    return;
  }
  const id = Number((await db.prepare('INSERT INTO devices (user_id, source, name, scopes) VALUES (?, ?, ?, ?)').run(req.userId, b.source, b.name, JSON.stringify(b.scopes))).lastInsertRowid);
  res.status(201).json(await deviceDto(await db.prepare('SELECT * FROM devices WHERE id = ?').get(id) as R));
});

/** Disconnect. With ?apagar=1 the data that came from it is erased too (activities and weigh-ins stay unless asked). */
health.delete('/health/devices/:id', async (req, res) => {
  const d = await ownDevice(req.userId, idParam(req));
  const erase = req.query.apagar === '1';
  await tx(async () => {
    if (erase) await db.prepare('DELETE FROM health_samples WHERE device_id = ?').run(d.id);
    await db.prepare(`UPDATE devices SET revoked_at = UTC_TIMESTAMP() WHERE id = ?`).run(d.id);
  });
  res.status(204).end();
});

health.post('/health/sync', async (req, res) => {
  await requireHealthConsent(req.userId);
  const b = parse(syncSchema, req.body);
  const d = await ownDevice(req.userId, b.deviceId);
  const u = req.userId;
  const insS = db.prepare('INSERT IGNORE INTO health_samples (user_id, device_id, type, start_at, end_at, value, origin, external_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const insW = db.prepare(`INSERT IGNORE INTO activities (user_id, type, title, description, place, started_at, duration_s, distance_m, calories, avg_hr, visibility, external_id)
    VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, 'private', ?)`);
  const insM = db.prepare(`INSERT IGNORE INTO measurements (user_id, date, source, weight_kg, body_fat_pct, muscle_kg, fat_kg, external_id) VALUES (?, ?, 'device', ?, ?, ?, ?, ?)`);
  let skipped = 0;
  const counts = await tx(async () => {
    let samples = 0, workouts = 0, weights = 0;
    for (const s of b.samples) {
      const [min, max] = LIMITS[s.type];
      if (s.value < min || s.value > max || Date.parse(s.end) < Date.parse(s.start)) { skipped++; continue; }
      samples += (await insS.run(u, d.id, s.type, localDateTime(s.start), localDateTime(s.end), s.value, s.origin, `${d.source}:${s.id}`)).changes;
    }
    for (const w of b.workouts) {
      const local = localDateTime(w.start); // the app's local time, like activities recorded in the app
      workouts += (await insW.run(u, w.type, TITLE[w.type], w.origin ? `Importado de ${w.origin}` : 'Importado do app de saúde', local, w.durationS, w.distanceM ?? null, w.kcal ?? null, w.avgHr ?? null, `${d.source}:${w.id}`)).changes;
    }
    for (const m of b.weights) {
      if (m.weightKg == null && m.bodyFatPct == null && m.muscleKg == null) { skipped++; continue; }
      const fatKg = m.weightKg && m.bodyFatPct ? Math.round(m.weightKg * m.bodyFatPct) / 100 : null;
      weights += (await insM.run(u, localDateTime(m.date).slice(0, 10), m.weightKg ?? null, m.bodyFatPct ?? null, m.muscleKg ?? null, fatKg, `${d.source}:${m.id}`)).changes;
    }
    const received = b.samples.length + b.workouts.length + b.weights.length;
    const inserted = samples + workouts + weights;
    await db.prepare('INSERT INTO sync_runs (device_id, received, inserted, status) VALUES (?, ?, ?, ?)').run(d.id, received, inserted, skipped ? 'partial' : 'ok');
    await db.prepare(`UPDATE devices SET last_sync_at = UTC_TIMESTAMP() WHERE id = ?`).run(d.id);
    return { received, inserted, samples, workouts, weights, skipped };
  });
  res.json(counts);
});

/** Daily totals for the last N days (1–31): steps, active calories, sleep, resting heart rate. */
export async function healthDaily(userId: number, days: number) {
  const from = addDays(today(), -(days - 1));
  const rows = await db.prepare(`SELECT substr(start_at, 1, 10) AS d, type, SUM(value) AS total, AVG(value) AS avg FROM health_samples
    WHERE user_id = ? AND start_at >= ? GROUP BY d, type ORDER BY d`).all(userId, from) as R[];
  const out = Array.from({ length: days }, (_, i) => ({ date: addDays(from, i), steps: null as number | null, activeKcal: null as number | null, sleepMin: null as number | null, restingHr: null as number | null, distanceKm: null as number | null }));
  for (const r of rows) {
    const day = out.find((x) => x.date === r.d);
    if (!day) continue;
    if (r.type === 'steps') day.steps = Math.round(r.total);
    else if (r.type === 'active_kcal') day.activeKcal = Math.round(r.total);
    else if (r.type === 'sleep_min') day.sleepMin = Math.round(r.total);
    else if (r.type === 'resting_hr') day.restingHr = Math.round(r.avg);
    else if (r.type === 'distance_m') day.distanceKm = Math.round(r.total / 10) / 100;
  }
  return out;
}

health.get('/health/summary', async (req, res) => {
  const days = Math.min(31, Math.max(1, Number(req.query.days) || 7));
  const hasAny = !!await db.prepare('SELECT 1 FROM health_samples WHERE user_id = ? LIMIT 1').get(req.userId);
  res.json({ days: hasAny ? await healthDaily(req.userId, days) : [] });
});

