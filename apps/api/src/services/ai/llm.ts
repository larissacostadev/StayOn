import { config } from '../../lib/config.js';

/**
 * One small interface over the language-model APIs the app can use, with tool calling.
 * - groq, gemini, openrouter and any 'openai-compatible' server speak the OpenAI chat format;
 * - anthropic has its own format (paid).
 * There is no automatic fallback: if the chosen provider fails or runs out of free quota, the
 * assistant says so. It never moves to another (possibly paid) service by itself.
 */

export type ToolCall = { id: string; name: string; args: Record<string, unknown> };
export type ChatMsg =
  | { role: 'user'; content: string | unknown[] } // arrays: provider-specific blocks (Anthropic documents and images)
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; id: string; name: string; content: string };
export type ToolDef = { name: string; description: string; parameters: Record<string, unknown> };
export type ChatAnswer = { text: string; toolCalls: ToolCall[]; usage: { input: number; output: number } };

export interface ChatModel {
  readonly provider: string;
  readonly model: string;
  chat(req: { system: string; messages: ChatMsg[]; tools?: ToolDef[]; maxTokens?: number }): Promise<ChatAnswer>;
}

/** The provider's free quota (or our own daily limit) is used up. */
export class AiLimitError extends Error {}

const PRESETS: Record<string, { baseUrl: string; model: string }> = {
  groq: { baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1', model: 'meta-llama/llama-3.3-70b-instruct:free' },
};

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(45_000) });
  if (res.status === 429) throw new AiLimitError('provider quota');
  if (!res.ok) throw new Error(`AI provider ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<any>;
}

class OpenAICompatible implements ChatModel {
  constructor(readonly provider: string, private baseUrl: string, private key: string, readonly model: string) {}
  async chat({ system, messages, tools, maxTokens = 700 }: Parameters<ChatModel['chat']>[0]): Promise<ChatAnswer> {
    const msgs = [{ role: 'system', content: system }, ...messages.map((m) =>
      m.role === 'tool' ? { role: 'tool', tool_call_id: m.id, content: m.content }
        : m.role === 'assistant' && m.toolCalls?.length ? { role: 'assistant', content: m.content || null, tool_calls: m.toolCalls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) }
          : { role: m.role, content: m.content })];
    const data = await post(`${this.baseUrl.replace(/\/$/, '')}/chat/completions`, { authorization: `Bearer ${this.key}` }, {
      model: this.model, max_tokens: maxTokens, temperature: 0.4, messages: msgs,
      ...(tools?.length ? { tools: tools.map((t) => ({ type: 'function', function: t })), tool_choice: 'auto' } : {}),
    });
    const m = data.choices?.[0]?.message ?? {};
    const toolCalls: ToolCall[] = (m.tool_calls ?? []).map((c: any) => {
      let args: Record<string, unknown> = {};
      try { args = c.function?.arguments ? JSON.parse(c.function.arguments) : {}; } catch { args = {}; }
      return { id: String(c.id), name: String(c.function?.name ?? ''), args };
    });
    return { text: String(m.content ?? '').trim(), toolCalls, usage: { input: data.usage?.prompt_tokens ?? 0, output: data.usage?.completion_tokens ?? 0 } };
  }
}

class Anthropic implements ChatModel {
  readonly provider = 'anthropic';
  constructor(private key: string, readonly model: string, private baseUrl = 'https://api.anthropic.com') {}
  async chat({ system, messages, tools, maxTokens = 700 }: Parameters<ChatModel['chat']>[0]): Promise<ChatAnswer> {
    // Tool results go back as a user turn; consecutive tool results share one turn.
    const out: { role: 'user' | 'assistant'; content: unknown }[] = [];
    for (const m of messages) {
      if (m.role === 'tool') {
        const block = { type: 'tool_result', tool_use_id: m.id, content: m.content };
        const last = out[out.length - 1];
        if (last?.role === 'user' && Array.isArray(last.content)) (last.content as unknown[]).push(block);
        else out.push({ role: 'user', content: [block] });
      } else if (m.role === 'assistant' && m.toolCalls?.length) {
        out.push({ role: 'assistant', content: [...(m.content ? [{ type: 'text', text: m.content }] : []), ...m.toolCalls.map((c) => ({ type: 'tool_use', id: c.id, name: c.name, input: c.args }))] });
      } else out.push({ role: m.role, content: m.content });
    }
    const data = await post(`${this.baseUrl}/v1/messages`, { 'x-api-key': this.key, 'anthropic-version': '2023-06-01' }, {
      model: this.model, max_tokens: maxTokens, system, messages: out,
      ...(tools?.length ? { tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })) } : {}),
    });
    const blocks = (data.content ?? []) as any[];
    return {
      text: blocks.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim(),
      toolCalls: blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, args: b.input ?? {} })),
      usage: { input: data.usage?.input_tokens ?? 0, output: data.usage?.output_tokens ?? 0 },
    };
  }
}

/** The model chosen in the server's .env, or null for the demo assistant (no outside service). */
export function chatModel(): ChatModel | null {
  const p = config.AI_PROVIDER ?? (config.ANTHROPIC_API_KEY ? 'anthropic' : 'demo');
  if (p === 'demo') return null;
  if (p === 'anthropic') {
    const key = config.AI_API_KEY ?? config.ANTHROPIC_API_KEY;
    if (!key) return null;
    return new Anthropic(key, config.AI_MODEL ?? config.ANTHROPIC_MODEL ?? 'claude-sonnet-5-5', config.AI_BASE_URL);
  }
  if (!config.AI_API_KEY) return null;
  const preset = PRESETS[p];
  const baseUrl = config.AI_BASE_URL ?? preset?.baseUrl;
  const model = config.AI_MODEL ?? preset?.model;
  if (!baseUrl || !model) throw new Error('AI_PROVIDER=openai-compatible precisa de AI_BASE_URL e AI_MODEL.');
  return new OpenAICompatible(p, baseUrl, config.AI_API_KEY, model);
}

/** Speech-to-text: Whisper on Groq (free tier), or any OpenAI-compatible server with AI_STT_MODEL set. */
export type Transcriber = { provider: string; transcribe(audio: Buffer, filename: string, mime: string): Promise<string> };

/** Whisper sometimes "hears" subtitle credits in silence; those are not the person speaking. */
const PHANTOM = /amara\.org|legendas? (pela|por|da comunidade)|inscreva-se|obrigad[oa] por assistir|tchau,? tchau\.?$/i;
export function cleanTranscript(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return PHANTOM.test(t) || !/[\p{L}\p{N}]/u.test(t) ? '' : t;
}

const STT_DEFAULT: Record<string, string> = { groq: 'whisper-large-v3-turbo' };

export function transcriber(): Transcriber | null {
  const p = config.AI_PROVIDER ?? 'demo';
  if (!config.AI_API_KEY || p === 'demo' || p === 'anthropic' || p === 'gemini') return null;
  const model = config.AI_STT_MODEL ?? STT_DEFAULT[p];
  const baseUrl = config.AI_BASE_URL ?? PRESETS[p]?.baseUrl;
  if (!model || !baseUrl) return null;
  const key = config.AI_API_KEY;
  return {
    provider: p,
    async transcribe(audio, filename, mime) {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array(audio)], { type: mime }), filename);
      form.append('model', model);
      form.append('language', 'pt');
      form.append('response_format', 'json');
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/audio/transcriptions`, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(45_000) });
      if (res.status === 429) throw new AiLimitError('provider quota');
      if (!res.ok) throw new Error(`STT provider ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return cleanTranscript(String(((await res.json()) as { text?: string }).text ?? ''));
    },
  };
}

/** Name shown to the app ('demo' or the provider). */
export const providerName = () => chatModel()?.provider ?? 'demo';
