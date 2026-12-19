import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { db } from '../../db/index.js';
import { API_ROOT } from '../../db/paths.js';
import { HttpError } from '../../lib/http.js';
import { uploadBytes } from '../../lib/upload.js';
import { addDays, today } from '../../lib/util.js';
import { levelOf } from '../stats.js';
import { fmtNum } from './context.js';
import { hasConsent } from '../consent.js';
import { askModel } from './agent.js';
import { chatModel } from './llm.js';

type R = Record<string, any>;
const first = (n: string) => n.split(' ')[0];
const br = (d: string) => d.slice(0, 10).split('-').reverse().slice(0, 2).join('/');
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const has = (s: string, ...w: string[]) => w.some((x) => s.includes(x));
const TYPE: Record<string, string> = { gym: 'musculação', run: 'corrida', bike: 'pedal', strength: 'musculação', walk: 'caminhada', swim: 'natação', yoga: 'yoga', other: 'treino' };

/** Everything the app knows about one client, as seen by their professional: the base for summaries and answers. */
export async function clientReport(clientId: number, proId: number) {
  const t = today();
  const p = await db.prepare('SELECT display_name FROM profiles WHERE user_id = ?').get(clientId) as R;
  const acts = await db.prepare('SELECT type, title, started_at, duration_s, distance_m, completion FROM activities WHERE user_id = ? AND started_at >= ? ORDER BY started_at DESC').all(clientId, addDays(t, -13)) as R[];
  const prevActs = (await db.prepare('SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ?').get(clientId, addDays(t, -27), addDays(t, -13)) as R).n as number;
  const last = (await db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(clientId) as R).d as string | null;
  const partial = acts.filter((a) => { try { const c = JSON.parse(a.completion ?? 'null'); return c && c.done < c.total; } catch { return false; } }).length;
  const mealsPerDay = (await db.prepare('SELECT COUNT(*) AS n FROM meals WHERE user_id = ?').get(clientId) as R).n as number;
  const logs = await db.prepare('SELECT date, free, free_note, photo_url FROM meal_logs WHERE user_id = ? AND date >= ? AND date <= ?').all(clientId, addDays(t, -6), t) as R[];
  const planned = mealsPerDay * 7;
  const water = await db.prepare('SELECT date, SUM(ml) AS ml FROM water_logs WHERE user_id = ? AND date >= ? GROUP BY date').all(clientId, addDays(t, -6)) as R[];
  const waterTarget = ((await db.prepare('SELECT water_ml FROM nutrition_targets WHERE user_id = ?').get(clientId) as R | undefined)?.water_ml as number | undefined) ?? 2500;
  const ms = await db.prepare('SELECT * FROM measurements WHERE user_id = ? ORDER BY date').all(clientId) as R[];
  const files = await db.prepare('SELECT name, kind, summary, created_at FROM client_files WHERE client_id = ? AND pro_id = ? ORDER BY created_at DESC').all(clientId, proId) as R[];
  const next = await db.prepare(`SELECT starts_at, mode FROM consultations WHERE client_id = ? AND pro_id = ? AND status = 'scheduled' AND starts_at >= ? ORDER BY starts_at LIMIT 1`).get(clientId, proId, `${t}T00:00`) as R | undefined;
  return {
    name: p.display_name as string, level: await levelOf(clientId), today: t,
    training: {
      last14: acts.length, prev14: prevActs, lastDate: last, daysSince: last ? Math.round((Date.parse(t) - Date.parse(last)) / 864e5) : null, partial,
      byType: Object.entries(acts.reduce<Record<string, number>>((a, x) => ({ ...a, [x.type]: (a[x.type] ?? 0) + 1 }), {})).map(([k, n]) => `${n} de ${TYPE[k] ?? k}`),
      km: acts.reduce((a, x) => a + (x.distance_m ?? 0), 0) / 1000, minutes: Math.round(acts.reduce((a, x) => a + (x.duration_s ?? 0), 0) / 60),
      recent: acts.slice(0, 4).map((a) => `${br(a.started_at)} ${a.title}`),
    },
    diet: {
      mealsPerDay, planned, done: logs.length, free: logs.filter((l) => l.free).map((l) => ({ date: l.date as string, note: (l.free_note as string | null) ?? '' })),
      photos: logs.filter((l) => l.photo_url).length, waterAvg: water.length ? Math.round(water.reduce((a, w) => a + w.ml, 0) / 7) : 0, waterTarget,
    },
    body: { first: ms[0] ?? null, latest: ms[ms.length - 1] ?? null, count: ms.length },
    files, next,
  };
}
type Report = Awaited<ReturnType<typeof clientReport>>;

const delta = (a: number | null | undefined, b: number | null | undefined, unit: string) => (a != null && b != null ? `${fmtNum(b)} ${unit} (${b - a > 0 ? '+' : ''}${fmtNum(b - a)} ${unit})` : b != null ? `${fmtNum(b)} ${unit}` : null);

function trainingText(r: Report) {
  const n = first(r.name), tr = r.training;
  if (!tr.last14) return `${n} não registrou treinos nas últimas duas semanas${tr.lastDate ? ` (o último foi em ${br(tr.lastDate)})` : ''}. Vale um recado para entender o que está pegando.`;
  const trend = tr.last14 === tr.prev14 ? 'o mesmo ritmo das duas semanas anteriores' : `contra ${tr.prev14} nas duas semanas anteriores`;
  return [
    `Treinos: ${tr.last14} nos últimos 14 dias, ${trend}: ${tr.byType.join(', ')}.`,
    `Foram ${tr.minutes} minutos${tr.km >= 1 ? ` e ${fmtNum(tr.km)} km` : ''}.`,
    tr.partial ? `${tr.partial} ${tr.partial === 1 ? 'treino foi concluído' : 'treinos foram concluídos'} sem todos os exercícios.` : '',
    tr.daysSince != null && tr.daysSince >= 4 ? `Está há ${tr.daysSince} dias sem treinar.` : tr.daysSince === 0 ? 'Treinou hoje.' : '',
  ].filter(Boolean).join(' ');
}
function dietText(r: Report) {
  const d = r.diet, n = first(r.name);
  if (!d.mealsPerDay) return `${n} ainda não tem refeições no plano.`;
  const pct = Math.round((d.done / Math.max(1, d.planned)) * 100);
  return [
    `Alimentação: marcou ${d.done} de ${d.planned} refeições do plano na semana (${pct}%).`,
    d.free.length ? `Usou ${d.free.length} ${d.free.length === 1 ? 'refeição livre' : 'refeições livres'}${d.free[0].note ? ` (${d.free.map((f) => `${br(f.date)}: ${f.note || 'sem descrição'}`).join('; ')})` : ''}.` : 'Nenhuma refeição livre na semana.',
    d.photos ? `Mandou foto do prato ${d.photos} ${d.photos === 1 ? 'vez' : 'vezes'}.` : '',
    d.waterAvg ? `Água: média de ${fmtNum(d.waterAvg / 1000)} L por dia (meta ${fmtNum(d.waterTarget / 1000)} L).` : '',
  ].filter(Boolean).join(' ');
}
function bodyText(r: Report) {
  const { first: a, latest: b, count } = r.body;
  if (!b) return `Ainda não há medidas registradas de ${first(r.name)}.`;
  const parts = [delta(a?.weight_kg, b.weight_kg, 'kg') && `peso ${delta(a?.weight_kg, b.weight_kg, 'kg')}`, delta(a?.body_fat_pct, b.body_fat_pct, '%') && `gordura ${delta(a?.body_fat_pct, b.body_fat_pct, '%')}`,
    delta(a?.muscle_kg, b.muscle_kg, 'kg') && `massa muscular ${delta(a?.muscle_kg, b.muscle_kg, 'kg')}`, delta(a?.waist_cm, b.waist_cm, 'cm') && `cintura ${delta(a?.waist_cm, b.waist_cm, 'cm')}`,
    delta(a?.hip_cm, b.hip_cm, 'cm') && `quadril ${delta(a?.hip_cm, b.hip_cm, 'cm')}`].filter(Boolean);
  return `Medidas: ${count} registros${a && count > 1 ? ` desde ${br(a.date)}` : ''}; na última (${br(b.date)}): ${parts.join(', ')}.`;
}
function filesText(r: Report) {
  if (!r.files.length) return 'Ainda não há anexos. Envie exames ou laudos para eu resumir.';
  return `Anexos: ${r.files.slice(0, 3).map((f) => `${f.name} (${br(f.created_at)}): ${f.summary}`).join(' ')}`;
}

/** Context block for a real model. */
export function reportText(r: Report) {
  return [`Cliente: ${r.name}; ${r.level.label}, fase ${r.level.tier}. Hoje: ${r.today}.`, trainingText(r), dietText(r), bodyText(r), filesText(r),
    r.next ? `Próxima consulta: ${br(r.next.starts_at)} às ${r.next.starts_at.slice(11, 16)} (${r.next.mode}).` : 'Sem consulta marcada.'].join('\n');
}

/** Demo answers (no language model): picks the part of the report the question is about. */
export function demoAnswer(question: string, r: Report): string {
  const q = norm(question), n = first(r.name);
  if (has(q, 'exame', 'anexo', 'laudo', 'arquivo', 'bioimped', 'resumo')) return filesText(r);
  if (has(q, 'diet', 'aliment', 'refei', 'comend', 'comida', 'agua', 'livre')) return dietText(r);
  if (has(q, 'trein', 'corr', 'muscula', 'pedal', 'academia')) return trainingText(r);
  if (has(q, 'peso', 'medida', 'gordura', 'cintura', 'quadril', 'massa', 'evolu', 'circunfer')) return bodyText(r);
  const tr = r.training, okTrain = tr.last14 >= 6, okDiet = r.diet.planned ? r.diet.done / r.diet.planned >= 0.7 : null;
  const head = okTrain && okDiet !== false ? `${n} está indo bem.` : !tr.last14 ? `${n} precisa de atenção.` : `${n} está no caminho, com alguns pontos para ajustar.`;
  return [head, trainingText(r), r.diet.mealsPerDay ? dietText(r) : '', bodyText(r), r.files.length ? `Último anexo: ${r.files[0].name}. ${r.files[0].summary}` : '',
    r.next ? `A próxima consulta é em ${br(r.next.starts_at)} às ${r.next.starts_at.slice(11, 16)}: bom momento para revisar o plano.` : 'Não há consulta marcada: se quiser revisar o plano, marque uma.'].filter(Boolean).join('\n\n');
}

const SYSTEM = 'Você é o On, assistente do app StayOn para profissionais (personal trainers e nutricionistas). Responda em português do Brasil, curto, objetivo e baseado só nos dados abaixo. Não faça diagnóstico médico; aponte o que merece atenção e sugira conversar com o cliente ou um médico quando fizer sentido.';

/**
 * The professional's question about a client. The client's data only goes to an outside AI service
 * if the client allowed it (consent 'ai'); otherwise the answer is built here, from the same report.
 */
export async function askAboutClient(question: string, r: Report, history: { role: 'user' | 'assistant'; content: string }[], ids: { clientId: number; proId: number }): Promise<{ content: string; provider: string }> {
  const model = chatModel();
  if (!model) return { content: demoAnswer(question, r), provider: 'demo' };
  if (!await hasConsent(ids.clientId, 'ai')) return { content: `${demoAnswer(question, r)}\n\n(${first(r.name)} não autorizou o uso de IA externa com os dados dela, então esta resposta foi montada pelo próprio app.)`, provider: 'local' };
  const content = await askModel(model, ids.proId, `${SYSTEM}\n\nDados do cliente:\n${reportText(r)}`, [...history.slice(-10), { role: 'user', content: question }]);
  return { content, provider: model.provider };
}

/** Summary of an attachment. With the model on, it reads the file itself (PDF or image); the demo describes what the app knows. */
export async function summarizeFile(f: { name: string; kind: string; note: string; url: string; mime: string; createdAt: string }, clientId: number, proId: number): Promise<{ summary: string; provider: string }> {
  const name = (await db.prepare('SELECT display_name FROM profiles WHERE user_id = ?').get(clientId) as R).display_name as string;
  const readable = f.mime === 'application/pdf' || ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(f.mime);
  const model = chatModel();
  // Reading the file itself needs a model that takes PDFs and images (Anthropic) and the client's consent.
  if (model?.provider === 'anthropic' && readable && await hasConsent(clientId, 'ai')) {
    const bytes = f.url.startsWith('/uploads/') ? await uploadBytes(f.url) : readFileSync(join(API_ROOT, f.url));
    if (!bytes) throw new HttpError(404, 'Arquivo não encontrado.');
    const data = bytes.toString('base64');
    const block = f.mime === 'application/pdf' ? { type: 'document', source: { type: 'base64', media_type: f.mime, data } } : { type: 'image', source: { type: 'base64', media_type: f.mime, data } };
    const summary = await askModel(model, proId, SYSTEM, [{ role: 'user', content: [block, { type: 'text', text: `Anexo "${f.name}" (${f.kind}) de ${name}.${f.note ? ` Nota do profissional: ${f.note}.` : ''} Resuma em até 5 frases: principais resultados, o que está fora da referência e pontos de atenção para treino e dieta.` }] }], 500);
    return { summary, provider: 'anthropic' };
  }
  const m = await db.prepare('SELECT * FROM measurements WHERE user_id = ? AND date <= ? ORDER BY date DESC LIMIT 1').get(clientId, f.createdAt.slice(0, 10)) as R | undefined;
  const kindLine = f.kind === 'bioimpedancia' && m
    ? `Bioimpedância de ${first(name)}. Pelas medidas do app em ${br(m.date)}: ${[m.weight_kg && `peso ${fmtNum(m.weight_kg)} kg`, m.body_fat_pct && `gordura ${fmtNum(m.body_fat_pct)}%`, m.muscle_kg && `massa muscular ${fmtNum(m.muscle_kg)} kg`, m.water_pct && `água ${fmtNum(m.water_pct)}%`].filter(Boolean).join(', ')}.`
    : `${{ exame: 'Exame', bioimpedancia: 'Bioimpedância', avaliacao: 'Avaliação física', outro: 'Documento' }[f.kind] ?? 'Documento'} de ${first(name)} anexado em ${br(f.createdAt)}.`;
  return { summary: [kindLine, f.note ? `Nota: ${f.note}.` : '', model ? 'A IA não leu o arquivo (o serviço de IA escolhido não lê PDFs e imagens ou a pessoa não autorizou): o resumo usa os dados do app.' : 'Modo demonstração: a IA ainda não lê o conteúdo do arquivo. Com a IA ligada no servidor, o resumo sai do próprio documento.'].filter(Boolean).join(' '), provider: 'demo' };
}
