import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db/index.js';
import { HttpError, parse } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { audioUpload } from '../lib/upload.js';
import { assistantReply, checkLimits, guarded, requireAiConsent, usageToday, usesOutsideAi } from '../services/ai/agent.js';
import { providerName, transcriber } from '../services/ai/llm.js';
import { hasConsent } from '../services/consent.js';

export const ai = Router();
type R = Record<string, any>;

async function conversationOf(userId: number): Promise<number> {
  const row = await db.prepare('SELECT id FROM ai_conversations WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId) as R | undefined;
  if (row) return row.id;
  return Number((await db.prepare('INSERT INTO ai_conversations (user_id) VALUES (?)').run(userId)).lastInsertRowid);
}

const msgDto = (m: R) => ({ id: m.id, role: m.role, content: m.content, cards: parseJson(m.cards, []), provider: m.provider, createdAt: m.created_at });

ai.get('/ai/conversation', async (req, res) => {
  const id = await conversationOf(req.userId);
  const msgs = (await db.prepare('SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY id').all(id) as R[]).map(msgDto);
  const outside = usesOutsideAi();
  res.json({ id, provider: providerName(), voice: transcriber() !== null, needsConsent: outside && !await hasConsent(req.userId, 'ai'), usage: outside ? await usageToday(req.userId) : null, messages: msgs });
});

ai.delete('/ai/conversation', async (req, res) => {
  await db.prepare('DELETE FROM ai_conversations WHERE user_id = ?').run(req.userId);
  res.status(204).end();
});

ai.post('/ai/messages', async (req, res) => {
  const b = parse(z.object({ content: z.string().trim().min(1, 'Escreva a pergunta').max(1000), voice: z.boolean().optional() }), req.body);
  // Checked before saving the question: a blocked question is not kept.
  if (usesOutsideAi()) { await requireAiConsent(req.userId); await checkLimits(req.userId); }
  const id = await conversationOf(req.userId);
  const history = (await db.prepare('SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY id').all(id) as { role: 'user' | 'assistant'; content: string }[]);
  const userMsg = Number((await db.prepare(`INSERT INTO ai_messages (conversation_id, role, content, provider) VALUES (?, 'user', ?, 'user')`).run(id, b.content)).lastInsertRowid);
  let reply;
  try {
    reply = await assistantReply(req.userId, b.content, history, b.voice === true);
  } catch (e) {
    if (e instanceof HttpError) throw new HttpError(e.status, e.message, { userMessageId: userMsg }, e.code);
    console.error(e);
    throw new HttpError(502, 'O assistente não conseguiu responder agora. Tente de novo em instantes.', { userMessageId: userMsg }, 'ai_error');
  }
  const aid = Number((await db.prepare(`INSERT INTO ai_messages (conversation_id, role, content, cards, provider) VALUES (?, 'assistant', ?, ?, ?)`).run(id, reply.content, JSON.stringify(reply.cards), reply.provider)).lastInsertRowid);
  res.status(201).json({
    user: msgDto(await db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(userMsg) as R),
    assistant: msgDto(await db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(aid) as R),
  });
});

// Voice: one clip in, its text out. The audio stays in memory and is dropped after the answer.
const voiceLimit = rateLimit({ name: 'voice', windowMs: 60_000, max: 20, key: (req) => String(req.userId) });

ai.post('/ai/transcribe', voiceLimit, audioUpload('audio'), async (req, res) => {
  const stt = transcriber();
  if (!stt) throw new HttpError(501, 'A voz precisa do assistente com IA ligado no servidor.', undefined, 'voice_off');
  await requireAiConsent(req.userId);
  await checkLimits(req.userId);
  const f = req.file!;
  const text = await guarded(async () => await stt.transcribe(f.buffer, f.originalname, f.mimetype));
  res.json({ text: text.slice(0, 1000) });
});
