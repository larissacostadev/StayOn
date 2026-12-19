import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson, tx } from '../db/index.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { addDays, today, weekStart, weekdayIndex } from '../lib/util.js';
import { activityDto } from '../services/serialize.js';
import { personalRecords, userCard } from '../services/stats.js';
import { coaches, proCaps } from './pro.js';

export const training = Router();
type R = Record<string, any>;

// ============================================================ exercise library
const exDto = (e: R, me: number) => ({
  id: e.id, name: e.name, muscleGroup: e.muscle_group, category: e.category, equipment: e.equipment, description: e.description,
  instructions: e.instructions, mediaUrl: e.media_url, mediaFrames: [e.media_url, e.media_url_2].filter(Boolean), difficulty: e.difficulty, mine: e.owner_id === me, isLibrary: e.owner_id == null,
});

training.get('/exercises', async (req, res) => {
  const q = `%${String(req.query.q ?? '').trim()}%`;
  const group = req.query.group ? String(req.query.group) : null;
  const rows = await db.prepare(`SELECT * FROM exercises WHERE (owner_id IS NULL OR owner_id = @me) AND (name LIKE @q OR muscle_group LIKE @q OR equipment LIKE @q)
    AND (@group IS NULL OR muscle_group = @group OR category = @group) ORDER BY owner_id IS NULL, muscle_group, name`).all({ me: req.userId, q, group }) as R[];
  res.json(rows.map((e) => exDto(e, req.userId)));
});

training.get('/exercises/groups', async (_req, res) => {
  res.json((await db.prepare('SELECT DISTINCT muscle_group AS g FROM exercises ORDER BY g').all() as R[]).map((r) => r.g));
});

training.get('/exercises/:id', async (req, res) => {
  const e = await db.prepare('SELECT * FROM exercises WHERE id = ?').get(idParam(req)) as R | undefined;
  // Exercises a professional registered are visible to the clients whose workouts use them.
  const inMyPlan = async () => !!await db.prepare('SELECT 1 FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id WHERE we.exercise_id = ? AND w.user_id = ?').get(e!.id, req.userId);
  if (!e || (e.owner_id && e.owner_id !== req.userId && !await inMyPlan())) throw notFound('Exercício');
  res.json(exDto(e, req.userId));
});

const exSchema = z.object({
  name: z.string().trim().min(2, 'Dê um nome ao exercício').max(60),
  muscleGroup: z.string().trim().min(2).max(40),
  category: z.string().trim().min(2).max(40),
  equipment: z.string().trim().max(60).default('Nenhum'),
  description: z.string().max(300).default(''),
  instructions: z.string().max(1500).default(''),
  difficulty: z.enum(['Iniciante', 'Intermediário', 'Avançado']).default('Iniciante'),
});

training.post('/exercises', async (req, res) => {
  const b = parse(exSchema, req.body);
  const id = Number((await db.prepare(`INSERT INTO exercises (owner_id, name, muscle_group, category, equipment, description, instructions, difficulty) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(req.userId, b.name, b.muscleGroup, b.category, b.equipment, b.description, b.instructions, b.difficulty)).lastInsertRowid);
  res.status(201).json(exDto(await db.prepare('SELECT * FROM exercises WHERE id = ?').get(id) as R, req.userId));
});

training.patch('/exercises/:id', async (req, res) => {
  const id = idParam(req);
  const e = await ownExercise(id, req.userId);
  const b = parse(exSchema.partial(), req.body);
  const m = { ...exDto(e, req.userId), ...b };
  await db.prepare(`UPDATE exercises SET name = ?, muscle_group = ?, category = ?, equipment = ?, description = ?, instructions = ?, difficulty = ? WHERE id = ?`)
    .run(m.name, m.muscleGroup, m.category, m.equipment, m.description, m.instructions, m.difficulty, id);
  res.json(exDto(await db.prepare('SELECT * FROM exercises WHERE id = ?').get(id) as R, req.userId));
});

training.delete('/exercises/:id', async (req, res) => {
  const id = idParam(req);
  await ownExercise(id, req.userId);
  const used = (await db.prepare('SELECT COUNT(*) AS n FROM workout_exercises WHERE exercise_id = ?').get(id) as R).n;
  if (used && req.query.force !== '1') throw new HttpError(409, `Esse exercício está em ${used} treino(s). Remova dos treinos antes ou confirme a exclusão.`, { used });
  await db.prepare('DELETE FROM exercises WHERE id = ?').run(id);
  res.status(204).end();
});

async function ownExercise(id: number, me: number) {
  const e = await db.prepare('SELECT * FROM exercises WHERE id = ?').get(id) as R | undefined;
  if (!e) throw notFound('Exercício');
  if (e.owner_id !== me) throw new HttpError(403, 'Exercícios da biblioteca do StayOn não podem ser alterados. Crie uma cópia sua.');
  return e;
}

/** Last time the user did this exercise: loads per set (for "Última vez: 30 kg × 10"). */
/** Exercise page: best load (with its reps) and the monthly evolution of load and reps over the last months. */
training.get('/exercises/:id/stats', async (req, res) => {
  const id = idParam(req);
  const best = await db.prepare(`SELECT load_kg AS loadKg, reps, session_date AS date FROM set_logs WHERE user_id = ? AND exercise_id = ? AND load_kg IS NOT NULL
    ORDER BY load_kg DESC, reps DESC LIMIT 1`).get(req.userId, id) as R | undefined;
  const months = await db.prepare(`SELECT substr(session_date, 1, 7) AS month, MAX(load_kg) AS maxLoad, MAX(reps) AS maxReps FROM set_logs
    WHERE user_id = ? AND exercise_id = ? AND session_date >= DATE_FORMAT(? - INTERVAL 150 DAY, '%Y-%m-%d') GROUP BY month ORDER BY month`).all(req.userId, id, today()) as R[];
  // Weekly points read better than three monthly ones; fall back to months when there is little data.
  const weeks = await db.prepare(`SELECT MIN(session_date) AS date, MAX(load_kg) AS maxLoad, MAX(reps) AS maxReps FROM set_logs
    WHERE user_id = ? AND exercise_id = ? AND session_date >= DATE_FORMAT(? - INTERVAL 90 DAY, '%Y-%m-%d') GROUP BY DATE_FORMAT(session_date, '%x-%v') ORDER BY date`).all(req.userId, id, today()) as R[];
  res.json({ record: best ? { loadKg: best.loadKg, reps: best.reps, date: best.date } : null, months, weeks });
});

/**
 * Strength overview: each exercise trained with load in the last 120 days, its weekly best load,
 * the first and latest of those, and the all-time record. Most trained first.
 */
training.get('/strength', async (req, res) => {
  const from = addDays(today(), -120);
  const rows = await db.prepare(`SELECT s.exercise_id AS id, MIN(s.session_date) AS date, MAX(s.load_kg) AS maxLoad, COUNT(DISTINCT s.session_date) AS days
    FROM set_logs s WHERE s.user_id = ? AND s.done = 1 AND s.load_kg IS NOT NULL AND s.load_kg > 0 AND s.session_date >= ?
    GROUP BY s.exercise_id, DATE_FORMAT(s.session_date, '%x-%v') ORDER BY date`).all(req.userId, from) as R[];
  const by = new Map<number, { date: string; maxLoad: number }[]>();
  const days = new Map<number, number>();
  for (const r of rows) {
    by.set(r.id, [...(by.get(r.id) ?? []), { date: r.date, maxLoad: Number(r.maxLoad) }]);
    days.set(r.id, (days.get(r.id) ?? 0) + Number(r.days));
  }
  if (!by.size) { res.json([]); return; }
  const ids = [...by.keys()];
  const marks = ids.map(() => '?').join(',');
  const ex = new Map((await db.prepare(`SELECT id, name, muscle_group, media_url FROM exercises WHERE id IN (${marks})`).all(...ids) as R[]).map((e) => [e.id, e]));
  const rec = new Map((await db.prepare(`SELECT exercise_id AS id, MAX(load_kg) AS m FROM set_logs WHERE user_id = ? AND done = 1 AND exercise_id IN (${marks}) GROUP BY exercise_id`).all(req.userId, ...ids) as R[]).map((r) => [r.id, Number(r.m)]));
  const list = ids.filter((id) => ex.has(id)).map((id) => {
    const pts = by.get(id)!;
    const e = ex.get(id)!;
    return { exerciseId: id, name: e.name, muscleGroup: e.muscle_group, mediaUrl: e.media_url, sessions: days.get(id) ?? 0, points: pts,
      firstKg: pts[0].maxLoad, lastKg: pts[pts.length - 1].maxLoad, recordKg: rec.get(id) ?? pts[pts.length - 1].maxLoad, lastDate: pts[pts.length - 1].date };
  });
  list.sort((a, b) => b.sessions - a.sessions || b.lastDate.localeCompare(a.lastDate));
  res.json(list);
});

training.get('/exercises/:id/last', async (req, res) => {
  const id = idParam(req);
  const last = await db.prepare(`SELECT session_date FROM set_logs WHERE user_id = ? AND exercise_id = ? AND session_date < ? ORDER BY session_date DESC LIMIT 1`).get(req.userId, id, today()) as R | undefined;
  if (!last) { res.json({ date: null, sets: [] }); return; }
  const sets = await db.prepare(`SELECT set_number AS setNumber, reps, load_kg AS loadKg FROM set_logs WHERE user_id = ? AND exercise_id = ? AND session_date = ? ORDER BY set_number`).all(req.userId, id, last.session_date);
  const prev = await db.prepare(`SELECT MAX(load_kg) AS m FROM set_logs WHERE user_id = ? AND exercise_id = ? AND session_date < DATE_FORMAT(? - INTERVAL 6 DAY, '%Y-%m-%d') AND session_date >= DATE_FORMAT(? - INTERVAL 14 DAY, '%Y-%m-%d')`).get(req.userId, id, today(), today()) as R;
  res.json({ date: last.session_date, sets, previousWeekMaxKg: prev?.m ?? null });
});

// ============================================================ workouts (program)
/** Planned reps and load of each set, one entry per set. */
const setPlanSchema = z.array(z.object({ reps: z.string().trim().min(1).max(12), loadKg: z.number().min(0).max(500).nullable() })).max(12, 'No máximo 12 séries').nullable().optional();
type SetPlan = { reps: string; loadKg: number | null }[];
async function workoutDto(w: R, me: number, withItems = true) {
  const items = withItems ? (await db.prepare(`SELECT we.*, e.name, e.muscle_group, e.equipment, e.media_url, e.media_url_2, e.instructions FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id WHERE we.workout_id = ? ORDER BY we.position`).all(w.id) as R[]).map((i) => ({
    id: i.id, exerciseId: i.exercise_id, name: i.name, muscleGroup: i.muscle_group, equipment: i.equipment, mediaUrl: i.media_url, mediaFrames: [i.media_url, i.media_url_2].filter(Boolean), instructions: i.instructions,
    position: i.position, sets: i.sets, reps: i.reps, restSeconds: i.rest_seconds, targetLoadKg: i.target_load_kg, notes: i.notes,
    setPlan: parseJson<SetPlan | null>(i.set_plan, null),
  })) : undefined;
  const lastDone = await db.prepare(`SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ? AND workout_id = ?`).get(me, w.id) as R;
  const doneToday = await db.prepare(`SELECT COUNT(DISTINCT workout_exercise_id) AS n FROM set_logs WHERE user_id = ? AND session_date = ? AND workout_exercise_id IN (SELECT id FROM workout_exercises WHERE workout_id = ?)`).get(me, today(), w.id) as R;
  const count = (await db.prepare('SELECT COUNT(*) AS n FROM workout_exercises WHERE workout_id = ?').get(w.id) as R).n;
  const setCount = (await db.prepare('SELECT COALESCE(SUM(sets), 0) AS n FROM workout_exercises WHERE workout_id = ?').get(w.id) as R).n;
  return {
    id: w.id, letter: w.letter, name: w.name, modality: w.modality, weekday: w.weekday, estMinutes: w.est_minutes, notes: w.notes, position: w.position,
    author: w.author_id ? await userCard(w.author_id) : null, byMe: w.author_id === me, exerciseCount: count, setCount, lastDoneAt: lastDone?.d ?? null, exercisesDoneToday: doneToday.n, items,
  };
}

training.get('/plan', async (req, res) => {
  const t = today();
  const ws = weekStart(t);
  const workouts = await Promise.all((await db.prepare('SELECT * FROM workouts WHERE user_id = ? ORDER BY position, id').all(req.userId) as R[]).map(async (w) => {
    const dto = await workoutDto(w, req.userId, false);
    const doneThisWeek = !!await db.prepare(`SELECT 1 FROM activities WHERE user_id = ? AND workout_id = ? AND started_at >= ?`).get(req.userId, w.id, ws);
    return { ...dto, doneThisWeek, isToday: w.weekday === weekdayIndex(t) };
  }));
  const coach = await db.prepare(`SELECT p.user_id AS id FROM coaching c JOIN profiles p ON p.user_id = c.pro_id WHERE c.client_id = ? AND c.kind = 'training' LIMIT 1`).get(req.userId) as R | undefined;
  const first = await db.prepare(`SELECT MIN(date) AS d FROM plan_sessions WHERE user_id = ?`).get(req.userId) as R;
  const weekNumber = first?.d ? Math.max(1, Math.floor((Date.parse(ws) - Date.parse(weekStart(first.d))) / 6048e5) + 3) : null;
  res.json({ coach: coach ? await userCard(coach.id) : null, weekNumber, totalWeeks: 8, workouts, todayWeekday: weekdayIndex(t) });
});

/** Hybrid week: sessions per day with done status. */
training.get('/plan/week', async (req, res) => {
  const ws = req.query.start ? weekStart(String(req.query.start)) : weekStart(today());
  const rows = await db.prepare(`SELECT * FROM plan_sessions WHERE user_id = ? AND date >= ? AND date < ? ORDER BY date, id`).all(req.userId, ws, addDays(ws, 7)) as R[];
  const t = today();
  const days = Array.from({ length: 7 }, async (_, i) => {
    const date = addDays(ws, i);
    const sessions = await Promise.all(rows.filter((r) => r.date === date).map(async (r) => {
      const done = r.workout_id
        ? !!await db.prepare(`SELECT 1 FROM activities WHERE user_id = ? AND workout_id = ? AND substr(started_at, 1, 10) = ?`).get(req.userId, r.workout_id, date)
        : !!await db.prepare(`SELECT 1 FROM activities WHERE user_id = ? AND type = ? AND substr(started_at, 1, 10) = ?`).get(req.userId, r.modality, date);
      return { id: r.id, modality: r.modality, title: r.title, workoutId: r.workout_id, blocks: parseJson(r.blocks, []), notes: r.notes, estMinutes: r.est_minutes, done, status: done ? 'done' : date === t ? 'today' : date < t ? 'missed' : 'next' };
    }));
    return { date, weekday: i, isToday: date === t, sessions };
  });
  const coach = await db.prepare(`SELECT pro_id FROM coaching WHERE client_id = ? AND kind = 'training' LIMIT 1`).get(req.userId) as R | undefined;
  res.json({ start: ws, days, coach: coach ? await userCard(coach.pro_id) : null });
});

training.get('/workouts/:id', async (req, res) => {
  const w = await ownWorkout(idParam(req), req.userId);
  res.json(await workoutDto(w, req.userId));
});

const workoutSchema = z.object({
  name: z.string().trim().min(2, 'Dê um nome ao treino').max(60),
  letter: z.string().trim().max(2).optional().nullable(),
  modality: z.string().trim().max(30).default('Musculação'),
  weekday: z.number().int().min(0).max(6).optional().nullable(),
  estMinutes: z.number().int().min(5).max(300).optional().nullable(),
  notes: z.string().max(500).optional(),
  clientId: z.number().int().optional(),
  items: z.array(z.object({ exerciseId: z.number().int(), sets: z.number().int().min(1).max(12).default(3), reps: z.string().max(12).default('10'), restSeconds: z.number().int().min(15).max(300).default(60), targetLoadKg: z.number().min(0).max(500).nullable().optional(), setPlan: setPlanSchema })).optional(),
});

training.post('/workouts', async (req, res) => {
  const b = parse(workoutSchema, req.body);
  // A professional prescribes for a client they follow in training.
  const owner = b.clientId && b.clientId !== req.userId ? b.clientId : req.userId;
  if (owner !== req.userId) {
    if (!(await proCaps(req.userId)).training) throw new HttpError(403, 'Só profissionais de educação física podem receitar treino.');
    if (!await coaches(req.userId, owner, 'training')) throw new HttpError(403, 'Comece o acompanhamento de treino desse cliente antes.');
  }
  const id = await tx(async () => {
    const pos = (await db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM workouts WHERE user_id = ?').get(owner) as R).n;
    const wid = Number((await db.prepare('INSERT INTO workouts (user_id, author_id, letter, name, modality, weekday, est_minutes, notes, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(owner, req.userId, b.letter ?? null, b.name, b.modality, b.weekday ?? null, b.estMinutes ?? null, b.notes ?? '', pos)).lastInsertRowid);
    for (const [i, it] of (b.items ?? []).entries()) { await insertItem(wid, it, i); }
    return wid;
  });
  res.status(201).json(await workoutDto(await db.prepare('SELECT * FROM workouts WHERE id = ?').get(id) as R, req.userId));
});

training.patch('/workouts/:id', async (req, res) => {
  const id = idParam(req);
  const w = await ownWorkout(id, req.userId);
  const b = parse(workoutSchema.partial(), req.body);
  await db.prepare('UPDATE workouts SET name = ?, letter = ?, modality = ?, weekday = ?, est_minutes = ?, notes = ? WHERE id = ?')
    .run(b.name ?? w.name, b.letter === undefined ? w.letter : b.letter, b.modality ?? w.modality, b.weekday === undefined ? w.weekday : b.weekday, b.estMinutes === undefined ? w.est_minutes : b.estMinutes, b.notes ?? w.notes, id);
  res.json(await workoutDto(await db.prepare('SELECT * FROM workouts WHERE id = ?').get(id) as R, req.userId));
});

training.delete('/workouts/:id', async (req, res) => {
  const id = idParam(req);
  await ownWorkout(id, req.userId);
  await db.prepare('DELETE FROM workouts WHERE id = ?').run(id);
  res.status(204).end();
});

const itemSchema = z.object({ exerciseId: z.number().int(), sets: z.number().int().min(1).max(12).default(3), reps: z.string().max(12).default('10'), restSeconds: z.number().int().min(15, 'Descanso mínimo de 15 s').max(300, 'Descanso máximo de 5 min').default(60), targetLoadKg: z.number().min(0).max(500).nullable().optional(), notes: z.string().max(200).optional(), setPlan: setPlanSchema });

/** With a plan set by set, the summary columns (sets, reps, load) follow it. */
function planned<T extends { sets?: number; reps?: string; targetLoadKg?: number | null; setPlan?: SetPlan | null }>(it: T): T {
  const p = it.setPlan;
  if (!p?.length) return it;
  const reps = p.every((x) => x.reps === p[0]!.reps) ? p[0]!.reps : p.map((x) => x.reps).join('-').slice(0, 32);
  return { ...it, sets: p.length, reps, targetLoadKg: p.find((x) => x.loadKg != null)?.loadKg ?? null };
}

async function insertItem(workoutId: number, raw: z.infer<typeof itemSchema> | R, position: number) {
  const it = planned(raw as z.infer<typeof itemSchema>);
  if (!await db.prepare('SELECT 1 FROM exercises WHERE id = ?').get(it.exerciseId)) throw notFound('Exercício');
  return Number((await db.prepare('INSERT INTO workout_exercises (workout_id, exercise_id, position, sets, reps, rest_seconds, target_load_kg, notes, set_plan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(workoutId, it.exerciseId, position, it.sets ?? 3, it.reps ?? '10', it.restSeconds ?? 60, it.targetLoadKg ?? null, it.notes ?? '', it.setPlan?.length ? JSON.stringify(it.setPlan) : null)).lastInsertRowid);
}

training.post('/workouts/:id/items', async (req, res) => {
  const id = idParam(req);
  await ownWorkout(id, req.userId);
  const b = parse(itemSchema, req.body);
  const pos = (await db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM workout_exercises WHERE workout_id = ?').get(id) as R).n;
  await insertItem(id, b, pos);
  res.status(201).json(await workoutDto(await db.prepare('SELECT * FROM workouts WHERE id = ?').get(id) as R, req.userId));
});

training.patch('/workout-items/:id', async (req, res) => {
  const id = idParam(req);
  const it = await ownItem(id, req.userId);
  const b = planned(parse(itemSchema.partial().omit({ exerciseId: true }), req.body));
  // setPlan: undefined keeps it, null or [] clears it.
  const plan = b.setPlan === undefined ? it.set_plan : b.setPlan?.length ? JSON.stringify(b.setPlan) : null;
  await db.prepare('UPDATE workout_exercises SET sets = ?, reps = ?, rest_seconds = ?, target_load_kg = ?, notes = ?, set_plan = ? WHERE id = ?')
    .run(b.sets ?? it.sets, b.reps ?? it.reps, b.restSeconds ?? it.rest_seconds, b.targetLoadKg === undefined ? it.target_load_kg : b.targetLoadKg, b.notes ?? it.notes, plan, id);
  res.json(await workoutDto(await db.prepare('SELECT * FROM workouts WHERE id = ?').get(it.workout_id) as R, req.userId));
});

training.delete('/workout-items/:id', async (req, res) => {
  const id = idParam(req);
  const it = await ownItem(id, req.userId);
  await db.prepare('DELETE FROM workout_exercises WHERE id = ?').run(id);
  res.json(await workoutDto(await db.prepare('SELECT * FROM workouts WHERE id = ?').get(it.workout_id) as R, req.userId));
});

training.post('/workouts/:id/reorder', async (req, res) => {
  const id = idParam(req);
  await ownWorkout(id, req.userId);
  const order = parse(z.object({ itemIds: z.array(z.number().int()) }), req.body).itemIds;
  await tx(async () => {
    for (const [i, itemId] of order.entries()) await db.prepare('UPDATE workout_exercises SET position = ? WHERE id = ? AND workout_id = ?').run(i, itemId, id);
  });
  res.json(await workoutDto(await db.prepare('SELECT * FROM workouts WHERE id = ?').get(id) as R, req.userId));
});

async function ownWorkout(id: number, me: number) {
  const w = await db.prepare('SELECT * FROM workouts WHERE id = ?').get(id) as R | undefined;
  if (!w) throw notFound('Treino');
  if (w.user_id !== me && !await coaches(me, w.user_id, 'training')) throw forbidden();
  return w;
}
async function ownItem(id: number, me: number) {
  const it = await db.prepare('SELECT we.*, w.user_id FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id WHERE we.id = ?').get(id) as R | undefined;
  if (!it) throw notFound('Exercício do treino');
  if (it.user_id !== me && !await coaches(me, it.user_id, 'training')) throw forbidden();
  return it;
}

// ============================================================ set logs (during a gym session)
const setSchema = z.object({ workoutItemId: z.number().int(), setNumber: z.number().int().min(1).max(20), reps: z.number().int().min(0).max(100).nullable().optional(), loadKg: z.number().min(0).max(500).nullable().optional(), done: z.boolean().default(true) });

training.get('/workouts/:id/session', async (req, res) => {
  const id = idParam(req);
  await ownWorkout(id, req.userId);
  const rows = await db.prepare(`SELECT sl.workout_exercise_id AS workoutItemId, sl.set_number AS setNumber, sl.reps, sl.load_kg AS loadKg, sl.done FROM set_logs sl
    JOIN workout_exercises we ON we.id = sl.workout_exercise_id WHERE sl.user_id = ? AND sl.session_date = ? AND we.workout_id = ? AND sl.activity_id IS NULL ORDER BY sl.set_number`).all(req.userId, today(), id);
  res.json(rows);
});

training.put('/sets', async (req, res) => {
  const b = parse(setSchema, req.body);
  const it = await ownItem(b.workoutItemId, req.userId);
  const t = today();
  await db.prepare('DELETE FROM set_logs WHERE user_id = ? AND workout_exercise_id = ? AND session_date = ? AND set_number = ? AND activity_id IS NULL').run(req.userId, b.workoutItemId, t, b.setNumber);
  if (b.done) await db.prepare('INSERT INTO set_logs (user_id, workout_exercise_id, exercise_id, session_date, set_number, reps, load_kg, done) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    .run(req.userId, b.workoutItemId, it.exercise_id, t, b.setNumber, b.reps ?? null, b.loadKg ?? null);
  res.json({ ok: true });
});

// ============================================================ activities
const activitySchema = z.object({
  type: z.enum(['run', 'walk', 'bike', 'gym', 'functional', 'hyrox', 'swim', 'yoga', 'other']),
  title: z.string().trim().min(1).max(80),
  description: z.string().max(1000).default(''),
  place: z.string().max(80).default(''),
  startedAt: z.string().optional(),
  durationS: z.number().int().min(0).max(86400),
  distanceM: z.number().min(0).max(500000).nullable().optional(),
  calories: z.number().int().min(0).max(10000).nullable().optional(),
  elevationGainM: z.number().nullable().optional(),
  elevationMaxM: z.number().nullable().optional(),
  avgHr: z.number().int().min(30).max(230).nullable().optional(),
  workoutId: z.number().int().nullable().optional(),
  visibility: z.enum(['followers', 'coach', 'private']).default('followers'),
  route: z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)])).max(2000).optional(),
});

training.post('/activities', async (req, res) => {
  const b = parse(activitySchema, req.body);
  const startedAt = b.startedAt ?? new Date().toISOString().replace('T', ' ').slice(0, 19);
  const before = await personalRecords(req.userId);
  const id = await tx(async () => {
    let sets: number | null = null, volume: number | null = null, completion: string | null = null;
    if (b.workoutId) {
      await ownWorkout(b.workoutId, req.userId);
      const logs = await db.prepare(`SELECT sl.id, sl.reps, sl.load_kg FROM set_logs sl JOIN workout_exercises we ON we.id = sl.workout_exercise_id WHERE sl.user_id = ? AND sl.session_date = ? AND we.workout_id = ? AND sl.activity_id IS NULL`).all(req.userId, today(), b.workoutId) as R[];
      sets = logs.length; volume = Math.round(logs.reduce((s, l) => s + (l.load_kg ?? 0) * (l.reps ?? 0), 0));
      // A workout can be finished early: record which exercises were done and which were left out or half done.
      const plan = await db.prepare(`SELECT we.id, we.sets, e.name, (SELECT COUNT(*) FROM set_logs sl WHERE sl.workout_exercise_id = we.id AND sl.user_id = ? AND sl.session_date = ? AND sl.activity_id IS NULL AND sl.done = 1) AS done_sets
        FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id WHERE we.workout_id = ? ORDER BY we.position`).all(req.userId, today(), b.workoutId) as R[];
      const missing = plan.filter((p) => p.done_sets < p.sets).map((p) => ({ name: p.name as string, setsDone: p.done_sets as number, setsTarget: p.sets as number }));
      completion = plan.length ? JSON.stringify({ done: plan.length - missing.length, total: plan.length, missing }) : null;
    }
    const route = b.route?.length ? JSON.stringify(b.route.map(([la, ln]) => [Math.round(la * 1e5) / 1e5, Math.round(ln * 1e5) / 1e5])) : null;
    const aid = Number((await db.prepare(`INSERT INTO activities (user_id, type, title, description, place, started_at, duration_s, distance_m, calories, elevation_gain_m, elevation_max_m, avg_hr, sets_count, volume_kg, workout_id, visibility, route, completion)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(req.userId, b.type, b.title, b.description, b.place, startedAt, b.durationS, b.distanceM ?? null, b.calories ?? null, b.elevationGainM ?? null, b.elevationMaxM ?? null, b.avgHr ?? null, sets, volume, b.workoutId ?? null, b.visibility, route, completion)).lastInsertRowid);
    if (b.workoutId) await db.prepare(`UPDATE set_logs SET activity_id = ? WHERE user_id = ? AND session_date = ? AND activity_id IS NULL AND workout_exercise_id IN (SELECT id FROM workout_exercises WHERE workout_id = ?)`).run(aid, req.userId, today(), b.workoutId);
    // personal record check for runs
    if (b.type === 'run' && b.distanceM && b.distanceM >= 5000) {
      const t5 = Math.round(b.durationS * (5000 / b.distanceM));
      if (!before.k5 || t5 < before.k5.time) {
        const mm = Math.floor(t5 / 60), ss = String(t5 % 60).padStart(2, '0');
        await db.prepare('UPDATE activities SET is_pr = 1, pr_label = ? WHERE id = ?').run(`5 km em ${mm}:${ss}`, aid);
      }
    }
    // challenge progress
    if (b.distanceM) await db.prepare(`UPDATE challenge_participants SET progress_km = LEAST((SELECT goal_km FROM challenges c WHERE c.id = challenge_id), progress_km + ?) WHERE user_id = ? AND challenge_id IN (SELECT id FROM challenges WHERE modality = ? AND ends_at >= ?)`)
      .run(b.distanceM / 1000, req.userId, b.type, today());
    return aid;
  });
  res.status(201).json(await activityDto(await db.prepare('SELECT * FROM activities WHERE id = ?').get(id) as R));
});

training.get('/activities', async (req, res) => {
  const type = req.query.type ? String(req.query.type) : null;
  const rows = await db.prepare(`SELECT * FROM activities WHERE user_id = @me AND (@type IS NULL OR type = @type) ORDER BY started_at DESC LIMIT 100`).all({ me: req.userId, type }) as R[];
  res.json(await Promise.all(rows.map(activityDto)));
});

training.get('/activities/:id', async (req, res) => {
  const a = await db.prepare('SELECT * FROM activities WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!a) throw notFound('Atividade');
  // Strength records set in this workout: best load per exercise vs. the best before it.
  const best = await db.prepare(`SELECT sl.exercise_id, e.name, MAX(sl.load_kg) AS \`load\` FROM set_logs sl JOIN exercises e ON e.id = sl.exercise_id
    WHERE sl.activity_id = ? AND sl.load_kg IS NOT NULL GROUP BY sl.exercise_id`).all(a.id) as R[];
  const records = (await Promise.all(best.map(async (b) => {
    const prev = await db.prepare(`SELECT MAX(sl.load_kg) AS \`load\` FROM set_logs sl LEFT JOIN activities x ON x.id = sl.activity_id
      WHERE sl.user_id = ? AND sl.exercise_id = ? AND sl.load_kg IS NOT NULL AND (sl.activity_id IS NULL OR sl.activity_id <> ?) AND sl.session_date <= ? AND (x.started_at IS NULL OR x.started_at < ?)`)
      .get(a.user_id, b.exercise_id, a.id, a.started_at.slice(0, 10), a.started_at) as R;
    if (prev.load != null && b.load <= prev.load) return [];
    const reps = (await db.prepare('SELECT MAX(reps) AS r FROM set_logs WHERE activity_id = ? AND exercise_id = ? AND load_kg = ?').get(a.id, b.exercise_id, b.load) as R).r;
    return [{ exercise: b.name, loadKg: b.load, reps, deltaKg: prev.load != null ? Math.round((b.load - prev.load) * 10) / 10 : null }];
  }))).flat();
  res.json({ ...await activityDto(a), records });
});

training.patch('/activities/:id', async (req, res) => {
  const id = idParam(req);
  const a = await db.prepare('SELECT * FROM activities WHERE id = ?').get(id) as R | undefined;
  if (!a) throw notFound('Atividade');
  if (a.user_id !== req.userId) throw forbidden();
  const b = parse(z.object({ title: z.string().trim().min(1).max(80).optional(), description: z.string().max(1000).optional(), visibility: z.enum(['followers', 'coach', 'private']).optional() }), req.body);
  await db.prepare('UPDATE activities SET title = ?, description = ?, visibility = ? WHERE id = ?').run(b.title ?? a.title, b.description ?? a.description, b.visibility ?? a.visibility, id);
  res.json(await activityDto(await db.prepare('SELECT * FROM activities WHERE id = ?').get(id) as R));
});

training.delete('/activities/:id', async (req, res) => {
  const id = idParam(req);
  const a = await db.prepare('SELECT user_id FROM activities WHERE id = ?').get(id) as R | undefined;
  if (!a) throw notFound('Atividade');
  if (a.user_id !== req.userId) throw forbidden();
  await db.prepare('DELETE FROM activities WHERE id = ?').run(id);
  res.status(204).end();
});
