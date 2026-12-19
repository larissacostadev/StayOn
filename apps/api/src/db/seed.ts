/**
 * Demo data for the StayOn MVP. Dates are relative to "today" so the app always looks current.
 * Usage: npm run seed            (only seeds an empty database)
 *        npm run db:reset        (wipes and seeds again)
 */
import { config } from '../lib/config.js';

const reset = process.argv.includes('--reset');
// --add-demo: adds the demo accounts to a database that already has real people (production included),
// without erasing anything. All of them get one private password, typed here.
// --remove-demo: deletes those demo accounts again (and everything tied to them).
const addDemo = process.argv.includes('--add-demo');
const removeDemo = process.argv.includes('--remove-demo');
const DEMO_DOMAIN = '.demo@example.com'; // example.com never receives e-mail: no code goes to a real person
// Demo accounts of the normal seed share a public test password: never in the real (production) database.
if (config.NODE_ENV === 'production' && !addDemo && !removeDemo) {
  console.error('O seed cria contas de demonstração com senha pública e não roda em produção. Use "npm run demo:add".');
  process.exit(1);
}

// Demo commands always target the app's main database ("stayon", or DEMO_DB) on the host of DATABASE_URL,
// even when .env points to the development one (stayon_dev). They print where they write.
if (addDemo || removeDemo) {
  const u = new URL(config.databaseUrl);
  u.pathname = `/${process.env.DEMO_DB || 'stayon'}`;
  (config as { databaseUrl: string }).databaseUrl = u.toString();
  console.log(`Banco: ${u.hostname} / ${u.pathname.slice(1)}`);
}

/** Reads a line without showing what is typed (for the private password). */
async function askHidden(question: string): Promise<string> {
  const { createInterface } = await import('node:readline');
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
  let muted = false;
  out._writeToOutput = (str: string) => { if (!muted || str.includes('\n')) out.output.write(muted ? '\n' : str); };
  return new Promise((resolve) => {
    rl.question(question, (answer) => { rl.close(); resolve(answer); });
    muted = true;
  });
}

const { db, tx, pool, syncLibraryPhotos, dropAll, applySchema } = await import('./index.js');
const { MEAL_OPTIONS } = await import('./recipes.js');
const { COMMUNITY, CHEERS } = await import('./community.js');
const { today, addDays, weekStart, initialsOf } = await import('../lib/util.js');
const { hashPasswordSync, passwordProblem } = await import('../lib/passwords.js');

if (removeDemo) {
  const ids = (await db.prepare('SELECT id FROM users WHERE email LIKE ?').all(`%${DEMO_DOMAIN}`) as { id: number }[]).map((r) => r.id);
  if (!ids.length) { console.log('Nenhuma conta demo encontrada.'); await pool.end(); process.exit(0); }
  const list = ids.join(',');
  await tx(async () => {
    await db.prepare(`DELETE FROM conversations WHERE id IN (SELECT conversation_id FROM conversation_members WHERE user_id IN (${list}))`).run();
    await db.prepare(`DELETE FROM users WHERE id IN (${list})`).run(); // everything else cascades
  });
  await pool.end();
  console.log(`${ids.length} contas demo apagadas.`);
  process.exit(0);
}

let privateHash = '';
if (addDemo) {
  const taken = await db.prepare('SELECT COUNT(*) AS n FROM users WHERE email LIKE ?').get(`%${DEMO_DOMAIN}`) as { n: number };
  if (taken.n > 0) {
    console.log('As contas demo já existem. Para recriar, rode antes "npm run demo:remove".');
    await pool.end();
    process.exit(0);
  }
  let pwd = process.env.DEMO_PASSWORD ?? '';
  if (!pwd) {
    pwd = await askHidden('Senha das contas demo (não aparece ao digitar): ');
    if (pwd !== await askHidden('Digite a senha de novo: ')) { console.error('As senhas não são iguais.'); await pool.end(); process.exit(1); }
  }
  // Demo accounts hold only sample data, so a common test password (like stayon123) is accepted here, with a warning.
  const problem = passwordProblem(pwd);
  if (problem && !problem.includes('muito comum')) { console.error(problem); await pool.end(); process.exit(1); }
  if (problem) console.log('⚠️  Senha fácil de adivinhar: quem souber pode entrar nas contas demo no app online.');
  privateHash = hashPasswordSync(pwd);
} else {
  if (reset) {
    await dropAll();
    await applySchema();
  }
  const already = await db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number };
  if (already.n > 0 && !reset) {
    console.log('Banco já tem dados. Use "npm run db:reset" para recriar.');
    await pool.end();
    process.exit(0);
  }
}

const T = today();
const W0 = weekStart(T);
// Demo times never land in the future: later-today times are squeezed into the last hour, in the same order.
const nowLocal = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 19);
const naive = (t: string) => Date.parse(`${t.replace(' ', 'T')}Z`);
const at = (date: string, hhmm: string) => {
  const t = `${date} ${hhmm}:00`;
  if (t <= nowLocal) return t;
  const now = naive(nowLocal), end = naive(`${date} 23:59:59`);
  const frac = end > now ? (naive(t) - now) / (end - now) : 1;
  return new Date(now - 3_600_000 * (1 - Math.min(frac, 1)) - 1000).toISOString().slice(0, 19).replace('T', ' ');
};

// deterministic pseudo-random so every seed is the same
let s = 42;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);

await tx(async () => {
  // ------------------------------------------------------------------ users
  const insUser = db.prepare("INSERT INTO users (email, password_hash, role, email_verified_at) VALUES (?, ?, ?, UTC_TIMESTAMP())");
  const seedHash = hashPasswordSync('stayon123'); // same test password for every demo account (normal seed only)
  const demoEmail = (email: string) => addDemo ? `${email.split('@')[0]}${DEMO_DOMAIN}` : email;
  // --add-demo: every demo account gets the private password typed in the Terminal, so the owner can open any of them.
  const demoHash = () => addDemo ? privateHash : seedHash;
  const insProfile = db.prepare(`INSERT INTO profiles (user_id, display_name, full_name, username, initials, bio, city, avatar_tone, level, focus_modality, modalities, goals,
      training_days, reminder_slot, phone, birth_date, sex, height_cm, address, weekly_goal, pro_title, onboarding_done, password_changed_at)
    VALUES (@user_id, @display_name, @full_name, @username, @initials, @bio, @city, @avatar_tone, @level, @focus, @modalities, @goals, @days, @slot, @phone, @birth, @sex, @height, @address, @weekly, @pro_title, @done, @pwd)`);

  const people: Record<string, number> = {};
  const mk = async (key: string, email: string, role: 'user' | 'pro', p: Partial<Record<string, unknown>> & { display_name: string; username: string }) => {
    const id = Number((await insUser.run(demoEmail(email), demoHash(), role)).lastInsertRowid);
    await insProfile.run({
      user_id: id, full_name: p.display_name, initials: initialsOf(p.display_name), bio: '', city: 'Porto Alegre, RS', avatar_tone: 'damasco', level: 'Intermediário',
      focus: null, modalities: '[]', goals: '[]', days: '[]', slot: null, phone: null, birth: null, sex: null, height: null, address: '{}', weekly: 5, pro_title: null, done: 1, pwd: null,
      ...p,
    });
    people[key] = id;
    return id;
  };

  const bia = await mk('bia', 'bia@email.com', 'user', {
    display_name: 'Bia Martins', full_name: 'Beatriz Martins da Silva', username: 'biamartins', bio: 'Corrida e musculação. Primeiro 10 km em março.',
    focus: 'run', modalities: JSON.stringify(['run', 'gym', 'hyrox']), goals: JSON.stringify(['Melhorar meu pace', 'Completar uma prova', 'Perder gordura']),
    days: JSON.stringify([0, 1, 3, 4, 5]), slot: 'Fim do dia', phone: '(51) 98765-4321', birth: '1996-04-12', sex: 'Feminino', height: 168,
    address: JSON.stringify({ cep: '90040-060', street: 'Av. João Pessoa', number: '420', complement: 'Apto 302', city: 'Porto Alegre, RS' }),
    done: 1, pwd: addDays(T, -92),
  });
  const camila = await mk('camila', 'camila@email.com', 'user', { display_name: 'Camila Rocha', username: 'camirocha', level: 'Avançado', focus: 'run', modalities: JSON.stringify(['run', 'bike']), bio: 'Corredora de rua desde 2019. Rumo à primeira maratona em abril.' });
  const lucas = await mk('lucas', 'lucas@email.com', 'user', { display_name: 'Lucas Ferreira', username: 'lucasf', avatar_tone: 'ouro', level: 'Intermediário', focus: 'gym', modalities: JSON.stringify(['gym']), bio: 'Treino de força 4x por semana.' });
  const julia = await mk('julia', 'julia@email.com', 'user', { display_name: 'Júlia Martins', username: 'juliam', avatar_tone: 'brasa', level: 'Iniciante', focus: 'walk', modalities: JSON.stringify(['walk', 'yoga']), bio: 'Um dia de cada vez.' });
  const theo = await mk('theo', 'theo@email.com', 'user', { display_name: 'Theo Souza', username: 'theos', level: 'Iniciante', focus: 'bike', modalities: JSON.stringify(['bike']), bio: 'Pedal no fim de semana.' });
  const ana = await mk('ana', 'ana@email.com', 'pro', { display_name: 'Ana Prado', full_name: 'Ana Paula Prado', username: 'anaprado', avatar_tone: 'ouro', level: 'Avançado', pro_title: 'Personal e nutricionista', bio: 'Personal, treinadora de corrida e nutricionista há 8 anos.' });
  const rafael = await mk('rafael', 'rafael@email.com', 'pro', { display_name: 'Rafael Lima', username: 'rafaellima', avatar_tone: 'brasa', level: 'Intermediário', pro_title: 'Nutricionista', bio: 'Nutrição esportiva.' });

  // Profile photos (static/people). Rafael keeps his initials: not everyone uploads a photo.
  const setAvatar = db.prepare('UPDATE profiles SET avatar_url = ? WHERE user_id = ?');
  for (const [id, f] of [[bia, 'bia'], [camila, 'camila'], [julia, 'julia'], [lucas, 'lucas'], [theo, 'theo'], [ana, 'ana']] as const) await setAvatar.run(`/static/people/avatar-${f}.jpg`, id);

  const follow = db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)');
  for (const [a, b] of [[bia, camila], [bia, lucas], [bia, julia], [bia, theo], [bia, ana], [camila, bia], [lucas, bia], [julia, bia], [ana, bia], [lucas, camila], [julia, camila], [theo, camila], [ana, camila], [bia, rafael]]) await follow.run(a, b);

  await db.prepare('INSERT INTO coaching (pro_id, client_id, kind, invite_code) VALUES (?, ?, ?, ?)').run(ana, bia, 'training', 'ANA-4821');
  await db.prepare('INSERT INTO coaching (pro_id, client_id, kind, invite_code) VALUES (?, ?, ?, ?)').run(rafael, bia, 'nutrition', 'RAF-1180');
  // Ana's other clients (professional dashboard)
  for (const c of [camila, lucas, julia, theo]) await db.prepare('INSERT INTO coaching (pro_id, client_id, kind, invite_code) VALUES (?, ?, ?, ?)').run(ana, c, 'training', 'ANA-4821');
  // Ana is personal and nutritionist (she prescribes diet for Camila); Rafael is only a nutritionist.
  await db.prepare('INSERT INTO coaching (pro_id, client_id, kind, invite_code) VALUES (?, ?, ?, ?)').run(ana, camila, 'nutrition', 'ANA-4821');
  await db.prepare('UPDATE profiles SET pro_profile = ? WHERE user_id = ?').run(JSON.stringify({ areas: ['personal', 'endurance', 'nutri'] }), ana);
  await db.prepare('UPDATE profiles SET pro_profile = ? WHERE user_id = ?').run(JSON.stringify({ areas: ['nutri'] }), rafael);

  // ------------------------------------------------------------------ exercise library
  // The library itself is synced at start-up (db/index.ts): here we only look up the ids.
  const exId: Record<string, number> = {};
  for (const e of await db.prepare('SELECT id, name FROM exercises WHERE owner_id IS NULL').all<{ id: number; name: string }>()) exId[e.name] = e.id;
  await syncLibraryPhotos();

  // ------------------------------------------------------------------ Bia's ABCD program (by Ana)
  const insW = db.prepare('INSERT INTO workouts (user_id, author_id, letter, name, modality, weekday, est_minutes, notes, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insWE = db.prepare('INSERT INTO workout_exercises (workout_id, exercise_id, position, sets, reps, rest_seconds, target_load_kg, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  type Item = [string, number, string, number, number | null, string?];
  const program: [string, string, number, number, string, Item[]][] = [
    ['A', 'Peito e tríceps', 0, 50, '', [['Supino reto', 4, '10', 90, 40], ['Supino inclinado com halteres', 3, '12', 60, 14], ['Crucifixo', 3, '12', 60, 10], ['Tríceps na polia', 4, '12', 45, 20], ['Tríceps francês', 3, '10', 45, 10], ['Flexão de braço', 3, '12', 45, null]]],
    ['B', 'Inferiores', 1, 65, '', [['Agachamento livre', 4, '10', 90, 40], ['Leg press 45', 4, '12', 90, 120], ['Afundo alternado', 3, '10', 60, 10], ['Levantamento terra romeno', 3, '10', 60, 30], ['Mesa flexora', 3, '12', 45, 25], ['Elevação pélvica', 3, '12', 60, 50], ['Panturrilha em pé', 4, '15', 30, 40]]],
    ['C', 'Costas e bíceps', 3, 55, 'Na remada, segura 1 segundo lá em cima. Se passar fácil, sobe 2 kg.', [['Puxada frontal', 4, '12', 60, 45], ['Remada curvada', 4, '10', 90, 32, 'Costas retas, puxa com o cotovelo, não com o braço.'], ['Remada unilateral', 3, '12', 60, 16], ['Pulldown na polia', 3, '15', 45, 25], ['Rosca direta', 4, '10', 60, 12], ['Rosca martelo', 3, '12', 45, 10], ['Prancha', 3, '40 s', 30, null]]],
    ['D', 'Ombros e core', 4, 45, '', [['Desenvolvimento com halteres', 4, '10', 60, 12], ['Elevação lateral', 3, '15', 45, 6], ['Face pull', 3, '15', 45, 15], ['Prancha lateral', 3, '30 s', 30, null], ['Dead bug', 3, '12', 30, null], ['Abdominal na polia', 3, '15', 45, 20]]],
  ];
  const wId: Record<string, number> = {};
  const weIds: Record<string, { id: number; exercise: string; load: number | null; reps: string; sets: number }[]> = {};
  for (const [i, [letter, name, wd, min, notes, items]] of program.entries()) {
    const id = Number((await insW.run(bia, ana, letter, name, 'Musculação', wd, min, notes, i)).lastInsertRowid);
    wId[letter] = id;
    weIds[letter] = await Promise.all(items.map(async ([ex, sets, reps, rest, load, n], j) => ({ id: Number((await insWE.run(id, exId[ex], j, sets, reps, rest, load, n ?? '')).lastInsertRowid), exercise: ex, load, reps, sets })));
  }

  // Hybrid week (endurance sessions + the ABCD days)
  const insPS = db.prepare('INSERT INTO plan_sessions (user_id, author_id, date, modality, title, workout_id, blocks, notes, est_minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const interval = JSON.stringify([
    { tag: 'AQUECIMENTO', title: '10 min leve', detail: "Pace livre, acima de 6'30\"/km", tone: 'damasco' },
    { tag: 'PRINCIPAL · 6 VEZES', title: '400 m forte', detail: "Pace alvo 4'50\" a 5'00\"/km", tone: 'brasa' },
    { tag: 'ENTRE AS SÉRIES', title: '90 s andando', detail: 'Recuperação ativa', tone: 'ouro' },
    { tag: 'DESAQUECIMENTO', title: '10 min leve', detail: 'Soltar as pernas', tone: 'damasco' },
  ]);
  for (let wk = -1; wk <= 1; wk++) {
    const m = addDays(W0, wk * 7);
    await insPS.run(bia, ana, addDays(m, 0), 'gym', 'Treino A', wId.A, '[]', '', 50);
    await insPS.run(bia, ana, addDays(m, 1), 'gym', 'Treino B', wId.B, '[]', '', 65);
    await insPS.run(bia, ana, addDays(m, 1), 'run', 'Rodagem 5 km', null, JSON.stringify([{ tag: 'PRINCIPAL', title: '5 km leve', detail: "Pace confortável, 6'00\" a 6'20\"/km", tone: 'ouro' }]), '', 32);
    await insPS.run(bia, ana, addDays(m, 2), 'swim', 'Natação 1.000 m', null, JSON.stringify([{ tag: 'PRINCIPAL', title: '1.000 m contínuos', detail: 'Ritmo confortável, respiração a cada 3', tone: 'ouro' }]), '', 30);
    await insPS.run(bia, ana, addDays(m, 3), 'run', 'Intervalado', null, interval, 'Faz a corrida antes do Treino C. Perna cansada no 400 é normal.', 45);
    await insPS.run(bia, ana, addDays(m, 3), 'gym', 'Treino C', wId.C, '[]', '', 55);
    await insPS.run(bia, ana, addDays(m, 4), 'gym', 'Treino D', wId.D, '[]', '', 45);
    await insPS.run(bia, ana, addDays(m, 5), 'hyrox', 'Simulado Hyrox', null, JSON.stringify([{ tag: 'PRINCIPAL', title: '4 estações', detail: '1 km de corrida + estação, 4 vezes', tone: 'brasa' }]), '', 60);
  }

  // ------------------------------------------------------------------ activities history (Bia)
  const insA = db.prepare(`INSERT INTO activities (user_id, type, title, description, place, started_at, duration_s, distance_m, calories, elevation_gain_m, elevation_max_m, avg_hr, sets_count, volume_kg, workout_id, visibility, is_pr, pr_label)
    VALUES (@user_id, @type, @title, @description, @place, @started_at, @duration_s, @distance_m, @calories, @gain, @max, @hr, @sets, @volume, @workout_id, @visibility, @is_pr, @pr_label)`);
  const insLog = db.prepare('INSERT INTO set_logs (user_id, workout_exercise_id, exercise_id, activity_id, session_date, set_number, reps, load_kg, done) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)');
  const act = async (p: Record<string, unknown>) => Number((await insA.run({ description: '', place: '', distance_m: null, calories: null, gain: null, max: null, hr: null, sets: null, volume: null, workout_id: null, visibility: 'followers', is_pr: 0, pr_label: null, ...p })).lastInsertRowid);

  const START = 150;
  let best5k = Infinity;
  for (let back = START; back >= 1; back--) {
    const d = addDays(T, -back);
    const wd = (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;
    const progress = 1 - back / START; // 0 → 1
    const skip = rnd() < 0.12;
    if (skip) continue;
    const gymLetter = ({ 0: 'A', 1: 'B', 3: 'C', 4: 'D' } as Record<number, string>)[wd];
    if (gymLetter) {
      const items = weIds[gymLetter];
      const id = await act({ user_id: bia, type: 'gym', title: `Treino ${gymLetter} · ${program.find((p) => p[0] === gymLetter)![1]}`, place: 'Academia Movimento', started_at: at(d, '18:40'), duration_s: (45 + Math.round(rnd() * 20)) * 60, calories: 260 + Math.round(rnd() * 80), workout_id: wId[gymLetter], hr: 118 + Math.round(rnd() * 12) });
      let sets = 0, volume = 0;
      for (const it of items) {
        const base = it.load ?? 0;
        const load = base ? Math.round((base * (0.88 + 0.12 * progress)) * 2) / 2 : null;
        const repsN = parseInt(it.reps, 10) || 10;
        for (let k = 1; k <= it.sets; k++) {
          await insLog.run(bia, it.id, exId[it.exercise], id, d, k, repsN, load);
          sets++; volume += (load ?? 0) * repsN;
        }
      }
      await db.prepare('UPDATE activities SET sets_count = ?, volume_kg = ? WHERE id = ?').run(sets, Math.round(volume), id);
    }
    if (wd === 1 || wd === 5 || (wd === 3 && back > 2)) {
      const km = wd === 5 ? 6 + Math.round(progress * 5 * 10) / 10 + Math.round(rnd() * 10) / 10 : wd === 3 ? 4 : 5 + (rnd() < 0.3 ? 0.12 : 0);
      const pace = Math.round((365 - progress * 30 + rnd() * 12) * (wd === 3 ? 0.97 : 1)); // s/km
      const dur = Math.round(km * pace);
      let isPr = 0, prLabel: string | null = null;
      if (km >= 5 && km < 5.5) {
        const t5 = Math.round(5 * pace);
        if (t5 < best5k) { best5k = t5; isPr = back < 120 ? 1 : 0; prLabel = isPr ? '5 km' : null; }
      }
      await act({ user_id: bia, type: 'run', title: wd === 5 ? 'Longão de sábado' : wd === 3 ? 'Intervalado 6×400 m' : 'Rodagem leve', place: wd === 5 ? 'Orla do Guaíba' : 'Parque da Redenção', started_at: at(d, wd === 5 ? '07:10' : '06:50'),
        duration_s: dur, distance_m: Math.round(km * 1000), calories: Math.round(km * 68), gain: 20 + Math.round(rnd() * 40), max: 40 + Math.round(rnd() * 30), hr: 145 + Math.round(rnd() * 12), is_pr: isPr, pr_label: prLabel });
    }
    if (wd === 2 && rnd() < 0.6) await act({ user_id: bia, type: 'swim', title: 'Natação', place: 'Piscina do clube', started_at: at(d, '07:00'), duration_s: 1800 + Math.round(rnd() * 300), distance_m: 1000 + (rnd() < 0.5 ? 200 : 0), calories: 290 });
  }

  // ------------------------------------------------------------------ other people's activities + posts
  const insPost = db.prepare('INSERT INTO posts (user_id, activity_id, kind, title, body, achievement_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const insCom = db.prepare('INSERT INTO comments (post_id, user_id, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
  const insLike = db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)');

  const camRun = await act({ user_id: camila, type: 'run', title: 'Corrida do nascer do sol', place: 'Parque da Redenção', started_at: at(T, '06:42'), duration_s: 42 * 60 + 57, distance_m: 8020, calories: 540, gain: 42, max: 58, hr: 156, is_pr: 1, pr_label: '5 km em 26:31' });
  const p1 = Number((await insPost.run(camila, camRun, 'activity', 'Corrida do nascer do sol', '', null, at(T, '07:30'))).lastInsertRowid);
  await insCom.run(p1, ana, 'Que ritmo! Esse 5 km abaixo de 27 é fruto do intervalado.', at(T, '08:10'), null);
  await insCom.run(p1, bia, 'Bora juntas no sábado? Quero esse pace também.', at(T, '08:28'), at(T, '08:31'));
  await insCom.run(p1, lucas, 'Lenda.', at(T, '08:50'), null);
  for (const u of [bia, ana, lucas, julia, theo]) await insLike.run(p1, u);

  const lucGym = await act({ user_id: lucas, type: 'gym', title: 'Treino B · Inferiores', place: 'Academia Movimento', started_at: at(addDays(T, -1), '19:10'), duration_s: 65 * 60, calories: 410, sets: 18, volume: 6240 });
  const p2 = Number((await insPost.run(lucas, lucGym, 'activity', 'Treino B fechado', 'Treino B fechado. Agachamento subiu 5 kg essa semana.', null, at(addDays(T, -1), '20:20'))).lastInsertRowid);
  await insCom.run(p2, ana, 'Excelente, Lucas!', at(addDays(T, -1), '20:40'), null);
  for (const u of [bia, camila]) await insLike.run(p2, u);

  const p3 = Number((await insPost.run(julia, null, 'achievement', '30 dias on', 'Júlia apareceu todos os dias de novembro.', 'streak30', at(addDays(T, -1), '08:03'))).lastInsertRowid);
  for (const u of [bia, camila, lucas]) await insLike.run(p3, u);

  // Posts with several photos (carousel)
  const insMedia = db.prepare("INSERT INTO post_media (post_id, url, type, position) VALUES (?, ?, 'image', ?)");
  const media = async (postId: number, files: string[]) => { for (const [i, f] of files.entries()) await insMedia.run(postId, `/static/people/post-${f}.jpg`, i); };
  await media(p1, ['camila-10k']);
  const biaTread = await act({ user_id: bia, type: 'run', title: 'Esteira de 5 km', place: 'Academia Movimento', started_at: at(T, '07:12'), duration_s: 30 * 60 + 15, distance_m: 5020, calories: 360, gain: 0, max: 0, hr: 152 });
  const p4 = Number((await insPost.run(bia, biaTread, 'activity', 'Esteira de 5 km', '5 km em 30:15 com 5% de inclinação. Pace de 6:01 e muito suor.', null, at(T, '07:50'))).lastInsertRowid);
  await media(p4, ['bia-espelho', 'bia-relogio', 'bia-esteira']);
  for (const u of [camila, ana, julia, lucas]) await insLike.run(p4, u);
  await insCom.run(p4, ana, 'Inclinação em 5% e pace firme. Boa, Bia!', at(T, '08:05'), null);
  const p5 = Number((await insPost.run(ana, null, 'text', 'Aula de força de hoje', 'Turma das 18h voando: rosca, desenvolvimento e muita risada no meio.', null, at(addDays(T, -1), '19:30'))).lastInsertRowid);
  await media(p5, ['ana-halteres', 'aula-risada']);
  for (const u of [bia, camila, lucas]) await insLike.run(p5, u);
  const p6 = Number((await insPost.run(rafael, null, 'text', 'Bowl pós-treino', 'Arroz integral, frango, batata-doce assada e salada. Fácil de levar na marmita.', null, at(addDays(T, -1), '12:40'))).lastInsertRowid);
  await media(p6, ['bowl-pos-treino', 'bowl-cozinha']);
  for (const u of [bia, julia]) await insLike.run(p6, u);
  const theoRun = await act({ user_id: theo, type: 'run', title: 'Corrida no fim de tarde', place: 'Parque Marinha do Brasil', started_at: at(addDays(T, -2), '18:20'), duration_s: 34 * 60, distance_m: 6100, calories: 430, gain: 12, max: 20, hr: 149 });
  const p7 = Number((await insPost.run(theo, theoRun, 'activity', 'Corrida no fim de tarde', 'Trocando a bike pela corrida de vez em quando.', null, at(addDays(T, -2), '19:05'))).lastInsertRowid);
  await media(p7, ['theo-por-do-sol']);
  for (const u of [camila, bia]) await insLike.run(p7, u);

  // Camila's profile history
  const camHistory: [number, string, string, string, number, number | null, number][] = [
    [-4, 'run', 'Longão de domingo', 'Orla do Guaíba', 6334, 18200, 1120],
    [-5, 'bike', 'Pedal de sábado', 'Estrada do Lami', 5600, 42600, 980],
    [-7, 'gym', 'Treino de força', 'Academia Movimento', 3300, null, 300],
    [-8, 'walk', 'Caminhada com a Mel', 'Parque Moinhos de Vento', 2400, 3100, 160],
  ];
  for (const [off, type, title, place, dur, dist, kcal] of camHistory) {
    const id = await act({ user_id: camila, type, title, place, started_at: at(addDays(T, off), '07:00'), duration_s: dur, distance_m: dist, calories: kcal, gain: type === 'bike' ? 210 : 40, max: 60 });
    await insPost.run(camila, id, 'activity', title, '', null, at(addDays(T, off), '09:00'));
  }

  // Bia's own recent posts (from her latest runs)
  const biaRuns = await db.prepare(`SELECT id, title, started_at FROM activities WHERE user_id = ? AND type = 'run' AND id != ? ORDER BY started_at DESC LIMIT 2`).all(bia, biaTread) as { id: number; title: string; started_at: string }[];
  for (const r of biaRuns) {
    const pid = Number((await insPost.run(bia, r.id, 'activity', r.title, '', null, r.started_at)).lastInsertRowid);
    for (const u of [camila, ana]) await insLike.run(pid, u);
  }

  // ------------------------------------------------------------------ nutrition (by Rafael)
  await db.prepare('INSERT INTO nutrition_targets (user_id, author_id, kcal, protein_g, carbs_g, fat_g, water_ml, note) VALUES (?, ?, 2100, 140, 230, 65, 2500, ?)').run(bia, rafael, 'Semana de treino forte. Não pule o pré-treino.');
  const insMeal = db.prepare('INSERT INTO meals (user_id, author_id, time, name, items, kcal, protein_g, carbs_g, fat_g, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const meals: [string, string, string, number, number, number, number][] = [
    ['07:00', 'Café da manhã', 'Pão integral com ovos mexidos, mamão, café', 420, 28, 45, 14],
    ['10:00', 'Lanche', 'Iogurte natural com granola', 220, 14, 25, 7],
    ['13:00', 'Almoço', 'Arroz, feijão, frango grelhado, salada à vontade', 650, 45, 70, 18],
    ['16:30', 'Pré-treino', 'Banana com pasta de amendoim', 250, 8, 30, 11],
    ['20:00', 'Jantar', 'Omelete de legumes, batata-doce', 560, 45, 60, 15],
  ];
  const mealIds = await Promise.all(meals.map(async (m, i) => Number((await insMeal.run(bia, rafael, ...m, i)).lastInsertRowid)));
  await db.prepare(`UPDATE meals SET photo_url = '/static/food/arroz-feijao-frango.jpg' WHERE id = ?`).run(mealIds[2]);
  await db.prepare(`UPDATE meals SET photo_url = '/static/food/omelete.jpg' WHERE id = ?`).run(mealIds[4]);
  // Options the nutritionist allows for each meal (recipes come from db/recipes.ts)
  const recipeId = async (slug: string) => (await db.prepare('SELECT id FROM recipes WHERE slug = ?').get(slug) as { id: number } | undefined)?.id ?? null;
  const insOpt = db.prepare('INSERT INTO meal_options (meal_id, position, title, recipe_id, extras, is_default, photo_url, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const optionIds: Record<string, number[]> = {};
  for (const [i, m] of meals.entries()) {
    optionIds[m[1]] = await Promise.all((MEAL_OPTIONS[m[1]] ?? []).map(async (o, k) => Number((await insOpt.run(mealIds[i], k, o.title, o.recipe ? await recipeId(o.recipe) : null, JSON.stringify(o.extras), o.isDefault ? 1 : 0, o.photo ?? null, o.note ?? '')).lastInsertRowid)));
  }
  await db.prepare('INSERT INTO meal_logs (meal_id, user_id, date, option_id) VALUES (?, ?, ?, ?)').run(mealIds[0], bia, T, optionIds['Café da manhã']?.[1] ?? null);
  await db.prepare('INSERT INTO meal_logs (meal_id, user_id, date) VALUES (?, ?, ?)').run(mealIds[1], bia, T);
  for (let i = 0; i < 6; i++) await db.prepare('INSERT INTO water_logs (user_id, date, ml) VALUES (?, ?, 250)').run(bia, T);

  // ------------------------------------------------------------------ body measurements (scale + tape)
  const insM = db.prepare(`INSERT INTO measurements (user_id, date, source, weight_kg, body_fat_pct, muscle_kg, fat_kg, water_pct, waist_cm, hip_cm, arm_cm, thigh_cm) VALUES (?, ?, 'scale', ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const series = [
    [69.9, 25.9, 49.2, 18.4, 53.3, 77, 99, 28, 55],
    [69.6, 25.5, 49.0, 18.0, 53.5, 76.5, 99, 28, 55],
    [69.4, 25.0, 49.3, 17.5, 53.6, 76, 98.5, 28.5, 55.5],
    [69.0, 24.7, 49.5, 17.2, 53.9, 75, 98.5, 28.5, 55.5],
    [68.8, 24.4, 49.6, 16.9, 54.0, 74.5, 98, 29, 56],
    [68.4, 24.1, 49.8, 16.5, 54.2, 74, 98, 29, 56],
  ];
  for (const [i, v] of series.entries()) { await insM.run(bia, addDays(T, -(5 - i) * 30 - 2), ...v); }

  // ------------------------------------------------------------------ the wider community (db/community.ts)
  const addMin = (hhmm: string, m: number) => { const [h, mm] = hhmm.split(':').map(Number); const t = Math.min(23 * 60 + 59, h! * 60 + mm! + m); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  const crowd: number[] = [];
  for (const c of COMMUNITY) {
    crowd.push(await mk(c.key, `${c.key}@email.com`, 'user', { display_name: c.name, username: c.username, avatar_tone: c.tone, level: c.level, focus: c.focus, modalities: JSON.stringify(c.modalities), city: c.city, bio: c.bio }));
  }
  for (const [i, id] of crowd.entries()) {
    for (let k = 1; k <= 4; k++) await follow.run(id, crowd[(i + k) % crowd.length]);
    await follow.run(id, bia); await follow.run(id, camila);
  }
  for (const id of crowd.slice(0, 5)) await follow.run(bia, id);
  const fans = [...crowd, bia, camila, lucas, julia, theo, ana];
  let n = 0;
  const publish = async (uid: number, activityId: number | null, kind: string, title: string, body: string, day: number, time: string) => {
    const pid = Number((await insPost.run(uid, activityId, kind, title, body, null, at(addDays(T, day), time))).lastInsertRowid);
    const others = fans.filter((f) => f !== uid);
    const likes = Math.min(others.length, 3 + (n * 7) % 9);
    for (let k = 0; k < likes; k++) await insLike.run(pid, others[(n * 5 + k) % others.length]!);
    if (n % 3 !== 1) await insCom.run(pid, others[(n * 7 + 1) % others.length], CHEERS[n % CHEERS.length], at(addDays(T, day), addMin(time, 35)), null);
    if (n % 4 === 0) await insCom.run(pid, others[(n * 11 + 4) % others.length], CHEERS[(n + 3) % CHEERS.length], at(addDays(T, day), addMin(time, 80)), null);
    n++;
  };
  for (const [i, c] of COMMUNITY.entries()) {
    const uid = crowd[i]!;
    for (const a of c.acts) {
      const aid = await act({ user_id: uid, type: a.type, title: a.title, place: a.place, started_at: at(addDays(T, a.day), a.time), duration_s: a.min * 60, distance_m: a.km ? Math.round(a.km * 1000) : null,
        calories: a.kcal, sets: a.sets ?? null, volume: a.volume ?? null, hr: 128 + (n * 7) % 30 });
      await publish(uid, aid, 'activity', a.title, a.body, a.day, addMin(a.time, a.min + 15));
    }
    for (const x of c.texts ?? []) await publish(uid, null, 'text', x.title, x.body, x.day, x.time);
  }

  // ------------------------------------------------------------------ challenges & achievements
  // Challenges are shown to everyone: --add-demo does not create them, so real people never see a demo challenge.
  if (!addDemo) {
    const y = Number(T.slice(0, 4));
    const ch1 = Number((await db.prepare('INSERT INTO challenges (title, description, modality, goal_km, max_sessions, ends_at, physical_medal) VALUES (?, ?, ?, ?, ?, ?, 1)')
      .run('Corrida de Verão 21K', 'Some 21 km em até 3 corridas, onde você estiver. Completou, a medalha física chega na sua casa.', 'run', 21, 3, `${y + 1}-01-31`)).lastInsertRowid);
    await db.prepare('INSERT INTO challenges (title, description, modality, goal_km, max_sessions, ends_at, physical_medal) VALUES (?, ?, ?, ?, ?, ?, 0)')
      .run('100 km de bike em dezembro', 'Pedale 100 km até o fim do mês. Vale rua ou indoor.', 'bike', 100, null, `${y}-12-31`);
    const insCP = db.prepare('INSERT INTO challenge_participants (challenge_id, user_id, progress_km) VALUES (?, ?, ?)');
    await insCP.run(ch1, bia, 12.4); await insCP.run(ch1, camila, 21); await insCP.run(ch1, lucas, 5.2);
  }

  const achId: Record<string, number> = {};
  for (const a of await db.prepare('SELECT id, code FROM achievements').all<{ id: number; code: string }>()) achId[a.code] = a.id;
  const earn = db.prepare('INSERT INTO user_achievements (user_id, achievement_id, earned_at) VALUES (?, ?, ?)');
  for (const [i, c] of ['streak7', 'streak30', 'first5k', 'firstpr', 'k10', 'early', 'group', 'scale', 'diet4', 'explorer'].entries()) { await earn.run(bia, achId[c], addDays(T, -100 + i * 9)); }
  for (const c of ['streak7', 'streak30', 'first5k', 'firstpr', 'k10', 'k21', 'early', 'group']) { await earn.run(camila, achId[c], addDays(T, -200)); }
  await earn.run(julia, achId.streak30, addDays(T, -1));

  // ------------------------------------------------------------------ messages
  const conv = async (title: string | null, members: number[], group = false) => {
    const id = Number((await db.prepare('INSERT INTO conversations (title, is_group) VALUES (?, ?)').run(title, group ? 1 : 0)).lastInsertRowid);
    for (const m of members) await db.prepare('INSERT INTO conversation_members (conversation_id, user_id, last_read_at) VALUES (?, ?, ?)').run(id, m, m === bia ? at(addDays(T, -1), '23:00') : at(T, '23:00'));
    return id;
  };
  const insMsg = db.prepare('INSERT INTO messages (conversation_id, sender_id, body, attachment, created_at) VALUES (?, ?, ?, ?, ?)');
  const cAna = await conv(null, [bia, ana]);
  const lastC = await db.prepare(`SELECT id, duration_s, started_at FROM activities WHERE user_id = ? AND workout_id = ? ORDER BY started_at DESC LIMIT 1`).get(bia, wId.C) as { id: number; duration_s: number } | undefined;
  await insMsg.run(cAna, bia, 'Ana, terminei o C. A remada curvada ficou leve com 30 kg.', JSON.stringify({ type: 'workout', title: 'Treino C · Costas e bíceps', subtitle: `Feito · ${Math.round((lastC?.duration_s ?? 3120) / 60)} min · 7/7 exercícios`, activityId: lastC?.id }), at(T, '09:32'));
  await insMsg.run(cAna, ana, 'Boa! Sobe 2 kg na remada na próxima. E segura 1 segundo lá em cima.', null, at(T, '09:41'));
  await insMsg.run(cAna, ana, 'Atualizei seu Treino C com a carga nova. Já aparece no app.', JSON.stringify({ type: 'link', title: 'Ver Treino C', workoutId: wId.C }), at(T, '09:41'));
  const cRaf = await conv(null, [bia, rafael]);
  await insMsg.run(cRaf, rafael, 'Semana de treino forte. Não pule o pré-treino.', null, at(addDays(T, -1), '10:00'));
  await insMsg.run(cRaf, bia, 'Posso trocar a batata-doce por arroz?', null, at(addDays(T, -1), '21:15'));
  const cGrp = await conv('Turma da Redenção', [bia, camila, lucas, julia, theo], true);
  await insMsg.run(cGrp, camila, 'Sábado 7h no parcão?', null, at(addDays(T, -1), '18:00'));

  // ------------------------------------------------------------------ follow-up by Ana: Camila (training + diet) and Júlia (training)
  await db.prepare('UPDATE nutrition_targets SET free_meals = 2 WHERE user_id = ?').run(bia);
  await db.prepare('INSERT INTO meal_logs (meal_id, user_id, date, free, free_note) VALUES (?, ?, ?, 1, ?)').run(mealIds[4], bia, addDays(T, -2), 'Pizza com as amigas');
  await db.prepare('INSERT INTO nutrition_targets (user_id, author_id, kcal, protein_g, carbs_g, fat_g, water_ml, free_meals, note) VALUES (?, ?, 1900, 115, 220, 60, 2500, 1, ?)').run(camila, ana, 'Foco no ferro: carne vermelha 2x por semana e feijão com laranja.');
  const camMeals: [string, string, string, number, number, number, number][] = [
    ['06:00', 'Pré-treino', 'Banana com aveia e mel', 220, 5, 45, 3],
    ['08:30', 'Café da manhã', 'Pão integral, ovos mexidos e mamão', 420, 26, 48, 13],
    ['12:30', 'Almoço', 'Arroz, feijão, carne magra e salada com laranja', 640, 42, 72, 17],
    ['16:00', 'Lanche', 'Iogurte natural com frutas vermelhas', 210, 13, 24, 6],
    ['20:00', 'Jantar', 'Peixe grelhado, batata-doce e legumes', 470, 34, 46, 14],
  ];
  const camMealIds = await Promise.all(camMeals.map(async (m, i) => Number((await insMeal.run(camila, ana, ...m, i)).lastInsertRowid)));
  const insLog2 = db.prepare('INSERT INTO meal_logs (meal_id, user_id, date, free, free_note) VALUES (?, ?, ?, ?, ?)');
  for (let d = -6; d <= 0; d++) {
    for (const [i, mid] of camMealIds.entries()) {
      if (d === 0 && i > 2) continue; // today: up to lunch
      if ((d === -4 && i === 3) || (d === -2 && i === 0)) continue; // a couple of skipped meals
      const free = d === -1 && i === 4;
      await insLog2.run(mid, camila, addDays(T, d), free ? 1 : 0, free ? 'Hambúrguer no aniversário do irmão' : null);
    }
    for (let k = 0; k < (d === 0 ? 5 : 7 + (d % 2)); k++) await db.prepare('INSERT INTO water_logs (user_id, date, ml) VALUES (?, ?, 300)').run(camila, addDays(T, d));
  }
  const insM2 = db.prepare(`INSERT INTO measurements (user_id, date, source, weight_kg, body_fat_pct, muscle_kg, fat_kg, water_pct, waist_cm, hip_cm, arm_cm, thigh_cm, chest_cm, calf_cm, visceral_fat, bmr_kcal, author_id)
    VALUES (?, ?, 'scale', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  // weight, fat %, muscle, water %, waist, hip, arm, thigh, chest, calf, visceral, BMR
  const camSeries = [
    [60.4, 23.7, 43.2, 55.1, 72, 98, 27, 56, 88, 35, 5, 1338],
    [59.8, 23.0, 43.4, 55.6, 71, 97.5, 27, 55.5, 87.5, 35, 5, 1342],
    [59.1, 22.2, 43.6, 56.2, 70, 97, 27.5, 55, 87, 35.5, 4, 1347],
    [58.6, 21.4, 43.9, 56.8, 68.5, 96, 27.5, 54.5, 87, 35.5, 4, 1352],
  ];
  for (const [i, v] of camSeries.entries()) { const [w, f, ...rest] = v; await insM2.run(camila, addDays(T, -(3 - i) * 28 - 6), w, f, rest[0], Math.round(w * f) / 100, ...rest.slice(1), ana); }
  const julSeries = [[66.2, 28.1, 44.5, 52.0, 78, 104, 29, 60, 92, 37, 6, 1390], [65.4, 27.2, 44.9, 52.6, 76.5, 103, 29, 59.5, 91.5, 37, 6, 1398]];
  for (const [i, v] of julSeries.entries()) { const [w, f, ...rest] = v; await insM2.run(julia, addDays(T, -(1 - i) * 35 - 10), w, f, rest[0], Math.round(w * f) / 100, ...rest.slice(1), ana); }
  const insFile = db.prepare(`INSERT INTO client_files (client_id, pro_id, name, kind, note, url, mime, size, summary, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, 'application/pdf', ?, ?, 'anthropic', ?)`);
  await insFile.run(camila, ana, 'Exames de sangue', 'exame', 'Pedido da médica dela antes da maratona', '/static/docs/exame-camila.pdf', 2115,
    'Ferritina baixa (18 ng/mL; referência a partir de 30) e vitamina D baixa (22 ng/mL; ideal acima de 30). Hemoglobina no limite inferior (12,1 g/dL). Glicemia, colesterol, B12 e tireoide dentro da referência. Atenção: ferro baixo pode explicar cansaço nos treinos longos; vale alinhar com a médica a reposição e reforçar fontes de ferro na dieta.',
    `${addDays(T, -20)} 18:20:00`);
  await insFile.run(camila, ana, 'Bioimpedância de dezembro', 'bioimpedancia', '', '/static/docs/bioimpedancia-camila.pdf', 1677,
    'Peso 58,6 kg, gordura corporal 21,4% e massa muscular 43,9 kg. Em 3 meses: −1,8 kg, −2,3 pontos de gordura e +0,7 kg de massa muscular. Gordura visceral nível 4 (saudável) e taxa metabólica basal de 1.352 kcal. Boa recomposição: perdeu gordura mantendo músculo.',
    `${addDays(T, -6)} 09:10:00`);
  const insK = db.prepare('INSERT INTO consultations (client_id, pro_id, starts_at, mode, reason, room, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)');
  await insK.run(camila, ana, `${addDays(T, 1)}T10:00`, 'video', 'Revisar o plano para a maratona e os exames', 'stayon-demo-camila-ana', camila);
  await insK.run(bia, ana, `${addDays(T, 3)}T18:30`, 'call', 'Ajustar o treino de pernas', 'stayon-demo-bia-ana', bia);
  await insK.run(julia, ana, `${addDays(T, 5)}T07:30`, 'presencial', 'Nova avaliação física', 'stayon-demo-julia-ana', ana);

  const demoIds = Object.values(people).join(','); // only the accounts created here: real people's data is never touched
  // Suggested profiles: new accounts start following them (routes/auth.ts) and they show in "Sugestões para seguir".
  await db.prepare(`UPDATE profiles SET featured = 1 WHERE user_id IN (${demoIds})`).run();
  // People who already had an account (production) follow them too, so their feed has posts.
  if (addDemo) await db.prepare(`INSERT IGNORE INTO follows (follower_id, following_id) SELECT u.id, p.user_id FROM users u JOIN profiles p ON p.featured = 1 WHERE u.id NOT IN (${demoIds})`).run();
  // Demo GPS tracks for recent outdoor activities (loops around Porto Alegre parks), so maps have a path.
  const recent = await db.prepare(`SELECT id, distance_m FROM activities WHERE type IN ('run', 'walk', 'bike') AND distance_m > 0 AND started_at >= ? AND user_id IN (${demoIds})`).all(addDays(T, -45)) as { id: number; distance_m: number }[];
  const centers: [number, number][] = [[-30.0385, -51.2135], [-30.0560, -51.2350], [-30.0280, -51.1990]];
  const setRoute = db.prepare('UPDATE activities SET route = ? WHERE id = ?');
  for (const [k, a] of recent.entries()) {
    const [clat, clng] = centers[k % centers.length];
    const laps = Math.max(1, Math.round(a.distance_m / 2600));
    const pts: [number, number][] = [];
    const n = 90 * laps, ph = rnd() * Math.PI * 2;
    for (let i = 0; i <= n; i++) {
      const th = ph + (i / 90) * Math.PI * 2;
      const r = 1 + 0.18 * Math.sin(3 * th + k) + 0.06 * Math.sin(7 * th);
      pts.push([+(clat + 0.0042 * r * Math.sin(th)).toFixed(5), +(clng + 0.0055 * r * Math.cos(th) * (1 + 0.04 * (i / n))).toFixed(5)]);
    }
    await setRoute.run(JSON.stringify(pts), a.id);
  }

  // LGPD: demo accounts accepted the terms and the use of health data at sign-up (AI stays off until they turn it on).
  await db.prepare(`INSERT INTO consents (user_id, purpose, version, granted) SELECT id, 'terms', '2026-12', 1 FROM users WHERE id IN (${demoIds})`).run();
  await db.prepare(`INSERT INTO consents (user_id, purpose, version, granted) SELECT id, 'health', '2026-12', 1 FROM users WHERE id IN (${demoIds})`).run();
});

const created = addDemo ? (await db.prepare('SELECT email FROM users WHERE email LIKE ? ORDER BY id').all(`%${DEMO_DOMAIN}`) as { email: string }[]).map((r) => r.email) : [];
await pool.end();
console.log(addDemo
  ? `${created.length} contas demo criadas, todas com a senha que você digitou:\n${created.map((e) => `  ${e}`).join('\n')}`
  : 'Banco criado com a usuária demo Bia Martins (senha de teste: stayon123).');
