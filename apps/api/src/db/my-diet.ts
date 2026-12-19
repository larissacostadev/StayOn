/**
 * Puts the eating plan of db/diet-plan.ts in one account, with Ana Prado as the nutritionist.
 * Usage: npm run dieta:minha            (asks for the account e-mail)
 *        npm run dieta:minha -- voce@email.com
 * It replaces the meals that account has today. Like the demo commands, it always writes to the
 * main database ("stayon", or DEMO_DB) on the host of DATABASE_URL and prints where it writes.
 */
import { config } from '../lib/config.js';

const u = new URL(config.databaseUrl);
u.pathname = `/${process.env.DEMO_DB || 'stayon'}`;
(config as { databaseUrl: string }).databaseUrl = u.toString();
console.log(`Banco: ${u.hostname} / ${u.pathname.slice(1)}`);

const { db, tx, pool } = await import('./index.js');
const { DIET_PLAN, DIET_NOTE } = await import('./diet-plan.js');
type R = Record<string, unknown>;

async function ask(question: string): Promise<string> {
  const { createInterface } = await import('node:readline');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a.trim()); }));
}
const stop = async (msg: string) => { console.error(msg); await pool.end(); process.exit(1); };

const email = (process.argv.slice(2).find((a) => a.includes('@')) ?? await ask('E-mail da sua conta no StayOn: ')).toLowerCase();
const me = await db.prepare('SELECT u.id, p.display_name FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.email = ?').get(email) as R | undefined;
if (!me) await stop('Não achei uma conta com esse e-mail.');
const ana = await db.prepare(`SELECT u.id FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.role = 'pro' AND p.display_name = 'Ana Prado' ORDER BY u.id LIMIT 1`).get() as R | undefined;
if (!ana) await stop('Não achei a conta da Ana Prado. Rode antes "npm run demo:add".');
const userId = me!.id as number; const anaId = ana!.id as number;
if (userId === anaId) await stop('Use o e-mail da sua conta, não o da Ana.');

const sum = (xs: { kcal: number; proteinG: number; carbsG: number; fatG: number }[]) =>
  xs.reduce((a, i) => ({ kcal: a.kcal + i.kcal, p: a.p + i.proteinG, c: a.c + i.carbsG, f: a.f + i.fatG }), { kcal: 0, p: 0, c: 0, f: 0 });

const removed = (await db.prepare('SELECT COUNT(*) AS n FROM meals WHERE user_id = ?').get(userId) as R).n as number;
const day = { kcal: 0, p: 0, c: 0, f: 0 };
await tx(async () => {
  await db.prepare('DELETE FROM meals WHERE user_id = ?').run(userId); // options and logs go with them
  for (const [i, m] of DIET_PLAN.entries()) {
    const main = m.options[0]!;
    const t = sum(main.extras);
    day.kcal += t.kcal; day.p += t.p; day.c += t.c; day.f += t.f;
    const items = main.extras.map((e) => e.name).join(', ').slice(0, 300);
    const mealId = Number((await db.prepare(`INSERT INTO meals (user_id, author_id, time, name, items, kcal, protein_g, carbs_g, fat_g, position, photo_url, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(userId, anaId, m.time, m.name, items, Math.round(t.kcal), Math.round(t.p), Math.round(t.c), Math.round(t.f), i, m.photo ?? null, m.note ?? '')).lastInsertRowid);
    for (const [k, o] of m.options.entries()) {
      await db.prepare('INSERT INTO meal_options (meal_id, position, title, recipe_id, extras, is_default, photo_url, note) VALUES (?, ?, ?, NULL, ?, ?, ?, ?)')
        .run(mealId, k, o.title, JSON.stringify(o.extras), k === 0 ? 1 : 0, o.photo, o.note ?? '');
    }
  }
  const old = await db.prepare('SELECT water_ml, free_meals FROM nutrition_targets WHERE user_id = ?').get(userId) as R | undefined;
  await db.prepare(`INSERT INTO nutrition_targets (user_id, author_id, kcal, protein_g, carbs_g, fat_g, water_ml, free_meals, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE author_id = VALUES(author_id), kcal = VALUES(kcal), protein_g = VALUES(protein_g), carbs_g = VALUES(carbs_g), fat_g = VALUES(fat_g), note = VALUES(note)`)
    .run(userId, anaId, Math.round(day.kcal), Math.round(day.p), Math.round(day.c), Math.round(day.f), old?.water_ml ?? 2500, old?.free_meals ?? 1, DIET_NOTE);
  await db.prepare(`INSERT IGNORE INTO coaching (pro_id, client_id, kind) VALUES (?, ?, 'nutrition')`).run(anaId, userId);
});
await pool.end();
console.log(`Pronto: ${DIET_PLAN.length} refeições no plano de ${me!.display_name as string}, com a Ana Prado como nutricionista.`);
console.log(`Meta do dia: ≈ ${Math.round(day.kcal)} kcal · ${Math.round(day.p)} g de proteína.${removed ? ` (${removed} refeições antigas foram trocadas.)` : ''}`);
