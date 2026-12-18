import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db/index.js';
import type { Ingredient } from '../db/recipes.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { today } from '../lib/util.js';
import { userCard } from '../services/stats.js';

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
  return { id: r.id, name: r.name, category: r.category, minutes: r.minutes, difficulty: r.difficulty, portion: r.portion, tip: r.tip, ingredients, steps: parseJson<string[]>(r.steps, []), ...totals(ingredients), byLibrary: r.author_id == null };
}
function optionDto(o: R) {
  const recipe = o.recipe_id ? (db.prepare('SELECT * FROM recipes WHERE id = ?').get(o.recipe_id) as R | undefined) : undefined;
  const rec = recipe ? recipeDto(recipe) : null;
  const extras = parseJson<Ingredient[]>(o.extras, []);
  const ingredients = [...(rec?.ingredients ?? []), ...extras];
  return {
    id: o.id, title: o.title, isDefault: !!o.is_default, recipeId: rec?.id ?? null, minutes: rec?.minutes ?? null, difficulty: rec?.difficulty ?? null,
    items: [rec ? rec.name : null, ...extras.map((e) => e.name)].filter(Boolean).join(', '), ingredients, steps: rec?.steps ?? [], ...totals(ingredients),
  };
}
/** Meals without options from the nutritionist still get one option: the meal itself. */
function optionsOf(m: R) {
  const rows = db.prepare('SELECT * FROM meal_options WHERE meal_id = ? ORDER BY position, id').all(m.id) as R[];
  if (rows.length) return rows.map(optionDto);
  return [{ id: null, title: m.items, isDefault: true, recipeId: null, minutes: null, difficulty: null, items: m.items, ingredients: [] as Ingredient[], steps: [] as string[], kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g }];
}

nutrition.get('/recipes', (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const cat = String(req.query.category ?? '').trim();
  let list = (db.prepare('SELECT * FROM recipes WHERE author_id IS NULL OR author_id = ? ORDER BY name').all(req.userId) as R[]).map(recipeDto);
  if (cat) list = list.filter((r) => r.category === cat);
  if (q) list = list.filter((r) => r.name.toLowerCase().includes(q) || r.ingredients.some((i) => i.name.toLowerCase().includes(q)));
  res.json(list);
});

nutrition.get('/recipes/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM recipes WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!r) throw notFound('Receita');
  res.json(recipeDto(r));
});

nutrition.get('/meals/:id/options', (req, res) => {
  const m = ownMeal(idParam(req), req.userId);
  const date = String(req.query.date ?? today());
  const log = db.prepare('SELECT option_id FROM meal_logs WHERE meal_id = ? AND date = ?').get(m.id, date) as R | undefined;
  const coach = m.author_id && m.author_id !== req.userId ? userCard(m.author_id) : null;
  res.json({
    meal: { id: m.id, time: m.time, name: m.name, kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g },
    coach, options: optionsOf(m), done: !!log, chosenOptionId: log?.option_id ?? null,
  });
});

nutrition.get('/nutrition/day', (req, res) => {
  const date = String(req.query.date ?? today());
  const target = db.prepare('SELECT * FROM nutrition_targets WHERE user_id = ?').get(req.userId) as R | undefined;
  const meals = (db.prepare('SELECT * FROM meals WHERE user_id = ? ORDER BY time, position').all(req.userId) as R[]).map((m) => {
    const log = db.prepare('SELECT option_id FROM meal_logs WHERE meal_id = ? AND date = ?').get(m.id, date) as R | undefined;
    const opt = log?.option_id ? (db.prepare('SELECT * FROM meal_options WHERE id = ?').get(log.option_id) as R | undefined) : undefined;
    const chosen = opt ? optionDto(opt) : null;
    const optionsCount = (db.prepare('SELECT COUNT(*) AS n FROM meal_options WHERE meal_id = ?').get(m.id) as R).n as number;
    // A finished meal counts with the macros of the option actually eaten.
    const src = chosen ?? { kcal: m.kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g };
    return {
      id: m.id, time: m.time, name: m.name, items: chosen ? chosen.items : m.items, kcal: src.kcal, proteinG: src.proteinG, carbsG: src.carbsG, fatG: src.fatG,
      byMe: m.author_id === req.userId, done: !!log, chosenTitle: chosen?.title ?? null, optionsCount: Math.max(1, optionsCount),
    };
  });
  const eaten = meals.filter((m) => m.done).reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.proteinG, c: a.c + m.carbsG, f: a.f + m.fatG }), { kcal: 0, p: 0, c: 0, f: 0 });
  const water = (db.prepare('SELECT COALESCE(SUM(ml), 0) AS ml FROM water_logs WHERE user_id = ? AND date = ?').get(req.userId, date) as R).ml as number;
  const coach = db.prepare(`SELECT pro_id FROM coaching WHERE client_id = ? AND kind = 'nutrition' LIMIT 1`).get(req.userId) as R | undefined;
  const nowHHMM = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const nextMealId = meals.find((m) => !m.done && m.time >= nowHHMM)?.id ?? meals.find((m) => !m.done)?.id ?? null;
  res.json({
    date, coach: coach ? userCard(coach.pro_id) : null, note: target?.note ?? '',
    target: target ? { kcal: target.kcal, proteinG: target.protein_g, carbsG: target.carbs_g, fatG: target.fat_g, waterMl: target.water_ml } : null,
    eaten: { kcal: eaten.kcal, proteinG: eaten.p, carbsG: eaten.c, fatG: eaten.f }, waterMl: water, meals, nextMealId,
  });
});

nutrition.put('/meals/:id/done', (req, res) => {
  const id = idParam(req);
  ownMeal(id, req.userId);
  const b = parse(z.object({ done: z.boolean(), date: z.string().optional(), optionId: z.number().int().positive().nullable().optional() }), req.body);
  const date = b.date ?? today();
  if (b.optionId != null && !db.prepare('SELECT 1 FROM meal_options WHERE id = ? AND meal_id = ?').get(b.optionId, id)) throw new HttpError(400, 'Essa opção não pertence a esta refeição.');
  if (b.done) db.prepare('INSERT INTO meal_logs (meal_id, user_id, date, option_id) VALUES (?, ?, ?, ?) ON CONFLICT(meal_id, date) DO UPDATE SET option_id = excluded.option_id').run(id, req.userId, date, b.optionId ?? null);
  else db.prepare('DELETE FROM meal_logs WHERE meal_id = ? AND date = ?').run(id, date);
  res.json({ ok: true });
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

nutrition.post('/meals', (req, res) => {
  const b = parse(mealSchema, req.body);
  const id = Number(db.prepare('INSERT INTO meals (user_id, author_id, time, name, items, kcal, protein_g, carbs_g, fat_g) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(req.userId, req.userId, b.time, b.name, b.items, b.kcal, b.proteinG, b.carbsG, b.fatG).lastInsertRowid);
  res.status(201).json({ id });
});

nutrition.patch('/meals/:id', (req, res) => {
  const id = idParam(req);
  const m = ownMeal(id, req.userId);
  const b = parse(mealSchema.partial(), req.body);
  db.prepare('UPDATE meals SET time = ?, name = ?, items = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ? WHERE id = ?')
    .run(b.time ?? m.time, b.name ?? m.name, b.items ?? m.items, b.kcal ?? m.kcal, b.proteinG ?? m.protein_g, b.carbsG ?? m.carbs_g, b.fatG ?? m.fat_g, id);
  res.json({ ok: true });
});

nutrition.delete('/meals/:id', (req, res) => {
  const id = idParam(req);
  const m = ownMeal(id, req.userId);
  if (m.author_id !== req.userId) throw new HttpError(403, 'Essa refeição foi definida pelo seu nutricionista. Peça o ajuste a ele.');
  db.prepare('DELETE FROM meals WHERE id = ?').run(id);
  res.status(204).end();
});

nutrition.post('/water', (req, res) => {
  const b = parse(z.object({ ml: z.number().int().min(50).max(2000).default(250), date: z.string().optional() }), req.body);
  db.prepare('INSERT INTO water_logs (user_id, date, ml) VALUES (?, ?, ?)').run(req.userId, b.date ?? today(), b.ml);
  res.status(201).json({ ok: true });
});

nutrition.delete('/water/last', (req, res) => {
  const date = String(req.query.date ?? today());
  db.prepare('DELETE FROM water_logs WHERE id = (SELECT id FROM water_logs WHERE user_id = ? AND date = ? ORDER BY id DESC LIMIT 1)').run(req.userId, date);
  res.status(204).end();
});

function ownMeal(id: number, me: number) {
  const m = db.prepare('SELECT * FROM meals WHERE id = ?').get(id) as R | undefined;
  if (!m) throw notFound('Refeição');
  if (m.user_id !== me) throw forbidden();
  return m;
}
