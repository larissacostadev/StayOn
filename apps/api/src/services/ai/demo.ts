import { db } from '../../db/index.js';
import { today } from '../../lib/util.js';
import { fmtNum, fmtPace, userFacts } from './context.js';
import { strengthOf } from '../stats.js';
import type { AiCard, AiContext, AiProvider, AiReply } from './types.js';

type R = Record<string, any>;
const has = (s: string, ...words: string[]) => words.some((w) => s.includes(w));
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * DEMO provider: no language model. It answers a few intents with the user's real data from the
 * database, and says plainly when a question is outside what the demo knows. Swap for a real
 * provider by setting AI_PROVIDER and AI_API_KEY on the server (see services/ai/llm.ts).
 */
export class DemoProvider implements AiProvider {
  readonly name = 'demo';

  async reply(message: string, ctx: AiContext): Promise<AiReply> {
    const q = norm(message);
    const f = await userFacts(ctx.userId);
    const coach = f.coachName?.split(' ')[0] ?? 'seu profissional';

    if (has(q, 'dor', 'doi', 'machuc', 'lesao', 'lesão', 'joelho', 'tornozelo', 'lombar')) {
      return {
        provider: this.name,
        content: `Posso te dar dicas gerais, mas mudar o treino por causa de dor é com ${coach === 'seu profissional' ? 'um profissional' : `a ${coach}`}. Quer que eu abra a conversa para você mandar um recado com o que sentiu? Se a dor for forte ou não passar, procure atendimento de saúde.`,
        cards: [{ type: 'actions', items: [{ label: `Avisar ${coach === 'seu profissional' ? 'meu profissional' : `a ${coach}`}`, route: '/mensagens', kind: 'primary' }, { label: 'Agora não', kind: 'ghost' }] }],
      };
    }

    if (has(q, 'hoje', 'treino de hoje', 'o que eu treino', 'qual treino')) {
      if (!f.todaySessions.length) return { provider: this.name, content: 'Hoje não tem sessão no seu plano. Dia de descanso também conta. Se quiser se mexer, uma caminhada leve vai bem.', cards: [] };
      const items = f.todaySessions.map((s: R, i: number) => ({
        icon: s.modality === 'gym' ? 'dumbbell' : s.modality === 'swim' ? 'swim' : s.modality === 'hyrox' ? 'zap' : 'run',
        title: s.title, subtitle: `${s.est_minutes ? `~${s.est_minutes} min · ` : ''}${i + 1}º`, route: s.workout_id ? `/treino/${s.workout_id}` : '/plano-semana',
      }));
      return { provider: this.name, content: `Hoje ${f.coachName ? `a ${coach} passou` : 'seu plano tem'} ${f.todaySessions.length === 1 ? 'uma sessão' : `${f.todaySessions.length} sessões`}${f.todaySessions.length > 1 ? ', nesta ordem' : ''}:`, cards: [{ type: 'links', items }] };
    }

    if (has(q, 'forca', 'carga', 'kg', 'peso que', 'quanto peguei', 'quanto pego', 'musculacao', 'leg', 'supino', 'agachamento')) {
      const all = await strengthOf(ctx.userId);
      const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !['forca', 'carga', 'minha', 'como', 'esta', 'quanto', 'peguei', 'evolucao', 'musculacao', 'treino'].includes(w));
      const pick = all.filter((r) => words.some((w) => norm(r.name).includes(w)));
      const rows = (pick.length ? pick : all).slice(0, 5);
      if (!rows.length) return { provider: this.name, content: 'Ainda não tenho cargas suas registradas. Durante o treino, anote o kg em cada série e marque como feita: aí eu acompanho a sua evolução de força.', cards: [] };
      const kg = (v: number) => `${fmtNum(v)} kg`;
      const ups = rows.filter((r) => r.lastKg > r.firstKg);
      const recs = all.filter((r) => r.newRecord);
      let text = pick.length === 1
        ? `${rows[0].name}: ${rows[0].points.length > 1 ? `de ${kg(rows[0].firstKg)} para ${kg(rows[0].lastKg)} nos últimos meses` : `${kg(rows[0].lastKg)} na última vez`}. Seu recorde é ${kg(rows[0].recordKg)}.`
        : `Nos últimos 4 meses, ${ups.length} de ${rows.length} dos seus exercícios mais feitos subiram de carga.`;
      if (recs.length) text += ` Recorde novo na última sessão: ${recs.slice(0, 3).map((r) => `${r.name} (${kg(r.lastKg)})`).join(', ')}. 🏆`;
      text += ' Na próxima vez, o app já sugere o último peso que você pegou.';
      return {
        provider: this.name, content: text,
        cards: [
          { type: 'stats', items: rows.slice(0, 3).map((r) => ({ label: r.name.toUpperCase().slice(0, 18), value: kg(r.lastKg), delta: r.lastKg !== r.firstKg ? `${r.lastKg > r.firstKg ? '+' : '−'}${fmtNum(Math.abs(r.lastKg - r.firstKg))} kg` : undefined })) },
          { type: 'link', label: 'Ver a força no Progresso', route: '/progresso' },
        ],
      };
    }

    if (has(q, 'evolu', 'como foi', 'semana', 'mes', 'progresso', 'resumo')) {
      const diff = f.monthCount - f.prevMonthCount;
      const paceDiff = f.paceNow && f.pacePrev ? Math.round(f.pacePrev - f.paceNow) : null;
      const stats: AiCard = { type: 'stats', items: [
        { label: 'TREINOS', value: String(f.monthCount), delta: `${diff >= 0 ? '+' : ''}${diff}` },
        ...(f.latest?.body_fat_pct ? [{ label: 'GORDURA', value: `${fmtNum(f.latest.body_fat_pct)}%`, delta: f.previous?.body_fat_pct ? `${f.latest.body_fat_pct - f.previous.body_fat_pct <= 0 ? '−' : '+'}${fmtNum(Math.abs(f.latest.body_fat_pct - f.previous.body_fat_pct))} pp` : undefined }] : []),
        ...(f.paceNow ? [{ label: 'PACE', value: fmtPace(f.paceNow), delta: paceDiff ? `${paceDiff > 0 ? '−' : '+'}${Math.abs(paceDiff)} s` : undefined }] : []),
      ] };
      let text = `Neste mês você treinou ${f.monthCount} ${f.monthCount === 1 ? 'vez' : 'vezes'}, ${diff === 0 ? 'o mesmo que' : `${Math.abs(diff)} ${diff > 0 ? 'a mais' : 'a menos'} que`} no mesmo período do mês passado.`;
      if (paceDiff && paceDiff > 0) text += ` E está correndo ${paceDiff} segundos por km mais rápido.`;
      if (f.latest?.muscle_kg && f.previous?.muscle_kg) {
        const dm = f.latest.muscle_kg - f.previous.muscle_kg;
        text += ` Na balança, a massa muscular ${dm >= 0 ? 'subiu' : 'caiu'} ${fmtNum(Math.abs(dm))} kg desde a pesagem anterior.`;
      }
      return { provider: this.name, content: text, cards: [stats, { type: 'link', label: 'Ver o progresso completo', route: '/progresso' }] };
    }

    if (has(q, '10 km', '10km', 'falta', 'recorde', 'pr ', 'melhor tempo')) {
      const r = f.records;
      const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      const lines = [r.k5 && `5 km: ${fmt(r.k5.time)}`, r.k10 && `10 km: ${fmt(r.k10.time)}`, r.longest && `maior distância: ${fmtNum(r.longest.m / 1000)} km`].filter(Boolean).join(' · ');
      return { provider: this.name, content: lines ? `Seus recordes até agora: ${lines}. Para um 10 km mais rápido, a combinação que você já faz (intervalado + longão) é o caminho. Os ajustes de pace ficam com ${coach === 'seu profissional' ? 'o seu treinador' : `a ${coach}`}.` : 'Ainda não tenho corridas suas para calcular recordes. Registre a primeira e eu acompanho daqui.', cards: [] };
    }

    if (has(q, 'comer', 'refeic', 'dieta', 'antes do treino', 'pre-treino', 'pre treino', 'agua')) {
      const next = await db.prepare(`SELECT m.name, m.time, m.items FROM meals m WHERE m.user_id = ? AND NOT EXISTS (SELECT 1 FROM meal_logs l WHERE l.meal_id = m.id AND l.date = ?) ORDER BY m.time LIMIT 1`).get(ctx.userId, today()) as R | undefined;
      return { provider: this.name, content: next ? `Pelo seu plano alimentar, a próxima refeição é ${next.name.toLowerCase()} às ${next.time}: ${next.items}. Eu não monto nem troco dieta; para mudanças, fale com o seu nutricionista.` : 'Você já marcou todas as refeições de hoje. Para mudanças no plano, fale com o seu nutricionista.', cards: [{ type: 'link', label: 'Abrir meu plano alimentar', route: '/plano?tab=dieta' }] };
    }

    return {
      provider: this.name,
      content: 'Este é o modo demonstração do On: ainda sem inteligência artificial ligada. Por enquanto eu sei responder com os seus dados sobre: a sua evolução no mês, o treino de hoje, os seus recordes e a próxima refeição do plano.',
      cards: [{ type: 'actions', items: [{ label: 'Como foi a minha evolução?', kind: 'ghost' }, { label: 'Qual é o meu treino de hoje?', kind: 'ghost' }] }],
    };
  }
}
