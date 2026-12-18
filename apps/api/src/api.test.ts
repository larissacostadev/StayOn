/* End-to-end tests of the REST API against a fresh seeded database. Run: npm test */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';

const dir = mkdtempSync(join(tmpdir(), 'stayon-test-'));
process.env.STAYON_DB = join(dir, 'test.db');
process.env.STAYON_UPLOADS = join(dir, 'uploads');
execFileSync(process.execPath, ['--import', 'tsx', 'src/db/seed.ts', '--reset'], { env: process.env, stdio: 'ignore' });

let server: Server;
let base = '';

before(async () => {
  const { createApp } = await import('./app.js');
  await new Promise<void>((resolve) => { server = createApp().listen(0, () => resolve()); });
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}/api/v1`;
});
after(() => server.close());

async function api(path: string, init: RequestInit & { json?: unknown } = {}) {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  let body = init.body;
  if (init.json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(init.json); }
  const res = await fetch(base + path, { ...init, headers, body });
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
  assert.match(up.data.avatarUrl, /^\/uploads\/.+\.png$/);
  const img = await fetch(base.replace('/api/v1', '') + up.data.avatarUrl);
  assert.equal(img.status, 200);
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
  const ex = await api('/exercises', { method: 'POST', json: { name: 'Agachamento búlgaro', muscleGroup: 'Pernas', category: 'Musculação', equipment: 'Halteres e banco' } });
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
  const asCamila = await api('/feed', { headers: { 'x-user-id': String(camila.id) } });
  assert.ok(!asCamila.data.some((p: { title: string }) => p.title === 'Privada'));

  for (const f of ['gym', 'challenges', 'run']) assert.equal((await api(`/feed?filter=${f}`)).status, 200);
  const exp = await api('/me/export');
  assert.equal(exp.status, 200);
  assert.ok(Array.isArray(exp.data.activities) && exp.data.profile.username);
  assert.equal((await api('/me/check-login', { method: 'POST', json: { email: 'bia@email.com', password: 'errada' } })).status, 400);
});

test('lado profissional: perfil pro e painel', async () => {
  const accounts = await api('/demo/accounts');
  const ana = accounts.data.find((a: { role: string }) => a.role === 'pro');
  const h = { 'x-user-id': String(ana.id) };
  assert.equal((await api('/pro/dashboard')).status, 403); // the client can't open it
  const pp = await api('/me/pro-profile', { method: 'PATCH', headers: h, json: { areas: ['personal'], registry: { number: '012345-G', uf: 'RS' }, services: [{ title: 'Consultoria', priceCents: 18000, active: true }] } });
  assert.equal(pp.status, 200);
  assert.equal(pp.data.registry.uf, 'RS');
  const dash = await api('/pro/dashboard', { headers: h });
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
