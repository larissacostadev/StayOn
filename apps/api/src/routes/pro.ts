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

pro.patch('/me/pro-profile', async (req, res) => {
  const b = parse(proProfileSchema, req.body);
  const cur = parseJson<Record<string, unknown>>((await db.prepare('SELECT pro_profile FROM profiles WHERE user_id = ?').get(req.userId) as R).pro_profile, {});
  const next = { ...cur, ...b, registry: { ...(cur.registry as object ?? {}), ...(b.registry ?? {}) } };
  await db.prepare('UPDATE profiles SET pro_profile = ? WHERE user_id = ?').run(JSON.stringify(next), req.userId);
  res.json(next);
});

pro.get('/pro/dashboard', async (req, res) => {
  await requirePro(req.userId);
  const t = today(), ws = weekStart(t);
  const clients = (await db.prepare('SELECT DISTINCT client_id FROM coaching WHERE pro_id = ?').all(req.userId) as R[]).map((r) => r.client_id as number);
  const invite = (await db.prepare('SELECT invite_code FROM coaching WHERE pro_id = ? AND invite_code IS NOT NULL LIMIT 1').get(req.userId) as R | undefined)?.invite_code ?? null;
  const ids = clients.length ? clients : [-1];
  const inList = ids.map(() => '?').join(',');
  const trainedToday = (await db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM activities WHERE user_id IN (${inList}) AND substr(started_at, 1, 10) = ?`).get(...ids, t) as R).n;
  const plannedToday = (await db.prepare(`SELECT COUNT(*) AS n FROM plan_sessions WHERE author_id = ? AND date = ?`).get(req.userId, t) as R).n;
  const weekWorkouts = (await db.prepare(`SELECT COUNT(*) AS n FROM activities WHERE user_id IN (${inList}) AND started_at >= ?`).get(...ids, ws) as R).n;
  const weekPrs = (await db.prepare(`SELECT COUNT(*) AS n FROM activities WHERE user_id IN (${inList}) AND is_pr = 1 AND started_at >= ?`).get(...ids, ws) as R).n;
  const active = (await db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM activities WHERE user_id IN (${inList}) AND started_at >= ?`).get(...ids, addDays(t, -14)) as R).n;

  const alerts: R[] = [];
  for (const c of clients) {
    const last = (await db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;
    const days = last ? Math.round((Date.parse(t) - Date.parse(last)) / 864e5) : null;
    const pr = await db.prepare(`SELECT id, pr_label FROM activities WHERE user_id = ? AND is_pr = 1 AND started_at >= ? ORDER BY started_at DESC LIMIT 1`).get(c, addDays(t, -7)) as R | undefined;
    const unread = await db.prepare(`SELECT m.body, m.conversation_id FROM messages m JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = ?
      WHERE m.sender_id = ? AND m.created_at > COALESCE(cm.last_read_at, '0') ORDER BY m.created_at DESC LIMIT 1`).get(req.userId, c) as R | undefined;
    const card = (await userCard(c))!;
    if (days == null || days >= 4) alerts.push({ client: card, kind: 'stopped', text: days == null ? 'Ainda não registrou treino' : `${days} dias sem treinar`, action: 'Mandar recado' });
    if (unread) alerts.push({ client: card, kind: 'message', text: unread.body.length > 48 ? `${unread.body.slice(0, 46)}…` : unread.body, action: 'Responder', conversationId: unread.conversation_id });
    if (pr) {
      const post = await db.prepare('SELECT id FROM posts WHERE activity_id = ?').get(pr.id) as R | undefined;
      const liked = post ? !!await db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, req.userId) : false;
      alerts.push({ client: card, kind: 'record', text: `Bateu PR: ${pr.pr_label}`, action: liked ? 'Curtido' : 'Curtir', activityId: pr.id, postId: post?.id, liked });
    }
  }
  const todayActs = await Promise.all((await db.prepare(`SELECT * FROM activities WHERE user_id IN (${inList}) AND substr(started_at, 1, 10) = ? ORDER BY started_at DESC LIMIT 10`).all(...ids, t) as R[]).map(async (a) => ({
    id: a.id, type: a.type, title: a.title, who: (await userCard(a.user_id))?.name.split(' ')[0] ?? '', time: a.started_at.slice(11, 16), durationS: a.duration_s, distanceM: a.distance_m, setsCount: a.sets_count,
  })));
  const clientList = await Promise.all(clients.map(async (c) => {
    const last = (await db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;
    return { ...(await userCard(c))!, lastActivity: last };
  }));
  const consultations = await Promise.all((await db.prepare(`SELECT * FROM consultations WHERE pro_id = ? AND status = 'scheduled' AND starts_at >= ? ORDER BY starts_at LIMIT 5`).all(req.userId, `${t}T00:00`) as R[]).map(async (k) => ({
    id: k.id, startsAt: k.starts_at, mode: k.mode, reason: k.reason, client: await userCard(k.client_id),
    joinUrl: k.mode === 'presencial' ? null : `https://meet.jit.si/${k.room}${k.mode === 'call' ? '#config.startWithVideoMuted=true' : ''}`,
  })));
  res.json({ consultations, caps: await proCaps(req.userId), clientList, clients: clients.length, active, trainedToday, plannedToday: Math.max(plannedToday, trainedToday), weekWorkouts, weekPrs, alerts, today: todayActs, invite });
});

// ============================================================ prescribing: clients, training and diet
type Kind = 'training' | 'nutrition';
export async function requirePro(id: number) {
  const me = await db.prepare('SELECT role FROM users WHERE id = ?').get(id) as R | undefined;
  if (me?.role !== 'pro') throw new HttpError(403, 'Disponível só para contas de profissional.');
}
/** What this professional prescribes, from the areas chosen in onboarding: personal (training), nutritionist (diet) or both. */
export async function proCaps(id: number): Promise<{ training: boolean; nutrition: boolean }> {
  const r = await db.prepare('SELECT pro_profile, pro_title FROM profiles WHERE user_id = ?').get(id) as R | undefined;
  const areas = parseJson<{ areas?: string[] }>(r?.pro_profile, {}).areas ?? [];
  if (!areas.length) { const nutri = /nutri/i.test(String(r?.pro_title ?? '')); return { training: !nutri, nutrition: nutri }; }
  return { training: areas.some((a) => a !== 'nutri'), nutrition: areas.includes('nutri') };
}
export const kindsOf = async (proId: number, clientId: number) => (await db.prepare('SELECT kind FROM coaching WHERE pro_id = ? AND client_id = ?').all(proId, clientId) as R[]).map((r) => r.kind as Kind);
/** True when this professional follows the client in that area (used by the workout and diet routes). */
export const coaches = async (proId: number, clientId: number, kind: Kind) => !!await db.prepare('SELECT 1 FROM coaching WHERE pro_id = ? AND client_id = ? AND kind = ?').get(proId, clientId, kind);
export async function requireClient(proId: number, clientId: number) {
  await requirePro(proId);
  const kinds = await kindsOf(proId, clientId);
  if (!kinds.length) throw notFound('Cliente');
  return kinds;
}

const lastActivity = async (c: number) => (await db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;

pro.get('/pro/clients', async (req, res) => {
  await requirePro(req.userId);
  const ids = (await db.prepare('SELECT DISTINCT client_id FROM coaching WHERE pro_id = ? ORDER BY client_id').all(req.userId) as R[]).map((r) => r.client_id as number);
  res.json(await Promise.all(ids.map(async (c) => ({
    ...(await userCard(c))!, kinds: await kindsOf(req.userId, c), lastActivity: await lastActivity(c),
    workouts: (await db.prepare('SELECT COUNT(*) AS n FROM workouts WHERE user_id = ? AND author_id = ? AND template_id IS NULL').get(c, req.userId) as R).n,
    meals: (await db.prepare('SELECT COUNT(*) AS n FROM meals WHERE user_id = ? AND author_id = ?').get(c, req.userId) as R).n,
  }))));
});

type Food = { foodId: number | null; name: string; measure: string; grams: string; qty: number; kcal: number; proteinG: number; carbsG: number; fatG: number };
const r1 = (n: number) => Math.round(n * 10) / 10;
/** Foods of a meal: what the nutritionist saved, else the ingredients of its default option. */
async function mealFoods(m: R): Promise<Food[]> {
  const saved = parseJson<Food[] | null>(m.foods, null);
  if (saved) return saved;
  const opt = await db.prepare('SELECT * FROM meal_options WHERE meal_id = ? ORDER BY is_default DESC, position, id LIMIT 1').get(m.id) as R | undefined;
  if (!opt) return [];
  const rec = opt.recipe_id ? (await db.prepare('SELECT ingredients FROM recipes WHERE id = ?').get(opt.recipe_id) as R | undefined) : undefined;
  const ings = [...parseJson<R[]>(rec?.ingredients, []), ...parseJson<R[]>(opt.extras, [])].filter((i) => i.kcal > 0);
  return await Promise.all(ings.map(async (i) => ({ foodId: (await db.prepare('SELECT id FROM foods WHERE owner_id IS NULL AND name = ?').get(i.name) as R | undefined)?.id ?? null, name: i.name, measure: i.measure, grams: i.grams, qty: 1, kcal: i.kcal, proteinG: i.proteinG, carbsG: i.carbsG, fatG: i.fatG })));
}
const sum = (fs: Food[]) => fs.reduce((a, f) => ({ kcal: a.kcal + f.kcal * f.qty, proteinG: a.proteinG + f.proteinG * f.qty, carbsG: a.carbsG + f.carbsG * f.qty, fatG: a.fatG + f.fatG * f.qty }), { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
const qtyLabel = (f: Food) => (f.qty === 1 ? f.measure : `${String(f.qty).replace('.', ',')} × ${f.measure}`);

async function clientDetail(proId: number, c: number) {
  const kinds = await kindsOf(proId, c);
  const workouts = await Promise.all((await db.prepare('SELECT * FROM workouts WHERE user_id = ? AND template_id IS NULL ORDER BY position, id').all(c) as R[]).map(async (w) => ({
    id: w.id, letter: w.letter, name: w.name, modality: w.modality, weekday: w.weekday, byMe: w.author_id === proId, authorName: w.author_id ? (await userCard(w.author_id))?.name ?? null : null,
    exerciseCount: (await db.prepare('SELECT COUNT(*) AS n FROM workout_exercises WHERE workout_id = ?').get(w.id) as R).n,
    setCount: (await db.prepare('SELECT COALESCE(SUM(sets), 0) AS n FROM workout_exercises WHERE workout_id = ?').get(w.id) as R).n,
    lastDoneAt: (await db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ? AND workout_id = ?').get(c, w.id) as R).d,
  })));
  const tg = await db.prepare('SELECT * FROM nutrition_targets WHERE user_id = ?').get(c) as R | undefined;
  const meals = await Promise.all((await db.prepare('SELECT * FROM meals WHERE user_id = ? ORDER BY time, position').all(c) as R[]).map(async (m) => ({
    id: m.id, time: m.time, name: m.name, items: m.items, kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g, byClient: m.author_id === c, foods: await mealFoods(m),
    optionsCount: (await db.prepare('SELECT COUNT(*) AS n FROM meal_options WHERE meal_id = ?').get(m.id) as R).n,
  })));
  return {
    client: await userCard(c), kinds, caps: await proCaps(proId), lastActivity: await lastActivity(c), workouts,
    diet: {
      targets: tg ? { kcal: tg.kcal, proteinG: tg.protein_g, carbsG: tg.carbs_g, fatG: tg.fat_g, waterMl: tg.water_ml, freeMeals: tg.free_meals ?? 1, note: tg.note } : null,
      authorName: tg?.author_id ? (await userCard(tg.author_id))?.name ?? null : null, byMe: tg?.author_id === proId, meals,
    },
  };
}

pro.get('/pro/clients/:id', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  res.json(await clientDetail(req.userId, c));
});

/** Start following the client in one more area (a personal who is also a nutritionist adds the diet). */
pro.post('/pro/clients/:id/kinds', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  const { kind } = parse(z.object({ kind: z.enum(['training', 'nutrition']) }), req.body);
  if (!(await proCaps(req.userId))[kind]) throw new HttpError(403, kind === 'nutrition' ? 'Só nutricionistas podem receitar dieta. Inclua a área nos dados do seu perfil.' : 'Só profissionais de educação física podem receitar treino.');
  const code = (await db.prepare('SELECT invite_code FROM coaching WHERE pro_id = ? AND invite_code IS NOT NULL LIMIT 1').get(req.userId) as R | undefined)?.invite_code ?? null;
  await db.prepare('INSERT IGNORE INTO coaching (pro_id, client_id, kind, invite_code) VALUES (?, ?, ?, ?)').run(req.userId, c, kind, code);
  res.json(await clientDetail(req.userId, c));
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
pro.put('/pro/clients/:id/diet', async (req, res) => {
  const c = idParam(req);
  await requireClient(req.userId, c);
  if (!(await proCaps(req.userId)).nutrition) throw new HttpError(403, 'Só nutricionistas podem receitar dieta. Inclua a área nos dados do seu perfil.');
  if (!await coaches(req.userId, c, 'nutrition')) throw new HttpError(403, 'Comece o acompanhamento de dieta desse cliente antes.');
  const b = parse(dietSchema, req.body);
  await tx(async () => {
    const t = b.targets;
    await db.prepare(`INSERT INTO nutrition_targets (user_id, author_id, kcal, protein_g, carbs_g, fat_g, water_ml, free_meals, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE author_id = VALUES(author_id), kcal = VALUES(kcal), protein_g = VALUES(protein_g), carbs_g = VALUES(carbs_g), fat_g = VALUES(fat_g), water_ml = VALUES(water_ml), free_meals = VALUES(free_meals), note = VALUES(note)`)
      .run(c, req.userId, t.kcal, t.proteinG, t.carbsG, t.fatG, t.waterMl, t.freeMeals, t.note);
    const current = await db.prepare('SELECT * FROM meals WHERE user_id = ? AND author_id IS NOT ? ').all(c, c) as R[];
    for (const m of current) if (!b.meals.some((x) => x.id === m.id)) await db.prepare('DELETE FROM meals WHERE id = ?').run(m.id);
    for (const [i, m] of b.meals.entries()) {
      const foods = m.foods.map((f) => ({ ...f, kcal: r1(f.kcal), proteinG: r1(f.proteinG), carbsG: r1(f.carbsG), fatG: r1(f.fatG) }));
      const tot = sum(foods);
      const items = foods.map((f) => f.name).join(', ').slice(0, 300);
      const row = m.id ? current.find((x) => x.id === m.id) : undefined;
      if (m.id && !row) throw notFound('Refeição');
      if (row) {
        const changed = JSON.stringify(await mealFoods(row)) !== JSON.stringify(foods);
        await db.prepare('UPDATE meals SET time = ?, name = ?, position = ?, author_id = ? WHERE id = ?').run(m.time, m.name, i, changed ? req.userId : row.author_id, row.id);
        if (!changed) continue;
        await db.prepare('UPDATE meals SET items = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, foods = ? WHERE id = ?').run(items, Math.round(tot.kcal), Math.round(tot.proteinG), Math.round(tot.carbsG), Math.round(tot.fatG), JSON.stringify(foods), row.id);
        // The main option follows the new foods; the alternatives the client can swap to stay.
        const opt = await db.prepare('SELECT id FROM meal_options WHERE meal_id = ? ORDER BY is_default DESC, position, id LIMIT 1').get(row.id) as R | undefined;
        if (opt) await db.prepare('UPDATE meal_options SET title = ?, recipe_id = NULL, extras = ? WHERE id = ?').run(items.slice(0, 60), JSON.stringify(foods.map(asIngredient)), opt.id);
      } else {
        await db.prepare('INSERT INTO meals (user_id, author_id, time, name, items, kcal, protein_g, carbs_g, fat_g, foods, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(c, req.userId, m.time, m.name, items, Math.round(tot.kcal), Math.round(tot.proteinG), Math.round(tot.carbsG), Math.round(tot.fatG), JSON.stringify(foods), i);
      }
    }
  });
  res.json(await clientDetail(req.userId, c));
});

// ------------------------------------------------------------ diet templates ("Dieta fixa 1.200 kcal"), reused for many clients
const templateSchema = z.object({
  name: z.string().trim().min(2, 'Dê um nome ao modelo').max(60),
  description: z.string().trim().max(300).default(''),
  targets: dietSchema.shape.targets,
  meals: z.array(z.object({ time: z.string().regex(/^\d{2}:\d{2}$/, 'Horário no formato HH:MM'), name: z.string().trim().min(2, 'Dê um nome a cada refeição').max(40), foods: z.array(foodSchema).min(1, 'Cada refeição precisa de pelo menos um alimento').max(30) }))
    .min(1, 'Adicione alimentos em pelo menos uma refeição.').max(10),
});
function templateDto(r: R, me: number) {
  const meals = parseJson<{ time: string; name: string; foods: Food[] }[]>(r.meals, []);
  const t = sum(meals.flatMap((m) => m.foods));
  return {
    id: r.id as number, name: r.name as string, description: r.description as string, starter: r.pro_id == null, mine: r.pro_id === me,
    targets: parseJson(r.targets, null), meals, mealCount: meals.length,
    kcal: Math.round(t.kcal), proteinG: Math.round(t.proteinG), carbsG: Math.round(t.carbsG), fatG: Math.round(t.fatG),
  };
}
async function requireNutritionist(me: number) {
  await requirePro(me);
  if (!(await proCaps(me)).nutrition) throw new HttpError(403, 'Os modelos de dieta são para nutricionistas. Inclua a área nos dados do seu perfil.');
}
async function ownTemplate(id: number, me: number) {
  const r = await db.prepare('SELECT * FROM diet_templates WHERE id = ?').get(id) as R | undefined;
  if (!r || (r.pro_id != null && r.pro_id !== me)) throw notFound('Modelo');
  return r;
}
pro.get('/pro/diet-templates', async (req, res) => {
  await requireNutritionist(req.userId);
  const rows = await db.prepare('SELECT * FROM diet_templates WHERE pro_id = ? OR pro_id IS NULL ORDER BY pro_id IS NULL, updated_at DESC, id DESC').all(req.userId) as R[];
  res.json(rows.map((r) => templateDto(r, req.userId)));
});
pro.get('/pro/diet-templates/:id', async (req, res) => {
  await requireNutritionist(req.userId);
  res.json(templateDto(await ownTemplate(idParam(req), req.userId), req.userId));
});
pro.post('/pro/diet-templates', async (req, res) => {
  await requireNutritionist(req.userId);
  const b = parse(templateSchema, req.body);
  if ((await db.prepare('SELECT COUNT(*) AS n FROM diet_templates WHERE pro_id = ?').get(req.userId) as R).n >= 100) throw new HttpError(400, 'Você já tem 100 modelos. Apague algum antes.');
  const id = Number((await db.prepare('INSERT INTO diet_templates (pro_id, name, description, targets, meals) VALUES (?, ?, ?, ?, ?)')
    .run(req.userId, b.name, b.description, JSON.stringify(b.targets), JSON.stringify(b.meals))).lastInsertRowid);
  res.status(201).json(templateDto(await ownTemplate(id, req.userId), req.userId));
});
pro.put('/pro/diet-templates/:id', async (req, res) => {
  await requireNutritionist(req.userId);
  const r = await ownTemplate(idParam(req), req.userId);
  if (r.pro_id == null) throw new HttpError(403, 'Os modelos do StayOn não mudam. Duplique para ter o seu.');
  const b = parse(templateSchema, req.body);
  await db.prepare('UPDATE diet_templates SET name = ?, description = ?, targets = ?, meals = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(b.name, b.description, JSON.stringify(b.targets), JSON.stringify(b.meals), r.id);
  res.json(templateDto(await ownTemplate(r.id, req.userId), req.userId));
});
pro.delete('/pro/diet-templates/:id', async (req, res) => {
  await requireNutritionist(req.userId);
  const r = await ownTemplate(idParam(req), req.userId);
  if (r.pro_id == null) throw new HttpError(403, 'Os modelos do StayOn não podem ser apagados.');
  await db.prepare('DELETE FROM diet_templates WHERE id = ?').run(r.id);
  res.status(204).end();
});

/** A food as a recipe-style ingredient (scaled to the prescribed quantity), for the client's meal page. */
export const asIngredient = (f: Food) => ({ name: f.name, measure: qtyLabel(f), grams: f.grams, kcal: r1(f.kcal * f.qty), proteinG: r1(f.proteinG * f.qty), carbsG: r1(f.carbsG * f.qty), fatG: r1(f.fatG * f.qty) });

// ------------------------------------------------------------ food list (fixed StayOn list + foods the professional registers)
const foodDto = (f: R, me: number) => ({ id: f.id, name: f.name, measure: f.measure, grams: f.grams, kcal: f.kcal, proteinG: f.protein_g, carbsG: f.carbs_g, fatG: f.fat_g, mine: f.owner_id === me });
pro.get('/foods', async (req, res) => {
  const q = `%${String(req.query.q ?? '').trim()}%`;
  const rows = await db.prepare('SELECT * FROM foods WHERE (owner_id IS NULL OR owner_id = ?) AND name LIKE ? ORDER BY owner_id IS NULL, name LIMIT 200').all(req.userId, q) as R[];
  res.json(rows.map((f) => foodDto(f, req.userId)));
});
const newFood = z.object({
  name: z.string().trim().min(2, 'Dê um nome ao alimento').max(60), measure: z.string().trim().min(1, 'Diga a porção, por exemplo 1 unidade').max(40), grams: z.string().trim().max(20).default(''),
  kcal: z.number().min(0).max(3000), proteinG: z.number().min(0).max(300).default(0), carbsG: z.number().min(0).max(500).default(0), fatG: z.number().min(0).max(300).default(0),
});
pro.post('/foods', async (req, res) => {
  const b = parse(newFood, req.body);
  const id = Number((await db.prepare('INSERT INTO foods (owner_id, name, measure, grams, kcal, protein_g, carbs_g, fat_g) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(req.userId, b.name, b.measure, b.grams, b.kcal, b.proteinG, b.carbsG, b.fatG)).lastInsertRowid);
  res.status(201).json(foodDto(await db.prepare('SELECT * FROM foods WHERE id = ?').get(id) as R, req.userId));
});
pro.delete('/foods/:id', async (req, res) => {
  const f = await db.prepare('SELECT * FROM foods WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!f) throw notFound('Alimento');
  if (f.owner_id !== req.userId) throw forbidden();
  await db.prepare('DELETE FROM foods WHERE id = ?').run(f.id);
  res.status(204).end();
});
