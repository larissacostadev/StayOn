import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db/index.js';
import { HttpError, parse } from '../lib/http.js';
import { assistantReply, checkLimits, requireAiConsent, usageToday, usesOutsideAi } from '../services/ai/agent.js';
import { providerName } from '../services/ai/llm.js';
import { hasConsent } from '../services/consent.js';

export const ai = Router();
type R = Record<string, any>;

function conversationOf(userId: number): number {
  const row = db.prepare('SELECT id FROM ai_conversations WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId) as R | undefined;
  if (row) return row.id;
  return Number(db.prepare('INSERT INTO ai_conversations (user_id) VALUES (?)').run(userId).lastInsertRowid);
}

const msgDto = (m: R) => ({ id: m.id, role: m.role, content: m.content, cards: parseJson(m.cards, []), provider: m.provider, createdAt: m.created_at });

ai.get('/ai/conversation', (req, res) => {
  const id = conversationOf(req.userId);
  const msgs = (db.prepare('SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY id').all(id) as R[]).map(msgDto);
  const outside = usesOutsideAi();
  res.json({ id, provider: providerName(), needsConsent: outside && !hasConsent(req.userId, 'ai'), usage: outside ? usageToday(req.userId) : null, messages: msgs });
});

ai.delete('/ai/conversation', (req, res) => {
  db.prepare('DELETE FROM ai_conversations WHERE user_id = ?').run(req.userId);
  res.status(204).end();
});

ai.post('/ai/messages', async (req, res) => {
  const b = parse(z.object({ content: z.string().trim().min(1, 'Escreva a pergunta').max(1000) }), req.body);
  // Checked before saving the question: a blocked question is not kept.
  if (usesOutsideAi()) { requireAiConsent(req.userId); checkLimits(req.userId); }
  const id = conversationOf(req.userId);
  const history = (db.prepare('SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY id').all(id) as { role: 'user' | 'assistant'; content: string }[]);
  const userMsg = Number(db.prepare(`INSERT INTO ai_messages (conversation_id, role, content, provider) VALUES (?, 'user', ?, 'user')`).run(id, b.content).lastInsertRowid);
  let reply;
  try {
    reply = await assistantReply(req.userId, b.content, history);
  } catch (e) {
    if (e instanceof HttpError) throw new HttpError(e.status, e.message, { userMessageId: userMsg }, e.code);
    console.error(e);
    throw new HttpError(502, 'O assistente não conseguiu responder agora. Tente de novo em instantes.', { userMessageId: userMsg }, 'ai_error');
  }
  const aid = Number(db.prepare(`INSERT INTO ai_messages (conversation_id, role, content, cards, provider) VALUES (?, 'assistant', ?, ?, ?)`).run(id, reply.content, JSON.stringify(reply.cards), reply.provider).lastInsertRowid);
  res.status(201).json({
    user: msgDto(db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(userMsg) as R),
    assistant: msgDto(db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(aid) as R),
  });
});
