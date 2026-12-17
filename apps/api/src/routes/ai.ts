import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db/index.js';
import { HttpError, parse } from '../lib/http.js';
import { AnthropicProvider } from '../services/ai/anthropic.js';
import { DemoProvider } from '../services/ai/demo.js';
import type { AiProvider } from '../services/ai/types.js';

export const ai = Router();
type R = Record<string, any>;

function provider(): AiProvider {
  if ((process.env.AI_PROVIDER ?? '').toLowerCase() === 'anthropic' && process.env.ANTHROPIC_API_KEY) return new AnthropicProvider(process.env.ANTHROPIC_API_KEY);
  return new DemoProvider();
}

function conversationOf(userId: number): number {
  const row = db.prepare('SELECT id FROM ai_conversations WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId) as R | undefined;
  if (row) return row.id;
  return Number(db.prepare('INSERT INTO ai_conversations (user_id) VALUES (?)').run(userId).lastInsertRowid);
}

const msgDto = (m: R) => ({ id: m.id, role: m.role, content: m.content, cards: parseJson(m.cards, []), provider: m.provider, createdAt: m.created_at });

ai.get('/ai/conversation', (req, res) => {
  const id = conversationOf(req.userId);
  const msgs = (db.prepare('SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY id').all(id) as R[]).map(msgDto);
  res.json({ id, provider: provider().name, messages: msgs });
});

ai.delete('/ai/conversation', (req, res) => {
  db.prepare('DELETE FROM ai_conversations WHERE user_id = ?').run(req.userId);
  res.status(204).end();
});

ai.post('/ai/messages', async (req, res) => {
  const b = parse(z.object({ content: z.string().trim().min(1, 'Escreva a pergunta').max(1000) }), req.body);
  const id = conversationOf(req.userId);
  const history = (db.prepare('SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY id').all(id) as { role: 'user' | 'assistant'; content: string }[]);
  const userMsg = Number(db.prepare(`INSERT INTO ai_messages (conversation_id, role, content, provider) VALUES (?, 'user', ?, 'user')`).run(id, b.content).lastInsertRowid);
  let reply;
  try {
    reply = await provider().reply(b.content, { userId: req.userId, history });
  } catch (e) {
    console.error(e);
    throw new HttpError(502, 'O assistente não conseguiu responder agora. Tente de novo em instantes.', { userMessageId: userMsg });
  }
  const aid = Number(db.prepare(`INSERT INTO ai_messages (conversation_id, role, content, cards, provider) VALUES (?, 'assistant', ?, ?, ?)`).run(id, reply.content, JSON.stringify(reply.cards), reply.provider).lastInsertRowid);
  res.status(201).json({
    user: msgDto(db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(userMsg) as R),
    assistant: msgDto(db.prepare('SELECT * FROM ai_messages WHERE id = ?').get(aid) as R),
  });
});
