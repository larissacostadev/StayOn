import { db } from '../../db/index.js';
import { addDays, today, weekStart } from '../../lib/util.js';
import { hasConsent } from '../consent.js';
import { dayStreak, levelOf, modalitySummary, personalRecords, strengthOf, weekSummary } from '../stats.js';
import { healthDaily } from '../../routes/health.js';
import type { ToolDef } from './llm.js';

/**
 * Read-only tools the assistant can call. Every query is bound to the signed-in person (userId comes
 * from the session, never from the model), returns only what the answer needs and never changes data.
 * Health tools only work while the person allows the use of health data.
 */
type R = Record<string, any>;
type Tool = ToolDef & { health?: boolean; run: (userId: number, args: Record<string, unknown>) => unknown };

const TYPES = ['run', 'walk', 'bike', 'gym', 'functional', 'hyrox', 'swim', 'yoga', 'other'];
const int = (v: unknown, def: number, min: number, max: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const isoDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : today());
const km = (m: number | null) => (m ? Math.round(m / 10) / 100 : null);
const paceOf = (a: R) => (a.distance_m && a.distance_m >= 500 && ['run', 'walk'].includes(a.type) ? (() => { const s = Math.round(a.duration_s * 1000 / a.distance_m); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}/km`; })() : null);
const mmss = (s: number) => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}h` : ''}${String(Math.floor((s % 3600) / 60)).padStart(Math.floor(s / 3600) ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`;

export const TOOLS: Tool[] = [
  {
    name: 'resumo_da_pessoa',
    description: 'Nome, nível, modalidade principal, meta semanal, sequência de dias ativos, como está a semana atual e quem são o personal e o nutricionista.',
    parameters: { type: 'object', properties: {} },
    run: async (u) => {
      const p = await db.prepare('SELECT display_name, focus_modality, goals, weekly_goal FROM profiles WHERE user_id = ?').get(u) as R;
      const coaches = await db.prepare(`SELECT c.kind, pr.display_name AS name FROM coaching c JOIN profiles pr ON pr.user_id = c.pro_id WHERE c.client_id = ?`).all(u) as R[];
      const w = await weekSummary(u);
      return {
        nome: p.display_name, nivel: `${(await levelOf(u)).label} (fase ${(await levelOf(u)).tier})`, modalidade_principal: p.focus_modality, objetivos: JSON.parse(p.goals || '[]'),
        meta_semanal_dias: w.goal, dias_ativos_nesta_semana: w.done, sequencia_dias: await dayStreak(u), hoje: today(),
        personal: coaches.find((c) => c.kind === 'training')?.name ?? null, nutricionista: coaches.find((c) => c.kind === 'nutrition')?.name ?? null,
      };
    },
  },
  {
    name: 'treinos_realizados',
    description: 'Lista os treinos e atividades que a pessoa registrou num período (mais recentes primeiro), com totais. Use para perguntas sobre frequência, distância, tempo ou ritmo.',
    parameters: { type: 'object', properties: { dias: { type: 'integer', description: 'Quantos dias para trás, de 1 a 120. Padrão 30.' }, tipo: { type: 'string', enum: TYPES, description: 'Filtrar por tipo (opcional).' } } },
    run: async (u, a) => {
      const dias = int(a.dias, 30, 1, 120);
      const tipo = TYPES.includes(String(a.tipo)) ? String(a.tipo) : null;
      const from = addDays(today(), -(dias - 1));
      const rows = await db.prepare(`SELECT type, title, started_at, duration_s, distance_m, calories, avg_hr, is_pr, pr_label FROM activities
        WHERE user_id = ? AND started_at >= ? ${tipo ? 'AND type = ?' : ''} ORDER BY started_at DESC LIMIT 40`).all(...(tipo ? [u, from, tipo] : [u, from])) as R[];
      return {
        periodo: { de: from, ate: today() }, total: rows.length,
        minutos: Math.round(rows.reduce((s, r) => s + r.duration_s, 0) / 60), km: km(rows.reduce((s, r) => s + (r.distance_m ?? 0), 0)),
        por_tipo: (await modalitySummary(u, from, addDays(today(), 1))).filter((m) => !tipo || m.type === tipo).map((m) => ({ tipo: m.type, quantidade: m.n, km: km(m.dist), minutos: Math.round(m.dur / 60) })),
        treinos: rows.map((r) => ({ data: r.started_at.slice(0, 10), tipo: r.type, titulo: r.title, minutos: Math.round(r.duration_s / 60), km: km(r.distance_m), ritmo: paceOf(r), kcal: r.calories, fc_media: r.avg_hr, recorde: r.is_pr ? r.pr_label : null })),
      };
    },
  },
  {
    name: 'comparar_periodos',
    description: 'Compara a semana ou o mês atual com o período anterior de mesma duração: quantidade de treinos, minutos, km e ritmo médio de corrida.',
    parameters: { type: 'object', properties: { periodo: { type: 'string', enum: ['semana', 'mes'], description: 'Padrão: mes.' } } },
    run: async (u, a) => {
      const t = today();
      const len = a.periodo === 'semana' ? 7 : 30;
      const sum = async (from: string, to: string) => {
        const r = await db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(duration_s), 0) AS s, COALESCE(SUM(distance_m), 0) AS m,
          AVG(CASE WHEN type = 'run' AND distance_m >= 3000 THEN duration_s * 1000.0 / distance_m END) AS pace FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ?`).get(u, from, to) as R;
        return { treinos: r.n, minutos: Math.round(r.s / 60), km: km(r.m), ritmo_medio_corrida: r.pace ? `${Math.floor(r.pace / 60)}:${String(Math.round(r.pace % 60)).padStart(2, '0')}/km` : null };
      };
      return { atual: { de: addDays(t, -(len - 1)), ...await sum(addDays(t, -(len - 1)), addDays(t, 1)) }, anterior: { de: addDays(t, -(2 * len - 1)), ...await sum(addDays(t, -(2 * len - 1)), addDays(t, -(len - 1))) } };
    },
  },
  {
    name: 'plano_de_treino',
    description: 'Sessões que o plano (do personal ou da própria pessoa) tem para hoje ou para a semana atual, com o que já foi feito.',
    parameters: { type: 'object', properties: { quando: { type: 'string', enum: ['hoje', 'semana'], description: 'Padrão: hoje.' } } },
    run: async (u, a) => {
      const t = today();
      const [from, to] = a.quando === 'semana' ? [weekStart(t), addDays(weekStart(t), 6)] : [t, t];
      const rows = await db.prepare(`SELECT s.date, s.title, s.modality, s.est_minutes, s.notes, s.workout_id, pr.display_name AS autor,
        (SELECT COUNT(*) FROM workout_exercises we WHERE we.workout_id = s.workout_id) AS exercicios,
        EXISTS (SELECT 1 FROM activities ac WHERE ac.user_id = s.user_id AND substr(ac.started_at, 1, 10) = s.date AND (ac.workout_id = s.workout_id OR s.workout_id IS NULL)) AS feito
        FROM plan_sessions s LEFT JOIN profiles pr ON pr.user_id = s.author_id AND s.author_id != s.user_id WHERE s.user_id = ? AND s.date BETWEEN ? AND ? ORDER BY s.date, s.id`).all(u, from, to) as R[];
      return { de: from, ate: to, sessoes: rows.map((r) => ({ data: r.date, titulo: r.title, modalidade: r.modality, minutos_estimados: r.est_minutes, exercicios: r.exercicios || null, observacao: r.notes || null, passado_por: r.autor ?? null, feito: !!r.feito, treino_id: r.workout_id })) };
    },
  },
  {
    name: 'recordes_pessoais',
    description: 'Melhores tempos estimados de corrida (1 km, 5 km, 10 km, meia maratona) e a maior distância já corrida.',
    parameters: { type: 'object', properties: {} },
    run: async (u) => {
      const r = await personalRecords(u);
      const f = (x: { time: number; date: string } | null) => (x ? { tempo: mmss(x.time), data: x.date } : null);
      return { km1: f(r.k1), km5: f(r.k5), km10: f(r.k10), meia: f(r.half), maior_distancia: r.longest ? { km: km(r.longest.m), data: r.longest.date } : null };
    },
  },
  {
    name: 'forca_musculacao',
    description: 'Evolução de força na musculação: para cada exercício feito com carga no período, a maior carga da primeira e da última semana, o recorde, se a última sessão bateu recorde e quantas sessões teve. Use para perguntas sobre carga, peso, força ou evolução nos exercícios.',
    parameters: { type: 'object', properties: { dias: { type: 'integer', description: 'Período em dias, de 14 a 365. Padrão 120.' }, exercicio: { type: 'string', description: 'Parte do nome de um exercício, para filtrar (ex.: "leg press").' } } },
    run: async (u, a) => {
      const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const f = typeof a.exercicio === 'string' && a.exercicio.trim() ? norm(a.exercicio.trim()) : null;
      const rows = (await strengthOf(u, int(a.dias, 120, 14, 365))).filter((r) => !f || norm(r.name).includes(f)).slice(0, 15);
      return rows.map((r) => ({ exercicio: r.name, grupo: r.muscleGroup, sessoes: r.sessions, primeira_semana_kg: r.firstKg, ultima_semana_kg: r.lastKg,
        variacao_kg: Math.round((r.lastKg - r.firstKg) * 10) / 10, recorde_kg: r.recordKg, recorde_anterior_kg: r.prevBestKg, bateu_recorde_na_ultima: r.newRecord, ultima_vez: r.lastDate }));
    },
  },
  {
    name: 'medidas_corporais',
    description: 'Últimas medidas registradas (peso, gordura, massa muscular, circunferências), da mais recente para a mais antiga.',
    health: true,
    parameters: { type: 'object', properties: { quantas: { type: 'integer', description: 'De 1 a 12. Padrão 4.' } } },
    run: async (u, a) => (await db.prepare(`SELECT date AS data, source AS origem, weight_kg AS peso_kg, body_fat_pct AS gordura_pct, muscle_kg AS massa_muscular_kg, water_pct AS agua_pct,
      waist_cm AS cintura_cm, hip_cm AS quadril_cm, arm_cm AS braco_cm, thigh_cm AS coxa_cm, visceral_fat AS gordura_visceral FROM measurements WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT ?`).all(u, int(a.quantas, 4, 1, 12)) as R[])
      .map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v != null))),
  },
  {
    name: 'alimentacao_do_dia',
    description: 'Plano alimentar de um dia: refeições com horário e itens, quais foram marcadas como feitas, metas de calorias e macros, e água bebida.',
    health: true,
    parameters: { type: 'object', properties: { data: { type: 'string', description: 'AAAA-MM-DD. Padrão: hoje.' } } },
    run: async (u, a) => {
      const d = isoDate(a.data);
      const meals = await db.prepare(`SELECT m.time, m.name, m.items, m.kcal, m.protein_g, l.free, l.free_note, l.meal_id IS NOT NULL AS feita FROM meals m
        LEFT JOIN meal_logs l ON l.meal_id = m.id AND l.date = ? WHERE m.user_id = ? ORDER BY m.time`).all(d, u) as R[];
      const tg = await db.prepare('SELECT kcal, protein_g, carbs_g, fat_g, water_ml, free_meals FROM nutrition_targets WHERE user_id = ?').get(u) as R | undefined;
      const water = (await db.prepare('SELECT COALESCE(SUM(ml), 0) AS ml FROM water_logs WHERE user_id = ? AND date = ?').get(u, d) as R).ml;
      return {
        data: d, metas: tg ? { kcal: tg.kcal, proteina_g: tg.protein_g, carboidrato_g: tg.carbs_g, gordura_g: tg.fat_g, agua_ml: tg.water_ml, refeicoes_livres_por_semana: tg.free_meals } : null,
        agua_ml: water, refeicoes: meals.map((m) => ({ horario: m.time, nome: m.name, itens: m.items, kcal: m.kcal, proteina_g: m.protein_g, feita: !!m.feita, refeicao_livre: m.free ? (m.free_note || true) : undefined })),
      };
    },
  },
  {
    name: 'dados_do_relogio',
    description: 'Totais por dia vindos do Apple Saúde ou Health Connect (relógio, pulseira, celular): passos, calorias ativas, sono em minutos, frequência cardíaca de repouso e distância. Vazio se nada estiver conectado.',
    health: true,
    parameters: { type: 'object', properties: { dias: { type: 'integer', description: 'De 1 a 31. Padrão 7.' } } },
    run: async (u, a) => {
      const has = await db.prepare('SELECT 1 FROM health_samples WHERE user_id = ? LIMIT 1').get(u);
      return has ? { dias: await healthDaily(u, int(a.dias, 7, 1, 31)) } : { conectado: false, aviso: 'Nenhum dado de relógio ou app de saúde recebido ainda.' };
    },
  },
];

/** Tool list offered to the model for this person (health tools only with consent). */
export async function toolsFor(userId: number): Promise<Tool[]> {
  const health = await hasConsent(userId, 'health');
  return TOOLS.filter((t) => !t.health || health);
}

/** Runs a call from the model. Unknown tools and failures come back as an error text the model can read. */
export async function runTool(userId: number, name: string, args: Record<string, unknown>): Promise<string> {
  const t = (await toolsFor(userId)).find((x) => x.name === name);
  if (!t) return JSON.stringify({ erro: `Ferramenta indisponível: ${name}` });
  try { return JSON.stringify(await t.run(userId, args ?? {})).slice(0, 12_000); } catch (e) { console.error(e); return JSON.stringify({ erro: 'Não consegui ler esses dados agora.' }); }
}
