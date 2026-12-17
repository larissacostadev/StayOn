import { fmtNum, fmtPace, userFacts } from './context.js';
import type { AiContext, AiProvider, AiReply } from './types.js';

/**
 * Real model via the Anthropic Messages API. Enabled only when the server has
 * ANTHROPIC_API_KEY set (in apps/api/.env). The key never goes to the mobile app.
 * Not exercised in this MVP build: there were no credentials available.
 */
export class AnthropicProvider implements AiProvider {
  readonly name = 'anthropic';
  constructor(private apiKey: string, private model = process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-5-5') {}

  async reply(message: string, ctx: AiContext): Promise<AiReply> {
    const f = userFacts(ctx.userId);
    const system = [
      'Você é o On, assistente do app StayOn. Responda em português do Brasil, curto e direto, com tom parceiro.',
      'Você NUNCA prescreve nem altera treino ou dieta: isso é do personal ou do nutricionista. Para dor ou lesão, recomende falar com o profissional e, se for forte, procurar atendimento de saúde.',
      `Dados da pessoa: nome ${f.name}; nível ${f.level}; treinos neste mês ${f.monthCount} (mês anterior no mesmo período ${f.prevMonthCount});`,
      `pace médio 30 dias ${fmtPace(f.paceNow)}/km (30 dias antes ${fmtPace(f.pacePrev)}/km); sequência ${f.streak} dias;`,
      f.latest ? `última pesagem ${f.latest.date}: ${fmtNum(f.latest.weight_kg)} kg, gordura ${fmtNum(f.latest.body_fat_pct ?? 0)}%, massa muscular ${fmtNum(f.latest.muscle_kg ?? 0)} kg;` : '',
      `sessões de hoje: ${f.todaySessions.map((s) => s.title).join(', ') || 'nenhuma'}; profissional: ${f.coachName ?? 'nenhum'}.`,
    ].join(' ');
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': this.apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: this.model, max_tokens: 600, system, messages: [...ctx.history.slice(-10), { role: 'user', content: message }] }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
    const data = (await res.json()) as { content: { type: string; text?: string }[] };
    const text = data.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    return { content: text, cards: [], provider: this.name };
  }
}
