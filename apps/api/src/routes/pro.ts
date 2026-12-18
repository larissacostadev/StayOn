import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson, tx } from '../db/index.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { addDays, today, weekStart } from '../lib/util.js';
import { userCard } from '../services/stats.js';

/** Professional side: onboarding details (registry, services) and the daily dashboard. */
export const pro = Router();
type R = Record<string, any>;

const service = z.object({ title: z.string().trim().min(2).max(60), detail: z.string().max(200).default(''), priceCents: z.number().int().min(0).max(10_000_000), active: z.boolean().default(true), icons: z.array(z.string()).max(3).default([]) });
const proProfileSchema = z.object({
  areas: z.array(z.string()).max(6),
  registry: z.object({ number: z.string().trim().max(20), uf: z.string().trim().max(2), fullName: z.string().trim().max(80), documentSent: z.boolean() }).partial(),
  specialties: z.array(z.string()).max(12),
  format: z.enum(['online', 'presencial', 'ambos']),
  city: z.string().max(60), place: z.string().max(120), slots: z.number().int().min(0).max(500),
  years: z.number().int().min(0).max(60), about: z.string().max(300),
  services: z.array(service).max(10),
  plan: z.enum(['start', 'pro', 'equipe']),
}).partial();

pro.patch('/me/pro-profile', (req, res) => {
  const b = parse(proProfileSchema, req.body);
  const cur = parseJson<Record<string, unknown>>((db.prepare('SELECT pro_profile FROM profiles WHERE user_id = ?').get(req.userId) as R).pro_profile, {});
  const next = { ...cur, ...b, registry: { ...(cur.registry as object ?? {}), ...(b.registry ?? {}) } };
  db.prepare('UPDATE profiles SET pro_profile = ? WHERE user_id = ?').run(JSON.stringify(next), req.userId);
  res.json(next);
});

pro.get('/pro/dashboard', (req, res) => {
  requirePro(req.userId);
  const t = today(), ws = weekStart(t);
  const clients = (db.prepare('SELECT DISTINCT client_id FROM coaching WHERE pro_id = ?').all(req.userId) as R[]).map((r) => r.client_id as number);
  const invite = (db.prepare('SELECT invite_code FROM coaching WHERE pro_id = ? AND invite_code IS NOT NULL LIMIT 1').get(req.userId) as R | undefined)?.invite_code ?? null;
  const ids = clients.length ? clients : [-1];
  const inList = ids.map(() => '?').join(',');
  const trainedToday = (db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM activities WHERE user_id IN (${inList}) AND substr(started_at, 1, 10) = ?`).get(...ids, t) as R).n;
  const plannedToday = (db.prepare(`SELECT COUNT(*) AS n FROM plan_sessions WHERE author_id = ? AND date = ?`).get(req.userId, t) as R).n;
  const weekWorkouts = (db.prepare(`SELECT COUNT(*) AS n FROM activities WHERE user_id IN (${inList}) AND started_at >= ?`).get(...ids, ws) as R).n;
  const weekPrs = (db.prepare(`SELECT COUNT(*) AS n FROM activities WHERE user_id IN (${inList}) AND is_pr = 1 AND started_at >= ?`).get(...ids, ws) as R).n;
  const active = (db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM activities WHERE user_id IN (${inList}) AND started_at >= ?`).get(...ids, addDays(t, -14)) as R).n;

  const alerts: R[] = [];
  for (const c of clients) {
    const last = (db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;
    const days = last ? Math.round((Date.parse(t) - Date.parse(last)) / 864e5) : null;
    const pr = db.prepare(`SELECT id, pr_label FROM activities WHERE user_id = ? AND is_pr = 1 AND started_at >= ? ORDER BY started_at DESC LIMIT 1`).get(c, addDays(t, -7)) as R | undefined;
    const unread = db.prepare(`SELECT m.body, m.conversation_id FROM messages m JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = ?
      WHERE m.sender_id = ? AND m.created_at > COALESCE(cm.last_read_at, '0') ORDER BY m.created_at DESC LIMIT 1`).get(req.userId, c) as R | undefined;
    const card = userCard(c)!;
    if (days == null || days >= 4) alerts.push({ client: card, kind: 'stopped', text: days == null ? 'Ainda não registrou treino' : `${days} dias sem treinar`, action: 'Mandar recado' });
    if (unread) alerts.push({ client: card, kind: 'message', text: unread.body.length > 48 ? `${unread.body.slice(0, 46)}…` : unread.body, action: 'Responder', conversationId: unread.conversation_id });
    if (pr) {
      const post = db.prepare('SELECT id FROM posts WHERE activity_id = ?').get(pr.id) as R | undefined;
      const liked = post ? !!db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, req.userId) : false;
      alerts.push({ client: card, kind: 'record', text: `Bateu PR: ${pr.pr_label}`, action: liked ? 'Curtido' : 'Curtir', activityId: pr.id, postId: post?.id, liked });
    }
  }
  const todayActs = (db.prepare(`SELECT * FROM activities WHERE user_id IN (${inList}) AND substr(started_at, 1, 10) = ? ORDER BY started_at DESC LIMIT 10`).all(...ids, t) as R[]).map((a) => ({
    id: a.id, type: a.type, title: a.title, who: userCard(a.user_id)?.name.split(' ')[0] ?? '', time: a.started_at.slice(11, 16), durationS: a.duration_s, distanceM: a.distance_m, setsCount: a.sets_count,
  }));
  const clientList = clients.map((c) => {
    const last = (db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;
    return { ...userCard(c)!, lastActivity: last };
  });
  const consultations = (db.prepare(`SELECT * FROM consultations WHERE pro_id = ? AND status = 'scheduled' AND starts_at >= ? ORDER BY starts_at LIMIT 5`).all(req.userId, `${t}T00:00`) as R[]).map((k) => ({
    id: k.id, startsAt: k.starts_at, mode: k.mode, reason: k.reason, client: userCard(k.client_id),
    joinUrl: k.mode === 'presencial' ? null : `https://meet.jit.si/${k.room}${k.mode === 'call' ? '#config.startWithVideoMuted=true' : ''}`,
  }));
  res.json({ consultations, caps: proCaps(req.userId), clientList, clients: clients.length, active, trainedToday, plannedToday: Math.max(plannedToday, trainedToday), weekWorkouts, weekPrs, alerts, today: todayActs, invite });
});

/** Demo helper: lets the app act as the demo professional without login (multi-user is ready on the server). */
pro.get('/demo/accounts', (_req, res) => {
  const rows = db.prepare(`SELECT p.user_id AS id, p.display_name AS name, u.role FROM profiles p JOIN users u ON u.id = p.user_id WHERE p.username IN ('biamartins', 'anaprado', 'rafaellima') ORDER BY u.role = 'pro', p.username = 'rafaellima'`).all();
  res.json(rows);
});

// ============================================================ prescribing: clients, training and diet
type Kind = 'training' | 'nutrition';
export function requirePro(id: number) {
  const me = db.prepare('SELECT role FROM users WHERE id = ?').get(id) as R | undefined;
  if (me?.role !== 'pro') throw new HttpError(403, 'Disponível só para contas de profissional.');
}
/** What this professional prescribes, from the areas chosen in onboarding: personal (training), nutritionist (diet) or both. */
export function proCaps(id: number): { training: boolean; nutrition: boolean } {
  const r = db.prepare('SELECT pro_profile, pro_title FROM profiles WHERE user_id = ?').get(id) as R | undefined;
  const areas = parseJson<{ areas?: string[] }>(r?.pro_profile, {}).areas ?? [];
  if (!areas.length) { const nutri = /nutri/i.test(String(r?.pro_title ?? '')); return { training: !nutri, nutrition: nutri }; }
  return { training: areas.some((a) => a !== 'nutri'), nutrition: areas.includes('nutri') };
}
export const kindsOf = (proId: number, clientId: number) => (db.prepare('SELECT kind FROM coaching WHERE pro_id = ? AND client_id = ?').all(proId, clientId) as R[]).map((r) => r.kind as Kind);
/** True when this professional follows the client in that area (used by the workout and diet routes). */
export const coaches = (proId: number, clientId: number, kind: Kind) => !!db.prepare('SELECT 1 FROM coaching WHERE pro_id = ? AND client_id = ? AND kind = ?').get(proId, clientId, kind);
export function requireClient(proId: number, clientId: number) {
  requirePro(proId);
  const kinds = kindsOf(proId, clientId);
  if (!kinds.length) throw notFound('Cliente');
  return kinds;
}

const lastActivity = (c: number) => (db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;

pro.get('/pro/clients', (req, res) => {
  requirePro(req.userId);
  const ids = (db.prepare('SELECT DISTINCT client_id FROM coaching WHERE pro_id = ? ORDER BY client_id').all(req.userId) as R[]).map((r) => r.client_id as number);
  res.json(ids.map((c) => ({
    ...userCard(c)!, kinds: kindsOf(req.userId, c), lastActivity: lastActivity(c),
    workouts: (db.prepare('SELECT COUNT(*) AS n FROM workouts WHERE user_id = ? AND author_id = ?').get(c, req.userId) as R).n,
    meals: (db.prepare('SELECT COUNT(*) AS n FROM meals WHERE user_id = ? AND author_id = ?').get(c, req.userId) as R).n,
  })));
});

type Food = { foodId: number | null; name: string; measure: string; grams: string; qty: number; kcal: number; proteinG: number; carbsG: number; fatG: number };
const r1 = (n: number) => Math.round(n * 10) / 10;
/** Foods of a meal: what the nutritionist saved, else the ingredients of its default option. */
function mealFoods(m: R): Food[] {
  const saved = parseJson<Food[] | null>(m.foods, null);
  if (saved) return saved;
  const opt = db.prepare('SELECT * FROM meal_options WHERE meal_id = ? ORDER BY is_default DESC, position, id LIMIT 1').get(m.id) as R | undefined;
  if (!opt) return [];
  const rec = opt.recipe_id ? (db.prepare('SELECT ingredients FROM recipes WHERE id = ?').get(opt.recipe_id) as R | undefined) : undefined;
  const ings = [...parseJson<R[]>(rec?.ingredients, []), ...parseJson<R[]>(opt.extras, [])].filter((i) => i.kcal > 0);
  return ings.map((i) => ({ foodId: (db.prepare('SELECT id FROM foods WHERE owner_id IS NULL AND name = ?').get(i.name) as R | undefined)?.id ?? null, name: i.name, measure: i.measure, grams: i.grams, qty: 1, kcal: i.kcal, proteinG: i.proteinG, carbsG: i.carbsG, fatG: i.fatG }));
}
const sum = (fs: Food[]) => fs.reduce((a, f) => ({ kcal: a.kcal + f.kcal * f.qty, proteinG: a.proteinG + f.proteinG * f.qty, carbsG: a.carbsG + f.carbsG * f.qty, fatG: a.fatG + f.fatG * f.qty }), { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
const qtyLabel = (f: Food) => (f.qty === 1 ? f.measure : `${String(f.qty).replace('.', ',')} × ${f.measure}`);

function clientDetail(proId: number, c: number) {
  const kinds = kindsOf(proId, c);
  const workouts = (db.prepare('SELECT * FROM workouts WHERE user_id = ? ORDER BY position, id').all(c) as R[]).map((w) => ({
    id: w.id, letter: w.letter, name: w.name, modality: w.modality, weekday: w.weekday, byMe: w.author_id === proId, authorName: w.author_id ? userCard(w.author_id)?.name ?? null : null,
    exerciseCount: (db.prepare('SELECT COUNT(*) AS n FROM workout_exercises WHERE workout_id = ?').get(w.id) as R).n,
    setCount: (db.prepare('SELECT COALESCE(SUM(sets), 0) AS n FROM workout_exercises WHERE workout_id = ?').get(w.id) as R).n,
    lastDoneAt: (db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ? AND workout_id = ?').get(c, w.id) as R).d,
  }));
  const tg = db.prepare('SELECT * FROM nutrition_targets WHERE user_id = ?').get(c) as R | undefined;
  const meals = (db.prepare('SELECT * FROM meals WHERE user_id = ? ORDER BY time, position').all(c) as R[]).map((m) => ({
    id: m.id, time: m.time, name: m.name, items: m.items, kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g, byClient: m.author_id === c, foods: mealFoods(m),
    optionsCount: (db.prepare('SELECT COUNT(*) AS n FROM meal_options WHERE meal_id = ?').get(m.id) as R).n,
  }));
  return {
    client: userCard(c), kinds, caps: proCaps(proId), lastActivity: lastActivity(c), workouts,
    diet: {
      targets: tg ? { kcal: tg.kcal, proteinG: tg.protein_g, carbsG: tg.carbs_g, fatG: tg.fat_g, waterMl: tg.water_ml, freeMeals: tg.free_meals ?? 1, note: tg.note } : null,
      authorName: tg?.author_id ? userCard(tg.author_id)?.name ?? null : null, byMe: tg?.author_id === proId, meals,
    },
  };
}

pro.get('/pro/clients/:id', (req, res) => {
  const c = idParam(req);
  requireClient(req.userId, c);
  res.json(clientDetail(req.userId, c));
});

/** Start following the client in one more area (a personal who is also a nutritionist adds the diet). */
pro.post('/pro/clients/:id/kinds', (req, res) => {
  const c = idParam(req);
  requireClient(req.userId, c);
  const { kind } = parse(z.object({ kind: z.enum(['training', 'nutrition']) }), req.body);
  if (!proCaps(req.userId)[kind]) throw new HttpError(403, kind === 'nutrition' ? 'Só nutricionistas podem receitar dieta. Inclua a área nos dados do seu perfil.' : 'Só profissionais de educação física podem receitar treino.');
  const code = (db.prepare('SELECT invite_code FROM coaching WHERE pro_id = ? AND invite_code IS NOT NULL LIMIT 1').get(req.userId) as R | undefined)?.invite_code ?? null;
  db.prepare('INSERT OR IGNORE INTO coaching (pro_id, client_id, kind, invite_code) VALUES (?, ?, ?, ?)').run(req.userId, c, kind, code);
  res.json(clientDetail(req.userId, c));
});

const foodSchema = z.object({
  foodId: z.number().int().nullable().default(null), name: z.string().trim().min(2).max(60), measure: z.string().trim().min(1).max(40), grams: z.string().trim().max(20).default(''),
  qty: z.number().min(0.25).max(20), kcal: z.number().min(0).max(3000), proteinG: z.number().min(0).max(300), carbsG: z.number().min(0).max(500), fatG: z.number().min(0).max(300),
});
const dietSchema = z.object({
  targets: z.object({ kcal: z.number().int().min(800).max(6000), proteinG: z.number().int().min(0).max(500), carbsG: z.number().int().min(0).max(1000), fatG: z.number().int().min(0).max(400), waterMl: z.number().int().min(500).max(8000), freeMeals: z.number().int().min(0).max(7).default(1), note: z.string().max(300).default('') }),
  meals: z.array(z.object({
    id: z.number().int().optional(), time: z.string().regex(/^\d{2}:\d{2}$/, 'Horário no formato HH:MM'), name: z.string().trim().min(2, 'Dê um nome a cada refeição').max(40),
    foods: z.array(foodSchema).min(1, 'Cada refeição precisa de pelo menos um alimento').max(30),
  })).max(10),
});

/** Saves the whole diet: targets, and the meals the professionals wrote (meals the client added stay as they are). */
pro.put('/pro/clients/:id/diet', (req, res) => {
  const c = idParam(req);
  requireClient(req.userId, c);
  if (!proCaps(req.userId).nutrition) throw new HttpError(403, 'Só nutricionistas podem receitar dieta. Inclua a área nos dados do seu perfil.');
  if (!coaches(req.userId, c, 'nutrition')) throw new HttpError(403, 'Comece o acompanhamento de dieta desse cliente antes.');
  const b = parse(dietSchema, req.body);
  tx(() => {
    const t = b.targets;
    db.prepare(`INSERT INTO nutrition_targets (user_id, author_id, kcal, protein_g, carbs_g, fat_g, water_ml, free_meals, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET author_id = excluded.author_id, kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g, water_ml = excluded.water_ml, free_meals = excluded.free_meals, note = excluded.note`)
      .run(c, req.userId, t.kcal, t.proteinG, t.carbsG, t.fatG, t.waterMl, t.freeMeals, t.note);
    const current = db.prepare('SELECT * FROM meals WHERE user_id = ? AND author_id IS NOT ? ').all(c, c) as R[];
    for (const m of current) if (!b.meals.some((x) => x.id === m.id)) db.prepare('DELETE FROM meals WHERE id = ?').run(m.id);
    b.meals.forEach((m, i) => {
      const foods = m.foods.map((f) => ({ ...f, kcal: r1(f.kcal), proteinG: r1(f.proteinG), carbsG: r1(f.carbsG), fatG: r1(f.fatG) }));
      const tot = sum(foods);
      const items = foods.map((f) => f.name).join(', ').slice(0, 300);
      const row = m.id ? current.find((x) => x.id === m.id) : undefined;
      if (m.id && !row) throw notFound('Refeição');
      if (row) {
        const changed = JSON.stringify(mealFoods(row)) !== JSON.stringify(foods);
        db.prepare('UPDATE meals SET time = ?, name = ?, position = ?, author_id = ? WHERE id = ?').run(m.time, m.name, i, changed ? req.userId : row.author_id, row.id);
        if (!changed) return;
        db.prepare('UPDATE meals SET items = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, foods = ? WHERE id = ?').run(items, Math.round(tot.kcal), Math.round(tot.proteinG), Math.round(tot.carbsG), Math.round(tot.fatG), JSON.stringify(foods), row.id);
        // The main option follows the new foods; the alternatives the client can swap to stay.
        const opt = db.prepare('SELECT id FROM meal_options WHERE meal_id = ? ORDER BY is_default DESC, position, id LIMIT 1').get(row.id) as R | undefined;
        if (opt) db.prepare('UPDATE meal_options SET title = ?, recipe_id = NULL, extras = ? WHERE id = ?').run(items.slice(0, 60), JSON.stringify(foods.map(asIngredient)), opt.id);
      } else {
        db.prepare('INSERT INTO meals (user_id, author_id, time, name, items, kcal, protein_g, carbs_g, fat_g, foods, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(c, req.userId, m.time, m.name, items, Math.round(tot.kcal), Math.round(tot.proteinG), Math.round(tot.carbsG), Math.round(tot.fatG), JSON.stringify(foods), i);
      }
    });
  });
  res.json(clientDetail(req.userId, c));
});

/** A food as a recipe-style ingredient (scaled to the prescribed quantity), for the client's meal page. */
export const asIngredient = (f: Food) => ({ name: f.name, measure: qtyLabel(f), grams: f.grams, kcal: r1(f.kcal * f.qty), proteinG: r1(f.proteinG * f.qty), carbsG: r1(f.carbsG * f.qty), fatG: r1(f.fatG * f.qty) });

// ------------------------------------------------------------ food list (fixed StayOn list + foods the professional registers)
const foodDto = (f: R, me: number) => ({ id: f.id, name: f.name, measure: f.measure, grams: f.grams, kcal: f.kcal, proteinG: f.protein_g, carbsG: f.carbs_g, fatG: f.fat_g, mine: f.owner_id === me });
pro.get('/foods', (req, res) => {
  const q = `%${String(req.query.q ?? '').trim()}%`;
  const rows = db.prepare('SELECT * FROM foods WHERE (owner_id IS NULL OR owner_id = ?) AND name LIKE ? ORDER BY owner_id IS NULL, name COLLATE NOCASE LIMIT 200').all(req.userId, q) as R[];
  res.json(rows.map((f) => foodDto(f, req.userId)));
});
const newFood = z.object({
  name: z.string().trim().min(2, 'Dê um nome ao alimento').max(60), measure: z.string().trim().min(1, 'Diga a porção, por exemplo 1 unidade').max(40), grams: z.string().trim().max(20).default(''),
  kcal: z.number().min(0).max(3000), proteinG: z.number().min(0).max(300).default(0), carbsG: z.number().min(0).max(500).default(0), fatG: z.number().min(0).max(300).default(0),
});
pro.post('/foods', (req, res) => {
  const b = parse(newFood, req.body);
  const id = Number(db.prepare('INSERT INTO foods (owner_id, name, measure, grams, kcal, protein_g, carbs_g, fat_g) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(req.userId, b.name, b.measure, b.grams, b.kcal, b.proteinG, b.carbsG, b.fatG).lastInsertRowid);
  res.status(201).json(foodDto(db.prepare('SELECT * FROM foods WHERE id = ?').get(id) as R, req.userId));
});
pro.delete('/foods/:id', (req, res) => {
  const f = db.prepare('SELECT * FROM foods WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!f) throw notFound('Alimento');
  if (f.owner_id !== req.userId) throw forbidden();
  db.prepare('DELETE FROM foods WHERE id = ?').run(f.id);
  res.status(204).end();
});
