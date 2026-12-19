import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db/index.js';
import type { Ingredient } from '../db/recipes.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { addDays, today, weekStart } from '../lib/util.js';
import { deleteUpload, publicUrl, upload } from '../lib/upload.js';
import { requireHealthConsent } from '../services/consent.js';
import { userCard } from '../services/stats.js';
import { CUSTOM_GROUP, norm, SHOP_DAYS, shoppingList, type ShopKind } from '../services/shopping.js';

export const nutrition = Router();
type R = Record<string, any>;

// ============================================================ recipes and meal options
const r1 = (n: number) => Math.round(n);
function totals(ings: Ingredient[]) {
  const t = ings.reduce((a, i) => ({ kcal: a.kcal + i.kcal, p: a.p + i.proteinG, c: a.c + i.carbsG, f: a.f + i.fatG }), { kcal: 0, p: 0, c: 0, f: 0 });
  return { kcal: r1(t.kcal), proteinG: r1(t.p), carbsG: r1(t.c), fatG: r1(t.f) };
}
function recipeDto(r: R) {
  const ingredients = parseJson<Ingredient[]>(r.ingredients, []);
  return { id: r.id, name: r.name, category: r.category, minutes: r.minutes, difficulty: r.difficulty, portion: r.portion, tip: r.tip, ingredients, steps: parseJson<string[]>(r.steps, []), ...totals(ingredients), byLibrary: r.author_id == null, photoUrl: (r.photo_url as string | null) ?? null };
}
async function optionDto(o: R) {
  const recipe = o.recipe_id ? (await db.prepare('SELECT * FROM recipes WHERE id = ?').get(o.recipe_id) as R | undefined) : undefined;
  const rec = recipe ? recipeDto(recipe) : null;
  const extras = parseJson<Ingredient[]>(o.extras, []);
  const ingredients = [...(rec?.ingredients ?? []), ...extras];
  return {
    id: o.id, title: o.title, isDefault: !!o.is_default, recipeId: rec?.id ?? null, minutes: rec?.minutes ?? null, difficulty: rec?.difficulty ?? null,
    items: [rec ? rec.name : null, ...extras.map((e) => e.name)].filter(Boolean).join(', '), ingredients, steps: rec?.steps ?? [], ...totals(ingredients),
    photoUrl: (o.photo_url as string | null) ?? rec?.photoUrl ?? null, note: (o.note as string) ?? '',
  };
}
/** Meals without options from the nutritionist still get one option: the meal itself. */
async function optionsOf(m: R) {
  const rows = await db.prepare('SELECT * FROM meal_options WHERE meal_id = ? ORDER BY position, id').all(m.id) as R[];
  if (rows.length) return await Promise.all(rows.map(optionDto));
  const foods = parseJson<{ name: string; measure: string; grams: string; qty: number; kcal: number; proteinG: number; carbsG: number; fatG: number }[]>(m.foods, []);
  const ingredients: Ingredient[] = foods.map((f) => ({ name: f.name, measure: f.qty === 1 ? f.measure : `${String(f.qty).replace('.', ',')} × ${f.measure}`, grams: f.grams, kcal: Math.round(f.kcal * f.qty), proteinG: Math.round(f.proteinG * f.qty * 10) / 10, carbsG: Math.round(f.carbsG * f.qty * 10) / 10, fatG: Math.round(f.fatG * f.qty * 10) / 10 }));
  return [{ id: null, title: m.items, isDefault: true, recipeId: null, minutes: null, difficulty: null, items: m.items, ingredients, steps: [] as string[], kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g, photoUrl: (m.photo_url as string | null) ?? null, note: '' }];
}

/** Per-person extras on a recipe: in the plan (and by whom), and marked with the heart. */
async function recipeFor(r: R, userId: number) {
  const plan = await db.prepare(`SELECT o.id, o.meal_id, m.name, m.author_id FROM meal_options o JOIN meals m ON m.id = o.meal_id WHERE o.recipe_id = ? AND m.user_id = ? ORDER BY m.position LIMIT 1`).get(r.id, userId) as R | undefined;
  const fav = await db.prepare('SELECT 1 FROM recipe_favorites WHERE user_id = ? AND recipe_id = ?').get(userId, r.id);
  const author = plan?.author_id && plan.author_id !== userId ? await userCard(plan.author_id) : null;
  // Where it sits in the plan, so the recipe page can finish that meal with this option.
  const index = plan ? (await db.prepare('SELECT id FROM meal_options WHERE meal_id = ? ORDER BY position, id').all(plan.meal_id) as R[]).findIndex((x) => x.id === plan.id) : -1;
  return {
    ...recipeDto(r), inPlan: !!plan, planAuthor: author ? author.name : null, favorite: !!fav,
    planMeal: plan ? { id: plan.meal_id as number, name: plan.name as string, optionId: plan.id as number, optionIndex: index } : null,
  };
}

nutrition.get('/recipes', async (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const cat = String(req.query.category ?? '').trim();
  let list = await Promise.all((await db.prepare('SELECT * FROM recipes WHERE author_id IS NULL OR author_id = ? ORDER BY name').all(req.userId) as R[]).map(async (r) => await recipeFor(r, req.userId)));
  if (cat) list = list.filter((r) => r.category === cat);
  if (q) list = list.filter((r) => r.name.toLowerCase().includes(q) || r.ingredients.some((i) => i.name.toLowerCase().includes(q)));
  if (req.query.favorites === '1') list = list.filter((r) => r.favorite);
  // Recipes from the person's plan first.
  list.sort((a, b) => Number(b.inPlan) - Number(a.inPlan));
  res.json(list);
});

/** The nutritionist's suggestion: a recipe option in the plan that swaps for the meal's default. */
nutrition.get('/recipes/suggestion', async (req, res) => {
  const o = await db.prepare(`SELECT o.recipe_id, o.meal_id, m.name AS meal, m.author_id FROM meal_options o JOIN meals m ON m.id = o.meal_id
    WHERE m.user_id = ? AND m.author_id IS NOT NULL AND m.author_id <> ? AND o.recipe_id IS NOT NULL AND o.is_default = 0 ORDER BY m.position, o.position LIMIT 1`).get(req.userId, req.userId) as R | undefined;
  if (!o) { res.json(null); return; }
  const r = await db.prepare('SELECT * FROM recipes WHERE id = ?').get(o.recipe_id) as R;
  const def = await db.prepare('SELECT title FROM meal_options WHERE meal_id = ? AND is_default = 1 LIMIT 1').get(o.meal_id) as R | undefined;
  const coach = await userCard(o.author_id);
  const rec = await recipeFor(r, req.userId);
  res.json({ recipe: rec, meal: o.meal, coach, swapFor: def?.title ?? null });
});

nutrition.get('/recipes/:id', async (req, res) => {
  const r = await db.prepare('SELECT * FROM recipes WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!r) throw notFound('Receita');
  res.json(await recipeFor(r, req.userId));
});

nutrition.put('/recipes/:id/favorite', async (req, res) => {
  const id = idParam(req);
  if (!await db.prepare('SELECT 1 FROM recipes WHERE id = ?').get(id)) throw notFound('Receita');
  const on = parse(z.object({ on: z.boolean() }), req.body).on;
  if (on) await db.prepare('INSERT IGNORE INTO recipe_favorites (user_id, recipe_id) VALUES (?, ?)').run(req.userId, id);
  else await db.prepare('DELETE FROM recipe_favorites WHERE user_id = ? AND recipe_id = ?').run(req.userId, id);
  res.json({ favorite: on });
});

nutrition.get('/meals/:id/options', async (req, res) => {
  const m = await ownMeal(idParam(req), req.userId);
  const date = String(req.query.date ?? today());
  const log = await db.prepare('SELECT option_id, free, free_note FROM meal_logs WHERE meal_id = ? AND date = ?').get(m.id, date) as R | undefined;
  const coach = m.author_id && m.author_id !== req.userId ? await userCard(m.author_id) : null;
  res.json({
    meal: { id: m.id, time: m.time, name: m.name, kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g, note: (m.note as string) ?? '' },
    coach, options: await optionsOf(m), done: !!log, chosenOptionId: log?.option_id ?? null, free: !!log?.free, freeNote: (log?.free_note as string | null) ?? null, freeWeek: await freeWeek(req.userId, date),
  });
});

/**
 * Shopping lists, week (fresh food) and month (what keeps): every food of every option of the plan, with
 * what the person ticked, their own items, and the saved shopping. `resetDue`: the list is older than its
 * period, so the screen offers to start a new one.
 */
const kindParam = (v: unknown): ShopKind => (v === 'month' ? 'month' : 'week');
async function shoppingState(userId: number, kind: ShopKind) {
  const r = await db.prepare('SELECT * FROM shopping_lists WHERE user_id = ? AND kind = ?').get(userId, kind) as R | undefined;
  return { checked: parseJson<string[]>(r?.checked, []), custom: parseJson<string[]>(r?.custom, []), startedAt: (r?.started_at as string) ?? null, savedAt: (r?.saved_at as string | null) ?? null };
}
async function saveShopping(userId: number, kind: ShopKind, st: { checked: string[]; custom: string[]; startedAt: string | null; savedAt: string | null }) {
  await db.prepare(`INSERT INTO shopping_lists (user_id, kind, checked, custom, started_at, saved_at) VALUES (?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE checked = VALUES(checked), custom = VALUES(custom), started_at = VALUES(started_at), saved_at = VALUES(saved_at)`)
    .run(userId, kind, JSON.stringify(st.checked), JSON.stringify(st.custom), st.startedAt ?? new Date().toISOString(), st.savedAt);
}
const customKey = (name: string) => `c:${norm(name)}`;

nutrition.get('/nutrition/shopping', async (req, res) => {
  const kind = kindParam(req.query.kind);
  const meals = await db.prepare('SELECT * FROM meals WHERE user_id = ? ORDER BY time, position').all(req.userId) as R[];
  const shopMeals = await Promise.all(meals.map(async (m) => ({ name: m.name as string, note: m.note as string | null, options: await optionsOf(m) })));
  const groups = shoppingList(shopMeals, kind);
  const st = await shoppingState(req.userId, kind);
  if (st.custom.length) groups.push({ name: CUSTOM_GROUP, hint: null, items: st.custom.map((name) => ({ key: customKey(name), name, amount: '', detail: null, must: false, meals: [], custom: true })) });
  const keys = new Set(groups.flatMap((g) => g.items.map((i) => i.key)));
  const checked = st.checked.filter((k) => keys.has(k));
  const started = st.startedAt ? Date.parse(st.startedAt) : null;
  res.json({
    kind, days: SHOP_DAYS[kind], hasPlan: meals.length > 0, groups, checked, count: keys.size,
    startedAt: st.startedAt, savedAt: st.savedAt,
    resetDue: started != null && Date.now() - started > SHOP_DAYS[kind] * 86400000,
  });
});

nutrition.put('/nutrition/shopping/:kind/check', async (req, res) => {
  const kind = kindParam(req.params.kind);
  const b = parse(z.object({ key: z.string().min(1).max(120), on: z.boolean() }), req.body);
  const st = await shoppingState(req.userId, kind);
  const set = new Set(st.checked);
  if (b.on) set.add(b.key); else set.delete(b.key);
  await saveShopping(req.userId, kind, { ...st, checked: [...set].slice(0, 500) });
  res.json({ checked: [...set] });
});

nutrition.post('/nutrition/shopping/:kind/custom', async (req, res) => {
  const kind = kindParam(req.params.kind);
  const b = parse(z.object({ name: z.string().trim().min(1).max(60) }), req.body);
  const st = await shoppingState(req.userId, kind);
  if (st.custom.length >= 100) throw new HttpError(400, 'Sua lista já tem 100 itens seus.');
  if (!st.custom.some((n) => customKey(n) === customKey(b.name))) st.custom.push(b.name);
  await saveShopping(req.userId, kind, st);
  res.status(201).json({ key: customKey(b.name) });
});

nutrition.delete('/nutrition/shopping/:kind/custom/:key', async (req, res) => {
  const kind = kindParam(req.params.kind);
  const key = String(req.params.key);
  const st = await shoppingState(req.userId, kind);
  await saveShopping(req.userId, kind, { ...st, custom: st.custom.filter((n) => customKey(n) !== key), checked: st.checked.filter((k) => k !== key) });
  res.status(204).end();
});

/** "Salvar compra": keeps what was ticked as the shopping done today. */
nutrition.post('/nutrition/shopping/:kind/save', async (req, res) => {
  const kind = kindParam(req.params.kind);
  const st = await shoppingState(req.userId, kind);
  const savedAt = new Date().toISOString();
  await saveShopping(req.userId, kind, { ...st, savedAt });
  res.json({ savedAt, checked: st.checked.length });
});

/** "Nova lista": nothing ticked, a new period starts; the person's own items stay. */
nutrition.post('/nutrition/shopping/:kind/reset', async (req, res) => {
  const kind = kindParam(req.params.kind);
  const st = await shoppingState(req.userId, kind);
  await saveShopping(req.userId, kind, { ...st, checked: [], startedAt: new Date().toISOString(), savedAt: null });
  res.json({ ok: true });
});

nutrition.get('/nutrition/day', async (req, res) => {
  const date = String(req.query.date ?? today());
  const target = await db.prepare('SELECT * FROM nutrition_targets WHERE user_id = ?').get(req.userId) as R | undefined;
  const meals = await Promise.all((await db.prepare('SELECT * FROM meals WHERE user_id = ? ORDER BY time, position').all(req.userId) as R[]).map(async (m) => {
    const log = await db.prepare('SELECT option_id, photo_url, free, free_note FROM meal_logs WHERE meal_id = ? AND date = ?').get(m.id, date) as R | undefined;
    const opt = log?.option_id ? (await db.prepare('SELECT * FROM meal_options WHERE id = ?').get(log.option_id) as R | undefined) : undefined;
    const chosen = opt ? await optionDto(opt) : null;
    const optionsCount = (await db.prepare('SELECT COUNT(*) AS n FROM meal_options WHERE meal_id = ?').get(m.id) as R).n as number;
    // Picture of the dish: the option eaten, else the meal's own, else its first option with one.
    const firstPhoto = chosen?.photoUrl ?? (m.photo_url as string | null) ?? ((await db.prepare(`SELECT COALESCE(o.photo_url, r.photo_url) AS p FROM meal_options o LEFT JOIN recipes r ON r.id = o.recipe_id
      WHERE o.meal_id = ? AND COALESCE(o.photo_url, r.photo_url) IS NOT NULL ORDER BY o.is_default DESC, o.position, o.id LIMIT 1`).get(m.id) as R | undefined)?.p as string | undefined) ?? null;
    // A finished meal counts with the macros of the option actually eaten; a free meal is outside the plan and is not counted.
    const free = !!log?.free;
    const src = free ? { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 } : chosen ?? { kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g };
    return {
      free, freeNote: (log?.free_note as string | null) ?? null,
      id: m.id, time: m.time, name: m.name, items: free ? (log?.free_note || 'Refeição livre') : chosen ? chosen.items : m.items, kcal: src.kcal, proteinG: src.proteinG, carbsG: src.carbsG, fatG: src.fatG,
      byMe: m.author_id === req.userId, done: !!log, chosenTitle: chosen?.title ?? null, optionsCount: Math.max(1, optionsCount), photoUrl: (log?.photo_url as string | null) ?? null, dishPhoto: firstPhoto,
    };
  }));
  const eaten = meals.filter((m) => m.done).reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.proteinG, c: a.c + m.carbsG, f: a.f + m.fatG }), { kcal: 0, p: 0, c: 0, f: 0 });
  const water = (await db.prepare('SELECT COALESCE(SUM(ml), 0) AS ml FROM water_logs WHERE user_id = ? AND date = ?').get(req.userId, date) as R).ml as number;
  const coach = await db.prepare(`SELECT pro_id FROM coaching WHERE client_id = ? AND kind = 'nutrition' LIMIT 1`).get(req.userId) as R | undefined;
  const nowHHMM = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const nextMealId = meals.find((m) => !m.done && m.time >= nowHHMM)?.id ?? meals.find((m) => !m.done)?.id ?? null;
  res.json({
    date, coach: coach ? await userCard(coach.pro_id) : null, note: target?.note ?? '',
    target: target ? { kcal: target.kcal, proteinG: target.protein_g, carbsG: target.carbs_g, fatG: target.fat_g, waterMl: target.water_ml } : null,
    eaten: { kcal: eaten.kcal, proteinG: eaten.p, carbsG: eaten.c, fatG: eaten.f }, waterMl: water, meals, nextMealId, freeWeek: await freeWeek(req.userId, date),
  });
});

nutrition.put('/meals/:id/done', async (req, res) => {
  const id = idParam(req);
  await ownMeal(id, req.userId);
  const b = parse(z.object({
    done: z.boolean(), date: z.string().optional(), optionId: z.number().int().positive().nullable().optional(),
    free: z.boolean().default(false), freeNote: z.string().trim().max(200).nullable().optional(),
  }), req.body);
  const date = b.date ?? today();
  if (b.done) await requireHealthConsent(req.userId);
  if (b.optionId != null && !await db.prepare('SELECT 1 FROM meal_options WHERE id = ? AND meal_id = ?').get(b.optionId, id)) throw new HttpError(400, 'Essa opção não pertence a esta refeição.');
  if (b.done) await db.prepare(`INSERT INTO meal_logs (meal_id, user_id, date, option_id, free, free_note) VALUES (?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE option_id = VALUES(option_id), free = VALUES(free), free_note = VALUES(free_note)`).run(id, req.userId, date, b.free ? null : b.optionId ?? null, b.free ? 1 : 0, b.free ? b.freeNote || null : null);
  else {
    const old = await db.prepare('SELECT photo_url FROM meal_logs WHERE meal_id = ? AND date = ?').get(id, date) as R | undefined;
    await db.prepare('DELETE FROM meal_logs WHERE meal_id = ? AND date = ?').run(id, date);
    await deleteUpload(old?.photo_url ?? null);
  }
  res.json({ ok: true });
});

/** Photo of the plate for a meal finished today; the nutritionist sees it in the follow-up. */
nutrition.post('/meals/:id/photo', upload.single('photo', 'image'), async (req, res) => {
  const id = idParam(req);
  await ownMeal(id, req.userId);
  if (!req.file) throw new HttpError(400, 'Envie uma foto.');
  try { await requireHealthConsent(req.userId); } catch (e) { await deleteUpload(publicUrl(req.file.filename)); throw e; }
  if (!req.file.mimetype.startsWith('image/')) { await deleteUpload(publicUrl(req.file.filename)); throw new HttpError(415, 'A foto do prato precisa ser uma imagem.'); }
  const log = await db.prepare('SELECT photo_url FROM meal_logs WHERE meal_id = ? AND date = ?').get(id, today()) as R | undefined;
  if (!log) { await deleteUpload(publicUrl(req.file.filename)); throw new HttpError(409, 'Conclua a refeição antes de registrar a foto.'); }
  const url = publicUrl(req.file.filename);
  await db.prepare('UPDATE meal_logs SET photo_url = ? WHERE meal_id = ? AND date = ?').run(url, id, today());
  await deleteUpload(log.photo_url ?? null);
  res.json({ photoUrl: url });
});

const mealSchema = z.object({
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Horário no formato HH:MM'),
  name: z.string().trim().min(2).max(40),
  items: z.string().trim().min(2).max(300),
  kcal: z.number().int().min(0).max(5000).default(0),
  proteinG: z.number().int().min(0).max(500).default(0),
  carbsG: z.number().int().min(0).max(1000).default(0),
  fatG: z.number().int().min(0).max(500).default(0),
});

nutrition.post('/meals', async (req, res) => {
  const b = parse(mealSchema, req.body);
  const id = Number((await db.prepare('INSERT INTO meals (user_id, author_id, time, name, items, kcal, protein_g, carbs_g, fat_g) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(req.userId, req.userId, b.time, b.name, b.items, b.kcal, b.proteinG, b.carbsG, b.fatG)).lastInsertRowid);
  res.status(201).json({ id });
});

nutrition.patch('/meals/:id', async (req, res) => {
  const id = idParam(req);
  const m = await ownMeal(id, req.userId);
  const b = parse(mealSchema.partial(), req.body);
  await db.prepare('UPDATE meals SET time = ?, name = ?, items = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ? WHERE id = ?')
    .run(b.time ?? m.time, b.name ?? m.name, b.items ?? m.items, b.kcal ?? m.kcal, b.proteinG ?? m.protein_g, b.carbsG ?? m.carbs_g, b.fatG ?? m.fat_g, id);
  res.json({ ok: true });
});

nutrition.delete('/meals/:id', async (req, res) => {
  const id = idParam(req);
  const m = await ownMeal(id, req.userId);
  if (m.author_id !== req.userId) throw new HttpError(403, 'Essa refeição foi definida pelo seu nutricionista. Peça o ajuste a ele.');
  await db.prepare('DELETE FROM meals WHERE id = ?').run(id);
  res.status(204).end();
});

nutrition.post('/water', async (req, res) => {
  const b = parse(z.object({ ml: z.number().int().min(50).max(2000).default(250), date: z.string().optional() }), req.body);
  await requireHealthConsent(req.userId);
  await db.prepare('INSERT INTO water_logs (user_id, date, ml) VALUES (?, ?, ?)').run(req.userId, b.date ?? today(), b.ml);
  res.status(201).json({ ok: true });
});

nutrition.delete('/water/last', async (req, res) => {
  const date = String(req.query.date ?? today());
  await db.prepare('DELETE FROM water_logs WHERE id = (SELECT id FROM water_logs WHERE user_id = ? AND date = ? ORDER BY id DESC LIMIT 1)').run(req.userId, date);
  res.status(204).end();
});

/** Free meals used in the week of `date` and how many the nutritionist allows. */
export async function freeWeek(userId: number, date: string) {
  const ws = weekStart(date);
  const used = (await db.prepare('SELECT COUNT(*) AS n FROM meal_logs WHERE user_id = ? AND free = 1 AND date >= ? AND date <= ?').get(userId, ws, addDays(ws, 6)) as R).n as number;
  const allowed = ((await db.prepare('SELECT free_meals FROM nutrition_targets WHERE user_id = ?').get(userId) as R | undefined)?.free_meals as number | undefined) ?? 1;
  return { used, allowed };
}

async function ownMeal(id: number, me: number) {
  const m = await db.prepare('SELECT * FROM meals WHERE id = ?').get(id) as R | undefined;
  if (!m) throw notFound('Refeição');
  if (m.user_id !== me) throw forbidden();
  return m;
}
