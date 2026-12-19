/* End-to-end tests of the REST API against a fresh seeded database. Run: npm test */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { addDays, today } from './lib/util.js';

const dir = mkdtempSync(join(tmpdir(), 'stayon-test-'));
process.env.NODE_ENV = 'test';
process.env.TZ = 'America/Sao_Paulo'; // dates in the tests are the app's local time, like on the phone
process.env.STAYON_DATA_DIR = dir;
// Tests use their own MySQL database (wiped and seeded at start). Never point this at the real one.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'mysql://stayon:stayon@127.0.0.1:3306/stayon_test';
if (!/test/i.test(new URL(process.env.DATABASE_URL).pathname)) throw new Error('Os testes apagam o banco: use um banco com "test" no nome (ex.: stayon_test).');
execFileSync(process.execPath, ['--import', 'tsx', 'src/db/seed.ts', '--reset'], { env: process.env, stdio: 'ignore' });

let server: Server;
let base = '';
/** Access tokens of the demo accounts, from a real sign-in. */
const tokens: Record<string, string> = {};

before(async () => {
  const { createApp } = await import('./app.js');
  await new Promise<void>((resolve) => { server = createApp().listen(0, () => resolve()); });
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}/api/v1`;
  for (const who of ['bia', 'camila', 'ana', 'rafael']) {
    const r = await api('/auth/login', { as: null, json: { email: `${who}@email.com`, password: 'stayon123' } });
    assert.equal(r.status, 200, `login ${who}`);
    tokens[who] = r.data.accessToken;
  }
});
after(async () => {
  server.close();
  const { pool } = await import('./db/index.js');
  await pool.end();
});

/** Calls the API as a demo account (Bia by default). `as: null` sends no session. */
async function api(path: string, init: RequestInit & { json?: unknown; as?: string | null; token?: string } = {}) {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  const who = init.as === undefined ? 'bia' : init.as;
  const tk = init.token ?? (who ? tokens[who] : undefined);
  if (tk) headers.authorization = `Bearer ${tk}`;
  let body = init.body;
  if (init.json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(init.json); }
  const res = await fetch(base + path, { ...init, method: init.method ?? (body ? "POST" : "GET"), headers, body });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

// 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('perfil: ver, editar, foto (adicionar/remover) e senha', async () => {
  const me = await api('/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.profile.username, 'biamartins');

  const ed = await api('/me/profile', { method: 'PATCH', json: { displayName: 'Bia M.', bio: 'Nova bio' } });
  assert.equal(ed.data.displayName, 'Bia M.');
  assert.equal(ed.data.initials, 'BM');

  const bad = await api('/me/profile', { method: 'PATCH', json: { username: 'camirocha' } });
  assert.equal(bad.status, 409);

  const fd = new FormData();
  fd.append('photo', new Blob([PNG], { type: 'image/png' }), 'a.png');
  const up = await api('/me/avatar', { method: 'POST', body: fd });
  assert.equal(up.status, 200);
  assert.match(up.data.avatarUrl, /^\/uploads\/[0-9a-f-]{36}\.png\?e=\d+&s=/);
  const img = await fetch(base.replace('/api/v1', '') + up.data.avatarUrl);
  assert.equal(img.status, 200);
  // without the signature (or with a forged one) the file is not served
  assert.equal((await fetch(base.replace('/api/v1', '') + up.data.avatarUrl.split('?')[0])).status, 404);
  assert.equal((await fetch(base.replace('/api/v1', '') + up.data.avatarUrl.replace(/s=.{4}/, 's=AAAA'))).status, 404);
  const del = await api('/me/avatar', { method: 'DELETE' });
  assert.equal(del.data.avatarUrl, null);

  const wrong = await api('/me/password', { method: 'POST', json: { current: 'errada', next: 'Corrida2027', confirm: 'Corrida2027' } });
  assert.equal(wrong.status, 400);
  const ok = await api('/me/password', { method: 'POST', json: { current: 'stayon123', next: 'Corrida2027', confirm: 'Corrida2027' } });
  assert.equal(ok.status, 200);

  const per = await api('/me/personal', { method: 'PATCH', json: { phone: '(51) 90000-0000', address: { cep: '90000-000', city: 'Porto Alegre, RS' } } });
  assert.equal(per.data.phone, '(51) 90000-0000');
  const set = await api('/me/settings', { method: 'PATCH', json: { theme: 'dark', notifications: { news: true } } });
  assert.equal(set.data.theme, 'dark');
  assert.equal(set.data.notifications.news, true);
  assert.equal(set.data.notifications.reminders, true);
});

test('publicações: criar com foto, editar, curtir, comentar, editar e apagar comentário, excluir', async () => {
  const fd = new FormData();
  fd.append('title', 'Treino em casa');
  fd.append('body', 'Primeiro teste');
  fd.append('media', new Blob([PNG], { type: 'image/png' }), 'p.png');
  const created = await api('/posts', { method: 'POST', body: fd });
  assert.equal(created.status, 201);
  assert.equal(created.data.media.length, 1);
  const id = created.data.id;

  const feed = await api('/feed');
  assert.ok(feed.data.some((p: { id: number }) => p.id === id));

  const ed = new FormData();
  ed.append('body', 'Editado');
  ed.append('removeMediaIds', JSON.stringify([created.data.media[0].id]));
  const edited = await api(`/posts/${id}`, { method: 'PATCH', body: ed });
  assert.equal(edited.data.body, 'Editado');
  assert.equal(edited.data.media.length, 0);

  const liked = await api(`/posts/${id}/like`, { method: 'POST' });
  assert.equal(liked.data.liked, true);
  assert.equal(liked.data.likes, 1);
  const unliked = await api(`/posts/${id}/like`, { method: 'DELETE' });
  assert.equal(unliked.data.likes, 0);

  const c = await api(`/posts/${id}/comments`, { method: 'POST', json: { body: 'Bora!' } });
  assert.equal(c.status, 201);
  const ce = await api(`/comments/${c.data.id}`, { method: 'PATCH', json: { body: 'Bora 7h!' } });
  assert.equal(ce.data.edited, true);
  assert.equal((await api(`/comments/${c.data.id}`, { method: 'DELETE' })).status, 204);

  // someone else's post cannot be edited
  const others = feed.data.find((p: { mine: boolean }) => !p.mine);
  assert.equal((await api(`/posts/${others.id}`, { method: 'DELETE' })).status, 403);

  assert.equal((await api(`/posts/${id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await api(`/posts/${id}`)).status, 404);
});

test('exercícios e treinos: CRUD, séries e conclusão', async () => {
  const lib = await api('/exercises?q=remada');
  assert.ok(lib.data.length >= 2);
  const ex = await api('/exercises', { method: 'POST', json: { name: 'Agachamento búlgaro com pausa', muscleGroup: 'Quadríceps', category: 'Musculação', equipment: 'Halteres e banco' } });
  assert.equal(ex.status, 201);
  const exEd = await api(`/exercises/${ex.data.id}`, { method: 'PATCH', json: { difficulty: 'Intermediário' } });
  assert.equal(exEd.data.difficulty, 'Intermediário');
  assert.equal((await api(`/exercises/${lib.data[0].id}`, { method: 'DELETE' })).status, 403);

  const w = await api('/workouts', { method: 'POST', json: { name: 'Treino E · Pernas em casa', letter: 'E', items: [{ exerciseId: ex.data.id, sets: 3, reps: '10', restSeconds: 90 }] } });
  assert.equal(w.status, 201);
  assert.equal(w.data.items.length, 1);
  const tooLong = await api(`/workouts/${w.data.id}/items`, { method: 'POST', json: { exerciseId: lib.data[0].id, restSeconds: 600 } });
  assert.equal(tooLong.status, 400);
  const added = await api(`/workouts/${w.data.id}/items`, { method: 'POST', json: { exerciseId: lib.data[0].id, sets: 4, reps: '12', restSeconds: 60 } });
  assert.equal(added.data.items.length, 2);
  const itemId = added.data.items[1].id;
  const upd = await api(`/workout-items/${itemId}`, { method: 'PATCH', json: { restSeconds: 120 } });
  assert.equal(upd.data.items[1].restSeconds, 120);

  await api('/sets', { method: 'PUT', json: { workoutItemId: itemId, setNumber: 1, reps: 12, loadKg: 20 } });
  await api('/sets', { method: 'PUT', json: { workoutItemId: itemId, setNumber: 2, reps: 12, loadKg: 22.5 } });
  const session = await api(`/workouts/${w.data.id}/session`);
  assert.equal(session.data.length, 2);
  const strength = await api('/strength');
  const row = strength.data.find((x: { exerciseId: number }) => x.exerciseId === lib.data[0].id);
  assert.ok(row, 'exercício com carga aparece em Força');
  assert.equal(row.lastKg, 22.5);
  assert.equal(row.points.length, 1);
  assert.ok(!strength.data.some((x: { exerciseId: number }) => x.exerciseId === ex.data.id), 'sem carga não aparece');
  // A past session at 20 kg: today's 22.5 kg is a new record, and /last says what the record was.
  const { db } = await import('./db/index.js');
  const me = { data: await db.prepare("SELECT u.id FROM users u JOIN profiles p ON p.user_id = u.id WHERE p.username = 'biamartins'").get() as { id: number } };
  await db.prepare('INSERT INTO set_logs (user_id, exercise_id, session_date, set_number, reps, load_kg, done) VALUES (?, ?, ?, 1, 10, 20, 1)').run(me.data.id, lib.data[0].id, addDays(today(), -10));
  const rec = (await api('/strength')).data.find((x: { exerciseId: number }) => x.exerciseId === lib.data[0].id);
  assert.equal(rec.prevBestKg, 20);
  assert.equal(rec.newRecord, true);
  assert.equal(rec.firstKg, 20);
  assert.equal((await api(`/exercises/${lib.data[0].id}/last`)).data.bestKg, 20);
  const { TOOLS } = await import('./services/ai/tools.js');
  const tool = await TOOLS.find((x) => x.name === 'forca_musculacao')!.run(me.data.id, { exercicio: lib.data[0].name }) as { bateu_recorde_na_ultima: boolean; variacao_kg: number }[];
  assert.equal(tool[0].bateu_recorde_na_ultima, true);
  assert.equal(tool[0].variacao_kg, 2.5);

  const act = await api('/activities', { method: 'POST', json: { type: 'gym', title: 'Treino E', durationS: 1800, workoutId: w.data.id } });
  assert.equal(act.status, 201);
  assert.equal(act.data.setsCount, 2);
  assert.equal(act.data.volumeKg, 510);

  const del = await api(`/workout-items/${itemId}`, { method: 'DELETE' });
  assert.equal(del.data.items.length, 1);
  assert.equal((await api(`/workouts/${w.data.id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await api(`/exercises/${ex.data.id}`, { method: 'DELETE' })).status, 204);
});

test('corrida: registrar, recorde pessoal e histórico', async () => {
  const run = await api('/activities', { method: 'POST', json: { type: 'run', title: 'Corrida de quinta', durationS: 1500, distanceM: 5120, calories: 362, elevationGainM: 38, elevationMaxM: 64 } });
  assert.equal(run.status, 201);
  assert.equal(run.data.isPr, true);
  assert.equal(run.data.paceSPerKm, 293);
  const hist = await api('/activities?type=run');
  assert.equal(hist.data[0].id, run.data.id);
  const prog = await api('/progress?period=month');
  assert.ok(prog.data.total > 0);
  assert.equal(prog.data.lastPr.activityId, run.data.id);
});

test('alimentação, água e medidas', async () => {
  const day = await api('/nutrition/day');
  assert.equal(day.data.meals.length, 5);
  const almoco = day.data.meals.find((m: { name: string }) => m.name === 'Almoço');
  await api(`/meals/${almoco.id}/done`, { method: 'PUT', json: { done: true } });
  await api('/water', { method: 'POST', json: { ml: 250 } });
  const after1 = await api('/nutrition/day');
  assert.equal(after1.data.meals.find((m: { id: number }) => m.id === almoco.id).done, true);
  assert.equal(after1.data.waterMl, day.data.waterMl + 250);
  assert.equal((await api(`/meals/${almoco.id}`, { method: 'DELETE' })).status, 403); // nutritionist's meal

  const m = await api('/measurements', { method: 'POST', json: { weightKg: 68.1, bodyFatPct: 23.9, waistCm: 73.5 } });
  assert.equal(m.status, 201);
  const me2 = await api(`/measurements/${m.data.id}`, { method: 'PATCH', json: { waistCm: 73 } });
  assert.equal(me2.data.waistCm, 73);
  assert.equal((await api(`/measurements/${m.data.id}`, { method: 'DELETE' })).status, 204);
});

test('social, mensagens e assistente em modo demonstração', async () => {
  const card = (await api('/users?q=camila')).data[0];
  const prof = await api(`/users/${card.id}`);
  assert.equal(prof.data.isFollowing, true);
  const un = await api(`/users/${card.id}/follow`, { method: 'DELETE' });
  assert.equal(un.data.isFollowing, false);
  await api(`/users/${card.id}/follow`, { method: 'POST' });
  const summary = await api(`/users/${card.id}/summary`);
  assert.ok(summary.data.trophies.length > 0);

  const convs = await api('/conversations');
  const ana = convs.data.find((c: { title: string }) => c.title === 'Ana Prado');
  assert.ok(ana.unread > 0);
  const sent = await api(`/conversations/${ana.id}/messages`, { method: 'POST', json: { body: 'Valeu, Ana!' } });
  assert.equal(sent.status, 201);
  const thread = await api(`/conversations/${ana.id}`);
  assert.equal(thread.data.messages.at(-1).body, 'Valeu, Ana!');

  const r1 = await api('/ai/messages', { method: 'POST', json: { content: 'Como foi a minha evolução esse mês?' } });
  assert.equal(r1.data.assistant.provider, 'demo');
  assert.match(r1.data.assistant.content, /Neste mês você treinou/);
  const r2 = await api('/ai/messages', { method: 'POST', json: { content: 'Senti dor no joelho, tiro o agachamento?' } });
  assert.match(r2.data.assistant.content, /é com/);
  const conv = await api('/ai/conversation');
  assert.equal(conv.data.messages.length, 4);
});

test('busca de pessoas: nome ou @usuário, sem a própria pessoa', async () => {
  const people = await api('/users?q=Camila');
  assert.ok(people.data.some((u: { name: string }) => u.name === 'Camila Rocha'));
  assert.ok((await api('/users?q=camirocha')).data.length > 0);
  assert.equal((await api('/users?q=%25')).data.length, 0); // % digitado é literal
  assert.ok(!(await api('/users?q=Bia')).data.some((u: { username: string }) => u.username === 'biamartins'));
});

test('percurso de GPS, privacidade, filtros do feed e exportação', async () => {
  const route = Array.from({ length: 40 }, (_, i) => [-30.04 + i * 0.0004, -51.21 + Math.sin(i / 5) * 0.001]);
  const run = await api('/activities', { method: 'POST', json: { type: 'run', title: 'Corrida com GPS', durationS: 1500, distanceM: 5000, route } });
  assert.equal(run.status, 201);
  // hide_route_ends is on by default: the first and last 200 m are cut
  assert.ok(run.data.route.length > 0 && run.data.route.length < route.length);
  await api('/me/settings', { method: 'PATCH', json: { hideRouteEnds: false } });
  const full = await api(`/activities/${run.data.id}`);
  assert.equal(full.data.route.length, route.length);

  const priv = await api('/activities', { method: 'POST', json: { type: 'walk', title: 'Caminhada privada', durationS: 600, distanceM: 1000, visibility: 'private' } });
  await api('/posts', { method: 'POST', headers: {}, body: (() => { const f = new FormData(); f.append('title', 'Privada'); f.append('activityId', String(priv.data.id)); return f; })() });
  const camila = (await api('/users?q=cami')).data[0];
  assert.ok(camila);
  const asCamila = await api('/feed', { as: 'camila' });
  assert.ok(!asCamila.data.some((p: { title: string }) => p.title === 'Privada'));

  for (const f of ['gym', 'challenges', 'run']) assert.equal((await api(`/feed?filter=${f}`)).status, 200);
  const exp = await api('/me/export');
  assert.equal(exp.status, 200);
  assert.ok(Array.isArray(exp.data.activities) && exp.data.profile.username);
});

test('lado profissional: perfil pro e painel', async () => {
  assert.equal((await api('/pro/dashboard')).status, 403); // the client can't open it
  const pp = await api('/me/pro-profile', { method: 'PATCH', as: 'ana', json: { areas: ['personal'], registry: { number: '012345-G', uf: 'RS' }, services: [{ title: 'Consultoria', priceCents: 18000, active: true }] } });
  assert.equal(pp.status, 200);
  assert.equal(pp.data.registry.uf, 'RS');
  const dash = await api('/pro/dashboard', { as: 'ana' });
  assert.equal(dash.status, 200);
  assert.ok(dash.data.clients >= 1 && dash.data.invite);
  assert.ok(Array.isArray(dash.data.alerts) && Array.isArray(dash.data.clientList));
});

test('dieta: receitas, opções da refeição e conclusão com a opção escolhida', async () => {
  const list = await api('/recipes');
  assert.equal(list.status, 200);
  assert.ok(list.data.length >= 5);
  const crepioca = list.data.find((r: any) => r.name === 'Crepioca de queijo');
  assert.ok(crepioca && crepioca.kcal > 250 && crepioca.ingredients.length >= 3 && crepioca.steps.length >= 3);
  const search = await api('/recipes?q=banana');
  assert.ok(search.data.every((r: any) => r.name.toLowerCase().includes('banana') || r.ingredients.some((i: any) => i.name.toLowerCase().includes('banana'))));

  const day = await api('/nutrition/day');
  const lunch = day.data.meals.find((m: any) => m.name === 'Lanche');
  const opts = await api(`/meals/${lunch.id}/options`);
  assert.equal(opts.status, 200);
  assert.ok(opts.data.options.length >= 2);
  const shake = opts.data.options.find((o: any) => o.recipeId);
  const put = await api(`/meals/${lunch.id}/done`, { method: 'PUT', json: { done: true, optionId: shake.id } });
  assert.equal(put.status, 200);
  const after = await api('/nutrition/day');
  const l2 = after.data.meals.find((m: any) => m.id === lunch.id);
  assert.equal(l2.done, true);
  assert.equal(l2.chosenTitle, shake.title);
  assert.equal(l2.kcal, shake.kcal);

  const other = await api('/nutrition/day');
  const dinner = other.data.meals.find((m: any) => m.name === 'Jantar');
  const bad = await api(`/meals/${dinner.id}/done`, { method: 'PUT', json: { done: true, optionId: shake.id } });
  assert.equal(bad.status, 400);
});

test('treino: carga e repetições série por série', async () => {
  const lib = await api('/exercises?q=supino');
  const w = await api('/workouts', { method: 'POST', json: { name: 'Peito pirâmide', items: [{ exerciseId: lib.data[0].id, restSeconds: 90,
    setPlan: [{ reps: '12', loadKg: 20 }, { reps: '10', loadKg: 22.5 }, { reps: '8', loadKg: 25 }, { reps: '6', loadKg: 27.5 }] }] } });
  assert.equal(w.status, 201);
  const it = w.data.items[0];
  assert.equal(it.sets, 4);
  assert.equal(it.reps, '12-10-8-6');
  assert.equal(it.targetLoadKg, 20);
  assert.deepEqual(it.setPlan.map((x: { loadKg: number }) => x.loadKg), [20, 22.5, 25, 27.5]);
  // A fifth row, then back to the simple form
  const five = await api(`/workout-items/${it.id}`, { method: 'PATCH', json: { setPlan: [...it.setPlan, { reps: '6', loadKg: 27.5 }] } });
  assert.equal(five.data.items[0].sets, 5);
  const plain = await api(`/workout-items/${it.id}`, { method: 'PATCH', json: { setPlan: null, sets: 3, reps: '10' } });
  assert.equal(plain.data.items[0].setPlan, null);
  assert.equal(plain.data.items[0].sets, 3);
  assert.equal((await api(`/workout-items/${it.id}`, { method: 'PATCH', json: { setPlan: Array(13).fill({ reps: '5', loadKg: null }) } })).status, 400);
});

test('treino: fotos da biblioteca e dias da semana para a sequência', async () => {
  const ex = await api('/exercises');
  const squat = ex.data.find((e: any) => e.name === 'Agachamento livre');
  assert.equal(squat.mediaFrames.length, 2);
  const me = await api('/me');
  assert.equal(me.data.week.daily.length, 7);
  assert.equal(me.data.week.daily.filter((d: any) => d.isToday).length, 1);
  assert.ok(me.data.week.daily.every((d: any) => Array.isArray(d.types) && d.types.length === d.count));
});

test('receitas: do seu plano, sugestão do nutricionista e favoritas', async () => {
  const list = await api('/recipes');
  assert.ok(list.data.some((r: any) => r.inPlan && r.planMeal?.id));
  assert.ok(list.data.findIndex((r: any) => !r.inPlan) === -1 || list.data.slice(list.data.findIndex((r: any) => !r.inPlan)).every((r: any) => !r.inPlan));
  const sug = await api('/recipes/suggestion');
  assert.equal(sug.status, 200);
  assert.ok(sug.data === null || (sug.data.recipe.id && sug.data.coach.name));
  const id = list.data[0].id;
  assert.equal((await api(`/recipes/${id}/favorite`, { method: 'PUT', json: { on: true } })).status, 200);
  const favs = await api('/recipes?favorites=1');
  assert.deepEqual(favs.data.map((r: any) => r.id), [id]);
  await api(`/recipes/${id}/favorite`, { method: 'PUT', json: { on: false } });
  assert.equal((await api('/recipes?favorites=1')).data.length, 0);
});

test('treino: recordes do treino concluído e evolução do exercício', async () => {
  const acts = await api('/activities?type=gym');
  const withSets = acts.data.find((a: any) => a.setsCount > 0);
  const one = await api(`/activities/${withSets.id}`);
  assert.ok(Array.isArray(one.data.records));
  for (const r of one.data.records) assert.ok(r.exercise && r.loadKg > 0);
  const ex = await api('/exercises');
  const squat = ex.data.find((e: any) => e.name === 'Agachamento livre');
  const stats = await api(`/exercises/${squat.id}/stats`);
  assert.equal(stats.status, 200);
  assert.ok(Array.isArray(stats.data.weeks) && Array.isArray(stats.data.months));
});

// ============================================================== autenticação e segurança

test('sem sessão nada abre, e o cabeçalho x-user-id não vale mais', async () => {
  assert.equal((await api('/me', { as: null })).status, 401);
  assert.equal((await api('/me', { as: null, headers: { 'x-user-id': '6' } })).status, 401);
  assert.equal((await api('/me', { as: null, token: 'sa_inventado_inventado_inventado_123' })).status, 401);
});

test('cadastro, verificação de e-mail e regras de senha', async () => {
  const { testOutbox } = await import('./lib/mailer.js');
  const weak = await api('/auth/register', { as: null, json: { email: 'nova@teste.com', password: '12345678', displayName: 'Nova', acceptTerms: true, acceptHealth: true } });
  assert.equal(weak.status, 400);
  const noTerms = await api('/auth/register', { as: null, json: { email: 'nova@teste.com', password: 'Treino2027', displayName: 'Nova' } });
  assert.equal(noTerms.status, 400);
  const ok = await api('/auth/register', { as: null, json: { email: 'Nova@Teste.com', password: 'Treino2027', displayName: 'Nova Atleta', acceptTerms: true, acceptHealth: true } });
  assert.equal(ok.status, 201);
  assert.match(ok.data.accessToken, /^sa_/);
  assert.match(ok.data.refreshToken, /^sr_/);
  const me = await api('/me', { token: ok.data.accessToken });
  assert.equal(me.data.profile.email, 'nova@teste.com');
  assert.equal(me.data.profile.emailVerified, false);
  assert.equal(me.data.profile.onboardingDone, false);
  assert.equal((await api('/auth/register', { as: null, json: { email: 'nova@teste.com', password: 'Treino2027', displayName: 'Outra', acceptTerms: true, acceptHealth: true } })).status, 409);

  const mail = testOutbox.filter((m) => m.to === 'nova@teste.com').at(-1)!;
  const code = /([A-Z0-9]{4}-[A-Z0-9]{4})/.exec(mail.text)![1];
  assert.equal((await api('/auth/email/verify', { token: ok.data.accessToken, json: { code: 'AAAA-AAAA' } })).status, 400);
  assert.equal((await api('/auth/email/verify', { token: ok.data.accessToken, json: { code: code.toLowerCase() } })).status, 200);
  assert.equal((await api('/me', { token: ok.data.accessToken })).data.profile.emailVerified, true);
  // the database keeps only a hash of the password
  const { db } = await import('./db/index.js');
  const row = await db.prepare('SELECT password_hash FROM users WHERE email = ?').get('nova@teste.com') as { password_hash: string };
  assert.match(row.password_hash, /^scrypt2\$/);
  assert.ok(!row.password_hash.includes('Treino2027'));
});

test('login: mesma resposta para e-mail inexistente e bloqueio após tentativas', async () => {
  const wrong = await api('/auth/login', { as: null, json: { email: 'bia@email.com', password: 'errada' } });
  const nobody = await api('/auth/login', { as: null, json: { email: 'ninguem@email.com', password: 'errada' } });
  assert.equal(wrong.status, 401);
  assert.equal(nobody.status, 401);
  assert.equal(wrong.data.error, nobody.data.error);
  for (let i = 0; i < 4; i++) await api('/auth/login', { as: null, json: { email: 'ninguem@email.com', password: 'errada' } });
  assert.equal((await api('/auth/login', { as: null, json: { email: 'ninguem@email.com', password: 'errada' } })).status, 429);
});

test('sessão: renovação com rotação, reuso derruba a sessão, aparelhos e sair', async () => {
  const a = await api('/auth/login', { as: null, json: { email: 'theo@email.com', password: 'stayon123' }, headers: { 'x-device-name': 'iPhone do Theo' } });
  const b = await api('/auth/login', { as: null, json: { email: 'theo@email.com', password: 'stayon123' }, headers: { 'x-device-name': 'iPad' } });
  const r1 = await api('/auth/refresh', { as: null, json: { refreshToken: a.data.refreshToken } });
  assert.equal(r1.status, 200);
  assert.notEqual(r1.data.refreshToken, a.data.refreshToken);
  assert.equal((await api('/me', { token: a.data.accessToken })).status, 401); // old access token replaced
  assert.equal((await api('/me', { token: r1.data.accessToken })).status, 200);
  // the old refresh token shows up again: treated as stolen, the whole session ends
  assert.equal((await api('/auth/refresh', { as: null, json: { refreshToken: a.data.refreshToken } })).status, 401);
  assert.equal((await api('/me', { token: r1.data.accessToken })).status, 401);

  const list = await api('/auth/sessions', { token: b.data.accessToken });
  assert.equal(list.data.length, 1);
  assert.equal(list.data[0].current, true);
  assert.equal(list.data[0].device, 'iPad');
  const c = await api('/auth/login', { as: null, json: { email: 'theo@email.com', password: 'stayon123' } });
  assert.equal((await api('/auth/sessions/revoke-others', { method: 'POST', token: b.data.accessToken })).data.closed, 1);
  assert.equal((await api('/me', { token: c.data.accessToken })).status, 401);
  assert.equal((await api('/auth/logout', { method: 'POST', token: b.data.accessToken })).status, 204);
  assert.equal((await api('/me', { token: b.data.accessToken })).status, 401);
});

test('esqueci a senha: código de uso único, tentativas limitadas e sessões encerradas', async () => {
  const { testOutbox } = await import('./lib/mailer.js');
  const lastCode = (to: string) => /([A-Z0-9]{4}-[A-Z0-9]{4})/.exec(testOutbox.filter((m) => m.to === to).at(-1)!.text)![1];
  const unknown = await api('/auth/password/forgot', { as: null, json: { email: 'ninguem@email.com' } });
  const known = await api('/auth/password/forgot', { as: null, json: { email: 'julia@email.com' } });
  assert.deepEqual(unknown.data, known.data); // same answer: doesn't reveal accounts
  const first = lastCode('julia@email.com');
  const session = await api('/auth/login', { as: null, json: { email: 'julia@email.com', password: 'stayon123' } });

  // 5 wrong tries burn the code, even the right one stops working
  for (let i = 0; i < 5; i++) assert.equal((await api('/auth/password/reset', { as: null, json: { email: 'julia@email.com', code: 'ZZZZ-ZZZZ', password: 'Caminhada2027' } })).status, 400);
  assert.equal((await api('/auth/password/reset', { as: null, json: { email: 'julia@email.com', code: first, password: 'Caminhada2027' } })).status, 400);

  await api('/auth/password/forgot', { as: null, json: { email: 'julia@email.com' } });
  const code = lastCode('julia@email.com');
  assert.equal((await api('/auth/password/reset', { as: null, json: { email: 'julia@email.com', code, password: '123' } })).status, 400);
  // a weak password is refused before the code is checked, so the code still works
  const code2 = code;
  assert.equal((await api('/auth/password/reset', { as: null, json: { email: 'julia@email.com', code: code2, password: 'Caminhada2027' } })).status, 200);
  assert.equal((await api('/auth/password/reset', { as: null, json: { email: 'julia@email.com', code: code2, password: 'Outra2027x' } })).status, 400); // single use
  assert.equal((await api('/me', { token: session.data.accessToken })).status, 401); // old sessions closed
  assert.equal((await api('/auth/login', { as: null, json: { email: 'julia@email.com', password: 'stayon123' } })).status, 401);
  assert.equal((await api('/auth/login', { as: null, json: { email: 'julia@email.com', password: 'Caminhada2027' } })).status, 200);
});

test('uploads: conteúdo verificado e localização removida das fotos', async () => {
  const fake = new FormData();
  fake.append('photo', new Blob(['<html><script>alert(1)</script></html>'], { type: 'image/jpeg' }), 'foto.jpg');
  assert.equal((await api('/me/avatar', { method: 'POST', body: fake })).status, 415);
  const svg = new FormData();
  svg.append('photo', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/png' }), 'x.png');
  assert.equal((await api('/me/avatar', { method: 'POST', body: svg })).status, 415);

  // minimal JPEG with an EXIF (APP1) segment that carries "GPS"
  const exif = Buffer.concat([Buffer.from([0xff, 0xe1, 0x00, 0x0e]), Buffer.from('Exif\0\0GPS-LAT')]);
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8]), exif, Buffer.from([0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9])]);
  const fd = new FormData();
  fd.append('photo', new Blob([jpeg], { type: 'application/octet-stream' }), 'qualquer.exe');
  const up = await api('/me/avatar', { method: 'POST', body: fd });
  assert.equal(up.status, 200);
  assert.match(up.data.avatarUrl, /\.jpg\?/);
  const file = Buffer.from(await (await fetch(base.replace('/api/v1', '') + up.data.avatarUrl)).arrayBuffer());
  assert.ok(!file.includes('GPS-LAT'));
  assert.equal(file[0], 0xff);
  await api('/me/avatar', { method: 'DELETE' });
});

test('isolamento: ninguém acessa dados de outra pessoa', async () => {
  const camila = (await api('/users?q=cami')).data[0];
  const bia = (await api('/me')).data.profile;
  // a client is not a professional
  assert.equal((await api(`/pro/clients/${camila.id}/progress`, { as: 'camila' })).status, 403);
  // Rafael is Bia's nutritionist, not Camila's
  assert.equal((await api(`/pro/clients/${bia.id}/progress`, { as: 'rafael' })).status, 200);
  assert.equal((await api(`/pro/clients/${camila.id}/progress`, { as: 'rafael' })).status, 404);
  assert.equal((await api(`/pro/clients/${camila.id}/files`, { as: 'rafael' })).status, 404);
  // someone else's post can't be edited or deleted
  const mine = await api('/posts', { method: 'POST', body: (() => { const f = new FormData(); f.append('title', 'Só minha'); return f; })() });
  assert.equal(mine.status, 201);
  assert.ok([403, 404].includes((await api(`/posts/${mine.data.id}`, { method: 'DELETE', as: 'camila' })).status));
  assert.equal((await api(`/posts/${mine.data.id}`, { method: 'DELETE' })).status, 204);
});

// ============================================================== LGPD

async function newAccount(email: string) {
  const r = await api('/auth/register', { as: null, json: { email, password: 'Treino2027', displayName: 'Pessoa Teste', acceptTerms: true, acceptHealth: true } });
  assert.equal(r.status, 201);
  return r.data.accessToken as string;
}

test('cadastro exige consentimento específico para dados de saúde e registra o histórico', async () => {
  const no = await api('/auth/register', { as: null, json: { email: 'semsaude@teste.com', password: 'Treino2027', displayName: 'Sem Saúde', acceptTerms: true } });
  assert.equal(no.status, 400);
  const token = await newAccount('consent@teste.com');
  const c = await api('/me/consents', { token });
  assert.equal(c.data.current.terms.granted, true);
  assert.equal(c.data.current.health.granted, true);
  assert.equal(c.data.current.ai.granted, false); // IA começa desligada
  assert.equal((await api('/me/consents/terms', { token, method: 'PUT', json: { granted: false } })).status, 400);
  assert.equal((await api('/me/consents/ai', { token, method: 'PUT', json: { granted: true } })).data.current.ai.granted, true);
});

test('sem consentimento de saúde não grava medidas, água nem anexos do profissional', async () => {
  const token = await newAccount('revoga@teste.com');
  assert.equal((await api('/measurements', { token, json: { weightKg: 70 } })).status, 201);
  const off = await api('/me/consents/health', { token, method: 'PUT', json: { granted: false } });
  assert.equal(off.data.current.health.granted, false);
  assert.equal((await api('/measurements', { token, json: { weightKg: 71 } })).status, 403);
  assert.equal((await api('/water', { token, json: { ml: 250 } })).status, 403);
  const hist = await api('/me/consents', { token });
  assert.deepEqual(hist.data.history.filter((h: { purpose: string }) => h.purpose === 'health').map((h: { granted: number }) => h.granted), [0, 1]);
  // apagar só os dados de saúde
  const del = await api('/me/health-data', { token, method: 'DELETE' });
  assert.equal(del.data.deleted.measurements, 1);
  assert.equal((await api('/me/consents/health', { token, method: 'PUT', json: { granted: true } })).status, 200);
  assert.equal((await api('/measurements', { token, json: { weightKg: 71 } })).status, 201);

  // profissional não grava medida de cliente que revogou
  const { db } = await import('./db/index.js');
  const camila = (await db.prepare(`SELECT id FROM users WHERE email = 'camila@email.com'`).get() as { id: number }).id;
  await api('/me/consents/health', { as: 'camila', method: 'PUT', json: { granted: false } });
  assert.equal((await api(`/pro/clients/${camila}/measurements`, { as: 'ana', json: { weightKg: 60 } })).status, 403);
  await api('/me/consents/health', { as: 'camila', method: 'PUT', json: { granted: true } });
  assert.equal((await api(`/pro/clients/${camila}/measurements`, { as: 'ana', json: { weightKg: 60 } })).status, 201);
});

test('exportação traz os dados da conta sem segredos', async () => {
  const ex = await api('/me/export');
  assert.equal(ex.status, 200);
  for (const k of ['account', 'profile', 'consents', 'measurements', 'mealLogs', 'water', 'posts', 'devices', 'aiChats', 'messagesSent']) assert.ok(k in ex.data, k);
  const text = JSON.stringify(ex.data);
  assert.ok(!/password_hash|access_hash|refresh_hash|scrypt/.test(text));
});

test('excluir conta pede a senha e apaga dados e arquivos', async () => {
  const { storedFileNames } = await import('./lib/files.js');
  const { db } = await import('./db/index.js');
  const token = await newAccount('apagar@teste.com');
  const fd = new FormData();
  fd.append('photo', new Blob([PNG], { type: 'image/png' }), 'a.png');
  const av = await api('/me/avatar', { token, method: 'POST', body: fd });
  assert.equal(av.status, 200);
  const file = String(av.data.avatarUrl).split('?')[0].replace('/uploads/', '');
  assert.ok((await storedFileNames()).includes(file));
  await api('/measurements', { token, json: { weightKg: 70 } });
  const id = (await db.prepare(`SELECT id FROM users WHERE email = 'apagar@teste.com'`).get() as { id: number }).id;

  assert.equal((await api('/me', { token, method: 'DELETE', json: { password: 'errada123' } })).status, 400);
  assert.equal((await api('/me', { token, method: 'DELETE', json: { password: 'Treino2027' } })).status, 200);
  assert.ok(!(await storedFileNames()).includes(file));
  assert.equal((await api('/me', { token })).status, 401);
  for (const t of ['users', 'profiles', 'sessions', 'consents']) {
    const col = t === 'users' ? 'id' : 'user_id';
    assert.equal((await db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${col} = ?`).get(id) as { n: number }).n, 0, t);
  }
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM measurements WHERE user_id = ?').get(id) as { n: number }).n, 0);
  const log = await db.prepare(`SELECT user_id, meta FROM audit_log WHERE event = 'account_deleted' ORDER BY id DESC LIMIT 1`).get() as { user_id: null; meta: string };
  assert.equal(log.user_id, null);
  assert.ok(!log.meta.includes('apagar'));
  assert.equal((await api('/auth/login', { as: null, json: { email: 'apagar@teste.com', password: 'Treino2027' } })).status, 401);
});

// ============================================================== assistente com IA (servidor de IA falso, formato OpenAI)

test('IA: pede consentimento, usa ferramentas só com os dados da pessoa, respeita limites e cota', async () => {
  const { createServer } = await import('node:http');
  const { config } = await import('./lib/config.js');
  const calls: any[] = [];
  let mode: 'ok' | 'quota' = 'ok';
  const fake = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const b = JSON.parse(body);
      calls.push({ auth: req.headers.authorization, body: b });
      if (mode === 'quota') { res.writeHead(429).end('{}'); return; }
      const last = b.messages.at(-1);
      const reply = last.role === 'tool'
        ? { role: 'assistant', content: `Você fez ${JSON.parse(last.content).total} treinos nos últimos 30 dias.` }
        : { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'treinos_realizados', arguments: JSON.stringify({ dias: 30, user_id: 999 }) } }] };
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ choices: [{ message: reply }], usage: { prompt_tokens: 100, completion_tokens: 20 } }));
    });
  });
  await new Promise<void>((r) => fake.listen(0, () => r()));
  const port = (fake.address() as { port: number }).port;
  const saved = { ...config };
  Object.assign(config, { AI_PROVIDER: 'openai-compatible', AI_BASE_URL: `http://127.0.0.1:${port}/v1`, AI_API_KEY: 'chave-de-teste', AI_MODEL: 'modelo-falso', AI_DAILY_LIMIT: 3 });
  try {
    // Camila never allowed the AI: blocked, and the question isn't saved
    const conv0 = await api('/ai/conversation', { as: 'camila' });
    assert.equal(conv0.data.needsConsent, true);
    const blocked = await api('/ai/messages', { as: 'camila', json: { content: 'Como estou?' } });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.data.code, 'ai_consent');
    assert.equal(calls.length, 0);

    await api('/me/consents/ai', { as: 'camila', method: 'PUT', json: { granted: true } });
    const r = await api('/ai/messages', { as: 'camila', json: { content: 'Quantos treinos eu fiz?' } });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    const { db } = await import('./db/index.js');
    const camila = (await db.prepare(`SELECT id FROM users WHERE email = 'camila@email.com'`).get() as { id: number }).id;
    const real = (await db.prepare(`SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND started_at >= ?`).get(camila, addDays(today(), -29)) as { n: number }).n;
    assert.equal(r.data.assistant.content, `Você fez ${real} treinos nos últimos 30 dias.`);
    assert.equal(r.data.assistant.provider, 'openai-compatible');
    assert.equal(r.data.assistant.cards.at(-1).route, '/progresso');
    // the key goes only to the AI server; tools offered; the model's user_id argument is ignored (data is Camila's)
    assert.equal(calls[0].auth, 'Bearer chave-de-teste');
    assert.ok(calls[0].body.tools.some((t: any) => t.function.name === 'medidas_corporais'));
    assert.equal(calls.length, 2);

    // without health consent the health tools are not offered
    await api('/me/consents/health', { as: 'camila', method: 'PUT', json: { granted: false } });
    await api('/ai/messages', { as: 'camila', json: { content: 'E agora?' } });
    assert.ok(!calls.at(-2).body.tools.some((t: any) => ['medidas_corporais', 'alimentacao_do_dia'].includes(t.function.name)));
    await api('/me/consents/health', { as: 'camila', method: 'PUT', json: { granted: true } });

    // provider out of free quota: friendly 429, no other provider is tried
    mode = 'quota';
    const before = calls.length;
    const q = await api('/ai/messages', { as: 'camila', json: { content: 'Mais uma?' } });
    assert.equal(q.status, 429);
    assert.equal(q.data.code, 'ai_quota');
    assert.equal(calls.length, before + 1);

    // our daily limit (3): the 4th question is refused before calling the provider
    mode = 'ok';
    const lim = await api('/ai/messages', { as: 'camila', json: { content: 'Quarta pergunta' } });
    assert.equal(lim.status, 429);
    assert.equal(lim.data.code, 'ai_limit');
    assert.equal(calls.length, before + 1);
    const conv = await api('/ai/conversation', { as: 'camila' });
    assert.equal(conv.data.usage.used, 3);
    assert.equal(conv.data.usage.limit, 3);
  } finally {
    Object.assign(config, saved);
    fake.close();
  }
});

// ============================================================== voz (ditado e conversa)

test('voz: transcreve com consentimento, não guarda o áudio e ignora frases fantasmas', async () => {
  const { createServer } = await import('node:http');
  const { config } = await import('./lib/config.js');
  const seen: { url?: string; auth?: string; type?: string; body: string }[] = [];
  let answer = 'Qual é o meu treino de hoje?';
  const fake = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      seen.push({ url: req.url, auth: req.headers.authorization, type: req.headers['content-type'], body: Buffer.concat(chunks).toString('latin1') });
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ text: answer }));
    });
  });
  await new Promise<void>((r) => fake.listen(0, () => r()));
  const port = (fake.address() as { port: number }).port;
  const clip = () => {
    const f = new FormData();
    f.append('audio', new Blob([Buffer.concat([Buffer.from([0, 0, 0, 0x1c]), Buffer.from('ftypM4A '), Buffer.alloc(64)])], { type: 'audio/mp4' }), 'fala.m4a');
    return f;
  };
  const saved = { ...config };
  try {
    // demo mode: no voice
    const off = await api('/ai/transcribe', { as: 'bia', method: 'POST', body: clip() });
    assert.equal(off.status, 501);
    assert.equal(off.data.code, 'voice_off');

    Object.assign(config, { AI_PROVIDER: 'openai-compatible', AI_BASE_URL: `http://127.0.0.1:${port}/v1`, AI_API_KEY: 'chave-de-teste', AI_MODEL: 'modelo-falso', AI_STT_MODEL: 'whisper-falso' });
    await api('/me/consents/ai', { as: 'bia', method: 'PUT', json: { granted: false } });
    assert.equal((await api('/ai/conversation', { as: 'bia' })).data.voice, true);
    const noConsent = await api('/ai/transcribe', { as: 'bia', method: 'POST', body: clip() });
    assert.equal(noConsent.status, 403);
    assert.equal(seen.length, 0);

    await api('/me/consents/ai', { as: 'bia', method: 'PUT', json: { granted: true } });
    const notAudio = new FormData();
    notAudio.append('audio', new Blob(['<html></html>'], { type: 'audio/mp4' }), 'fala.m4a');
    assert.equal((await api('/ai/transcribe', { as: 'bia', method: 'POST', body: notAudio })).status, 415);

    const ok = await api('/ai/transcribe', { as: 'bia', method: 'POST', body: clip() });
    assert.equal(ok.status, 200, JSON.stringify(ok.data));
    assert.equal(ok.data.text, 'Qual é o meu treino de hoje?');
    assert.equal(seen[0]!.url, '/v1/audio/transcriptions');
    assert.equal(seen[0]!.auth, 'Bearer chave-de-teste');
    assert.match(seen[0]!.body, /whisper-falso/);
    assert.match(seen[0]!.body, /name="language"\r\n\r\npt/);

    answer = 'Legendas pela comunidade Amara.org';
    assert.equal((await api('/ai/transcribe', { as: 'bia', method: 'POST', body: clip() })).data.text, '');

    // nothing about the audio was written to uploads
    const { storedFileNames } = await import('./lib/files.js');
    assert.ok(!(await storedFileNames()).some((f) => /\.(m4a|webm|wav|ogg|mp3)$/.test(f)));
  } finally {
    Object.assign(config, saved);
    fake.close();
  }
});

// ============================================================== integrações de saúde

test('saúde: conectar, sincronizar sem duplicar, validar, resumo e desconectar', async () => {
  const dev = await api('/health/devices', { json: { source: 'apple_health', name: 'iPhone da Bia', scopes: ['steps', 'workouts'] } });
  assert.equal(dev.status, 201);
  const now = new Date();
  const iso = (d: number, h = 8) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, h).toISOString();
  const batch = {
    deviceId: dev.data.id,
    samples: [
      { id: 's1', type: 'steps', start: iso(1, 0), end: iso(1, 23), value: 8421, origin: 'Zepp Life' },
      { id: 's2', type: 'sleep_min', start: iso(1, 0), end: iso(1, 7), value: 412 },
      { id: 's3', type: 'resting_hr', start: iso(1, 6), end: iso(1, 6), value: 900 }, // impossível: ignorado
    ],
    workouts: [{ id: 'w1', type: 'run', start: iso(2, 7), durationS: 1800, distanceM: 5200, kcal: 380, avgHr: 152, origin: 'Apple Watch' }],
    weights: [{ id: 'p1', date: iso(1, 7), weightKg: 64.2, bodyFatPct: 24.1 }],
  };
  const s1 = await api('/health/sync', { json: batch });
  assert.equal(s1.status, 200);
  assert.deepEqual([s1.data.samples, s1.data.workouts, s1.data.weights, s1.data.skipped], [2, 1, 1, 1]);
  const s2 = await api('/health/sync', { json: batch }); // reenvio: nada duplica
  assert.equal(s2.data.inserted, 0);
  // future dates refused
  assert.equal((await api('/health/sync', { json: { deviceId: dev.data.id, samples: [{ id: 'f', type: 'steps', start: '2099-01-01T00:00:00Z', end: '2099-01-01T01:00:00Z', value: 10 }] } })).status, 400);
  // someone else's connection
  assert.equal((await api('/health/sync', { as: 'camila', json: { deviceId: dev.data.id, samples: [] } })).status, 404);

  const sum = await api('/health/summary?days=3');
  const y = sum.data.days.at(-2);
  assert.equal(y.steps, 8421);
  assert.equal(y.sleepMin, 412);
  assert.equal(y.restingHr, null);
  const acts = await api('/activities?limit=50');
  const imported = (Array.isArray(acts.data) ? acts.data : acts.data.items ?? []).find((a: { distanceM?: number; distance_m?: number }) => (a.distanceM ?? a.distance_m) === 5200);
  assert.ok(imported, 'treino importado aparece nas atividades');
  const list = await api('/health/devices');
  assert.equal(list.data[0].samples, 2);
  assert.ok(list.data[0].lastSyncAt);

  // sem consentimento de saúde: não sincroniza
  await api('/me/consents/health', { method: 'PUT', json: { granted: false } });
  assert.equal((await api('/health/sync', { json: batch })).status, 403);
  await api('/me/consents/health', { method: 'PUT', json: { granted: true } });

  assert.equal((await api(`/health/devices/${dev.data.id}?apagar=1`, { method: 'DELETE' })).status, 204);
  assert.deepEqual((await api('/health/devices')).data, []);
  assert.deepEqual((await api('/health/summary')).data.days, []);
});

test('lista de compras: semana e mês, trocas da nutri, indispensáveis, marcar, itens seus, salvar e reiniciar', async () => {
  const { shoppingList, parseAlt, vegetablesOf, shopName } = await import('./services/shopping.js');
  assert.deepEqual(parseAlt('ou minas · cottage · ricota (30 g)', { g: 30 }).map((a) => [a.name, a.portion.g]), [['minas', 30], ['cottage', 30], ['ricota', 30]]);
  assert.deepEqual(parseAlt('ou mamão 150 g · maçã 1 un', {}).map((a) => a.portion), [{ g: 150 }, { un: 1 }]);
  assert.deepEqual(vegetablesOf('LISTA\nVegetais A: acelga, tomate.\nVegetais B: cenoura.'), ['Acelga', 'Tomate', 'Cenoura']);
  assert.equal(shopName('Filé de peixe grelhado ou assado'), 'Filé de peixe');
  const meals = [
    { name: 'Café', options: [{ ingredients: [{ name: 'Banana', measure: '1 unidade média', grams: '70 g', alt: 'ou maçã 1 un' }, { name: 'Ovo de galinha', measure: '2 unidades', grams: '100 g' }] }] },
    { name: 'Almoço', note: 'Vegetais A: alface, pepino.', options: [
      { ingredients: [{ name: 'Arroz branco cozido', measure: '3 colheres', grams: '70 g', alt: 'ou batata-doce 110 g' }, { name: 'Filé de frango grelhado', measure: '1 filé', grams: '100 g', alt: 'ou patinho cozido 100 g' }, { name: 'Salada livre', measure: 'à vontade', grams: '—' }] },
      { ingredients: [{ name: 'Filé de frango grelhado', measure: '1 filé', grams: '120 g' }] }] },
  ];
  const item = (g: { items: { name: string }[] }[], n: string) => g.flatMap((x) => x.items).find((i) => i.name === n) as { amount: string; must: boolean; detail: string | null } | undefined;
  const week = shoppingList(meals, 'week');
  assert.equal(item(week, 'Banana')!.amount, '≈ 490 g por semana');
  assert.equal(item(week, 'Maçã')!.amount, '≈ 7 unidades por semana');
  assert.equal(item(week, 'Ovos')!.amount, '≈ 14 unidades por semana');
  assert.ok(item(week, 'Pepino'), 'vegetais da nota da nutri');
  assert.equal(item(week, 'Salada livre'), undefined);
  assert.equal(item(week, 'Arroz'), undefined, 'arroz fica na lista do mês');
  const month = shoppingList(meals, 'month');
  assert.deepEqual(month[0].items.map((i) => [i.name, i.must]), [['Arroz', true], ['Feijão', true], ['Macarrão', true]]);
  assert.equal(item(month, 'Arroz')!.amount, '≈ 840 g por mês', 'peso cru');
  assert.equal(item(month, 'Peito de frango')!.amount, '≈ 3,6 kg por mês', 'a maior porção da refeição');
  assert.ok(item(month, 'Patinho (bife ou moído)'));
  assert.ok(item(month, 'Batata-doce'));

  const m = await api('/nutrition/shopping?kind=month');
  assert.equal(m.status, 200);
  assert.equal(m.data.kind, 'month');
  assert.ok(m.data.groups[0].items.every((i: { must: boolean }) => i.must));
  const key = m.data.groups[0].items[0].key;
  await api('/nutrition/shopping/month/reset', { method: 'POST' });
  assert.equal((await api('/nutrition/shopping/month/check', { method: 'PUT', json: { key, on: true } })).status, 200);
  const add = await api('/nutrition/shopping/month/custom', { method: 'POST', json: { name: 'Papel toalha' } });
  assert.equal(add.status, 201);
  const m2 = await api('/nutrition/shopping?kind=month');
  assert.deepEqual(m2.data.checked, [key]);
  assert.equal(m2.data.groups.at(-1).items[0].name, 'Papel toalha');
  assert.equal((await api('/nutrition/shopping?kind=week')).data.checked.length, 0, 'semana e mês separadas');
  const saved = await api('/nutrition/shopping/month/save', { method: 'POST' });
  assert.equal(saved.data.checked, 1);
  assert.ok((await api('/nutrition/shopping?kind=month')).data.savedAt);
  await api('/nutrition/shopping/month/reset', { method: 'POST' });
  const m3 = await api('/nutrition/shopping?kind=month');
  assert.equal(m3.data.checked.length, 0);
  assert.equal(m3.data.savedAt, null);
  assert.equal(m3.data.groups.at(-1).items[0].name, 'Papel toalha', 'itens seus continuam');
  assert.equal((await api(`/nutrition/shopping/month/custom/${encodeURIComponent(add.data.key)}`, { method: 'DELETE' })).status, 204);
});

test('lembretes: aparelho, ajustes, refeição na hora (uma vez só), água e aparelho que sumiu', async () => {
  const { db } = await import('./db/index.js');
  const { runReminders, slotTime } = await import('./services/reminders.js');
  assert.equal(slotTime('Fim do dia'), '18:30');
  assert.equal(slotTime('Manhã cedo · 6:30'), '06:30');
  assert.equal(slotTime(null), null);
  const s0 = await api('/reminders');
  assert.equal(s0.status, 200);
  assert.ok(s0.data.publicKey.length > 40, 'chave pública VAPID criada sozinha');
  assert.equal(s0.data.water, true);
  assert.equal((await api('/push/subscribe', { method: 'POST', json: { endpoint: 'http://inseguro', keys: { p256dh: 'x'.repeat(20), auth: 'yyyy' } } })).status, 400);
  const sub = await api('/push/subscribe', { method: 'POST', json: { endpoint: 'https://push.example.com/abc', keys: { p256dh: 'x'.repeat(20), auth: 'yyyy' } } });
  assert.equal(sub.status, 201);
  assert.equal(sub.data.devices, 1);
  assert.equal((await api('/reminders', { method: 'PUT', json: { waterFrom: '22:00', waterTo: '08:00' } })).status, 400);
  const set = await api('/reminders', { method: 'PUT', json: { waterEvery: 60, mealLead: 10 } });
  assert.equal(set.data.waterEvery, 60);

  const me = await db.prepare("SELECT u.id FROM users u JOIN profiles p ON p.user_id = u.id WHERE p.username = 'biamartins'").get() as { id: number };
  await db.prepare('DELETE FROM meal_logs WHERE user_id = ? AND date = ?').run(me.id, today());
  const meal = await db.prepare("SELECT id, time FROM meals WHERE user_id = ? AND time > '06:30' AND time < '20:00' ORDER BY time LIMIT 1").get(me.id) as { id: number; time: string };
  // 10 minutes before the meal (mealLead) plus 5: inside the window.
  const [h, m] = meal.time.split(':').map(Number);
  const at = new Date(`${today()}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-03:00`);
  const now = new Date(at.getTime() - 5 * 60_000);
  const got: { title: string; url: string }[] = [];
  const fake = async (_s: unknown, p: { title: string; url: string }) => { got.push(p); return 'ok' as const; };
  await runReminders(now, fake);
  assert.ok(got.some((p) => p.url === `/refeicao/${meal.id}`), 'lembrete da refeição');
  const n = got.length;
  await runReminders(now, fake);
  assert.equal(got.length, n, 'não manda duas vezes');

  // Water: on the hour inside the window, while below the goal and without water in the last minutes.
  await db.prepare('DELETE FROM water_logs WHERE user_id = ? AND date = ?').run(me.id, today());
  await runReminders(new Date(`${today()}T15:05:00-03:00`), fake);
  assert.ok(got.some((p) => p.url === '/plano?tab=dieta'), 'lembrete de água');

  // A device the push service no longer knows is removed.
  await db.prepare('DELETE FROM reminder_sent WHERE user_id = ?').run(me.id);
  await runReminders(now, async () => 'gone');
  assert.equal((await api('/reminders')).data.devices, 0);
  const cron = await fetch(`${base.replace(/\/api\/v1$/, "")}/cron/reminders`, { method: 'POST' });
  assert.equal(cron.status, 200);
});

test('jejum: começar, um por vez, ajustar o início, encerrar, histórico e notificações', async () => {
  const { db } = await import('./db/index.js');
  const { runReminders } = await import('./services/reminders.js');
  assert.equal((await api('/fasting', { method: 'POST', json: { hours: 10 } })).status, 400, 'só 6, 8, 12, 14, 16 ou 24');
  const f = await api('/fasting', { method: 'POST', json: { hours: 14 } });
  assert.equal(f.status, 201);
  assert.equal(f.data.status, 'active');
  assert.equal(Date.parse(f.data.plannedEnd) - Date.parse(f.data.startedAt), 14 * 3600_000);
  assert.equal((await api('/fasting', { method: 'POST', json: { hours: 8 } })).status, 409, 'um jejum por vez');
  // "Comecei às 20h": moving the start moves the end too.
  const start = new Date(Date.now() - 3 * 3600_000).toISOString();
  const moved = await api(`/fasting/${f.data.id}`, { method: 'PATCH', json: { startAt: start } });
  assert.equal(moved.data.startedAt, start);
  assert.ok(moved.data.fastedMin >= 179);
  assert.equal((await api(`/fasting/${f.data.id}`, { method: 'PATCH', json: { plannedEnd: start } })).status, 400);

  // Notifications: one hour before the end and at the end, once each.
  const me = await db.prepare("SELECT u.id FROM users u JOIN profiles p ON p.user_id = u.id WHERE p.username = 'biamartins'").get() as { id: number };
  await api('/push/subscribe', { method: 'POST', json: { endpoint: 'https://push.example.com/jejum', keys: { p256dh: 'x'.repeat(20), auth: 'yyyy' } } });
  const got: { title: string; url: string }[] = [];
  const fake = async (_s: unknown, p: { title: string; url: string }) => { got.push(p); return 'ok' as const; };
  const end = Date.parse(moved.data.plannedEnd);
  await runReminders(new Date(end - 3600_000 + 60_000), fake);
  await runReminders(new Date(end + 60_000), fake);
  await runReminders(new Date(end + 120_000), fake);
  const fastNotes = got.filter((p) => p.url === '/jejum');
  assert.deepEqual(fastNotes.map((p) => p.title), ['Falta 1 hora para o fim do jejum', 'Jejum concluído! 🎉']);
  await db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(me.id);

  const ended = await api(`/fasting/${f.data.id}/end`, { method: 'POST' });
  assert.equal(ended.data.status, 'done');
  assert.equal(ended.data.completed, false, 'parou antes das 14 h');
  const list = await api('/fasting');
  assert.equal(list.data.current, null);
  assert.equal(list.data.history[0].id, f.data.id);
  assert.deepEqual(list.data.hours, [6, 8, 12, 14, 16, 24]);

  // A fast for later is "scheduled" and can be cancelled, not ended.
  const later = await api('/fasting', { method: 'POST', json: { hours: 12, startAt: new Date(Date.now() + 2 * 3600_000).toISOString() } });
  assert.equal(later.data.status, 'scheduled');
  assert.equal((await api(`/fasting/${later.data.id}/end`, { method: 'POST' })).status, 409);
  assert.equal((await api(`/fasting/${later.data.id}`, { method: 'DELETE' })).status, 204);
});

test('modelos de dieta: os do StayOn, criar, editar, duplicar, apagar e só para nutricionista', async () => {
  await api('/me/pro-profile', { method: 'PATCH', as: 'ana', json: { areas: ['personal'] } });
  assert.equal((await api('/pro/diet-templates', { as: 'ana' })).status, 403, 'personal sem nutrição');
  assert.equal((await api('/me/pro-profile', { method: 'PATCH', as: 'ana', json: { areas: ['personal', 'nutri'] } })).status, 200);
  const list = await api('/pro/diet-templates', { as: 'ana' });
  assert.equal(list.status, 200);
  const starter = list.data.find((t: { name: string }) => t.name === 'Dieta fixa 1.200 kcal');
  assert.ok(starter && starter.starter && !starter.mine);
  assert.ok(Math.abs(starter.kcal - 1200) <= 50, `≈ 1.200 kcal (${starter.kcal})`);
  assert.ok(starter.meals.every((m: { foods: { foodId: number | null }[] }) => m.foods.every((f) => f.foodId)), 'alimentos da lista do StayOn');
  assert.equal((await api(`/pro/diet-templates/${starter.id}`, { as: 'ana', method: 'PUT', json: { ...starter } })).status, 403);
  assert.equal((await api(`/pro/diet-templates/${starter.id}`, { as: 'ana', method: 'DELETE' })).status, 403);

  const body = { name: 'Sem arroz 1.300', description: 'Para quem não come arroz', targets: { ...starter.targets, kcal: 1300 }, meals: starter.meals.slice(0, 2) };
  const made = await api('/pro/diet-templates', { as: 'ana', json: body });
  assert.equal(made.status, 201);
  assert.ok(made.data.mine && !made.data.starter);
  assert.equal(made.data.mealCount, 2);
  const edited = await api(`/pro/diet-templates/${made.data.id}`, { as: 'ana', method: 'PUT', json: { ...body, name: 'Sem arroz 1.350' } });
  assert.equal(edited.data.name, 'Sem arroz 1.350');
  assert.equal((await api('/pro/diet-templates', { as: 'ana', json: { ...body, meals: [] } })).status, 400);
  assert.notEqual((await api(`/pro/diet-templates/${made.data.id}`, { as: 'rafael' })).status, 200, 'modelo de outra pessoa não aparece');
  assert.equal((await api('/pro/diet-templates', { as: 'bia' })).status, 403);
  assert.equal((await api(`/pro/diet-templates/${made.data.id}`, { as: 'ana', method: 'DELETE' })).status, 204);
  assert.equal((await api(`/pro/diet-templates/${made.data.id}`, { as: 'ana' })).status, 404);
});

test('modelos de treino: os do StayOn, duplicar, editar treinos do modelo, aplicar no aluno e não aparecer no plano', async () => {
  await api('/me/pro-profile', { method: 'PATCH', as: 'ana', json: { areas: ['personal', 'nutri'] } });
  const bia = (await api('/me')).data.profile.id ?? (await api('/me')).data.id;
  const list = await api('/pro/workout-templates', { as: 'ana' });
  assert.equal(list.status, 200);
  const abc = list.data.starters.find((s: { key: string }) => s.key === 'stayon-abc');
  assert.equal(abc.workouts.length, 3);
  assert.ok(abc.workouts.every((w: { exerciseCount: number }) => w.exerciseCount >= 5));

  const made = await api('/pro/workout-templates', { as: 'ana', json: { name: 'ABC da Ana', fromKey: 'stayon-abc', level: 'Intermediário' } });
  assert.equal(made.status, 201);
  assert.deepEqual(made.data.workouts.map((w: { letter: string }) => w.letter), ['A', 'B', 'C']);
  assert.equal(made.data.workouts[0].exerciseCount, abc.workouts[0].exerciseCount, 'exercícios copiados');
  // a workout added to the template, with the normal editor
  const ex = (await api('/exercises?q=Prancha', { as: 'ana' })).data[0];
  const d = await api('/workouts', { as: 'ana', json: { name: 'Core', letter: 'D', templateId: made.data.id, items: [{ exerciseId: ex.id }] } });
  assert.equal(d.status, 201);
  assert.equal((await api(`/pro/workout-templates/${made.data.id}`, { as: 'ana' })).data.workouts.length, 4);
  assert.ok(!(await api('/plan', { as: 'ana' })).data.workouts.some((w: { name: string }) => w.name === 'Core'), 'treino de modelo não entra no plano do personal');

  const before = (await api('/plan')).data.workouts.length;
  const applied = await api('/pro/workout-templates/apply', { as: 'ana', json: { clientId: bia, templateId: made.data.id } });
  assert.equal(applied.status, 200);
  assert.equal(applied.data.created, 4);
  const plan = (await api('/plan')).data.workouts;
  assert.equal(plan.length, before + 4);
  assert.ok(plan.filter((w: { author: { name: string } | null }) => w.author?.name === 'Ana Prado').length >= 4, 'aparece como montado pela Ana');
  const replaced = await api('/pro/workout-templates/apply', { as: 'ana', json: { clientId: bia, key: 'stayon-fullbody', replace: true } });
  assert.equal(replaced.data.created, 2);
  const mineNow = (await api('/plan')).data.workouts.filter((w: { author: { name: string } | null; byMe: boolean }) => !w.byMe && w.author?.name === 'Ana Prado');
  assert.equal(mineNow.length, 2, 'trocou os treinos que a Ana tinha montado');

  const copy = await api('/pro/workout-templates', { as: 'ana', json: { name: 'Treino atual da Bia', fromClientId: bia } });
  assert.ok(copy.data.workouts.length >= 2);
  assert.equal((await api('/pro/workout-templates', { as: 'bia' })).status, 403);
  assert.equal((await api(`/pro/workout-templates/${made.data.id}`, { as: 'rafael' })).status === 200, false);
  assert.equal((await api('/pro/workout-templates/apply', { as: 'ana', json: { clientId: 999999, key: 'stayon-abc' } })).status, 403);
  assert.equal((await api(`/pro/workout-templates/${made.data.id}`, { as: 'ana', method: 'PATCH', json: { name: 'ABC Ana' } })).data.name, 'ABC Ana');
  assert.equal((await api(`/pro/workout-templates/${made.data.id}`, { as: 'ana', method: 'DELETE' })).status, 204);
  assert.equal((await api(`/workouts/${d.data.id}`, { as: 'ana' })).status, 404, 'os treinos do modelo vão junto');
});

test('visão geral do paciente: status, semanas, corpo e anexos; só para quem acompanha', async () => {
  const bia = (await api('/me')).data.profile.id ?? (await api('/me')).data.id;
  const o = await api(`/pro/clients/${bia}/overview`, { as: 'ana' });
  assert.equal(o.status, 200);
  assert.ok(['active', 'cooling', 'stopped', 'new'].includes(o.data.status));
  assert.equal(o.data.weeks.length, 4);
  assert.equal(typeof o.data.files.count, 'number');
  const self = await api(`/pro/clients/${bia}/overview`);
  assert.ok([403, 404].includes(self.status), 'quem não acompanha não vê');
});
