import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db/index.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { userCard } from '../services/stats.js';

export const messages = Router();
type R = Record<string, any>;

function isMember(conversationId: number, userId: number) {
  return !!db.prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?').get(conversationId, userId);
}

messages.get('/conversations', (req, res) => {
  const rows = db.prepare(`SELECT c.*, cm.last_read_at FROM conversations c JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ?`).all(req.userId) as R[];
  const list = rows.map((c) => {
    const last = db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC, id DESC LIMIT 1').get(c.id) as R | undefined;
    const unread = (db.prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ? AND sender_id != ? AND created_at > COALESCE(?, \'\')').get(c.id, req.userId, c.last_read_at) as R).n;
    const others = (db.prepare('SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id != ?').all(c.id, req.userId) as R[]).map((m) => userCard(m.user_id)!);
    const other = !c.is_group ? others[0] : null;
    return {
      id: c.id, isGroup: !!c.is_group, title: c.is_group ? c.title : other?.name, subtitle: c.is_group ? `${others.length + 1} pessoas` : (other?.proTitle ?? ''),
      isPro: other?.role === 'pro', other, memberCount: others.length + 1, unread,
      last: last ? { body: last.body, mine: last.sender_id === req.userId, senderName: userCard(last.sender_id)?.name.split(' ')[0], createdAt: last.created_at } : null,
    };
  }).sort((a, b) => (b.last?.createdAt ?? '').localeCompare(a.last?.createdAt ?? ''));
  res.json(list);
});

messages.get('/unread-count', (req, res) => {
  const n = (db.prepare(`SELECT COUNT(*) AS n FROM messages m JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = ?
    WHERE m.sender_id != ? AND m.created_at > COALESCE(cm.last_read_at, '')`).get(req.userId, req.userId) as R).n;
  res.json({ unread: n });
});

/** Open (or create) a 1:1 conversation with a user. */
messages.post('/conversations/with/:userId', (req, res) => {
  const other = idParam(req, 'userId');
  if (other === req.userId) throw new HttpError(400, 'Escolha outra pessoa.');
  if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(other)) throw notFound('Pessoa');
  const existing = db.prepare(`SELECT c.id FROM conversations c WHERE c.is_group = 0 AND EXISTS (SELECT 1 FROM conversation_members WHERE conversation_id = c.id AND user_id = ?)
    AND EXISTS (SELECT 1 FROM conversation_members WHERE conversation_id = c.id AND user_id = ?)`).get(req.userId, other) as R | undefined;
  if (existing) { res.json({ id: existing.id }); return; }
  const id = Number(db.prepare('INSERT INTO conversations (title, is_group) VALUES (NULL, 0)').run().lastInsertRowid);
  db.prepare('INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?), (?, ?)').run(id, req.userId, id, other);
  res.status(201).json({ id });
});

messages.get('/conversations/:id', (req, res) => {
  const id = idParam(req);
  if (!isMember(id, req.userId)) throw forbidden();
  const c = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as R;
  const others = (db.prepare('SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id != ?').all(id, req.userId) as R[]).map((m) => userCard(m.user_id)!);
  const msgs = (db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at, id').all(id) as R[]).map((m) => ({
    id: m.id, body: m.body, createdAt: m.created_at, mine: m.sender_id === req.userId, sender: userCard(m.sender_id), attachment: parseJson(m.attachment, null),
  }));
  db.prepare(`UPDATE conversation_members SET last_read_at = datetime('now', 'localtime', '+1 minute') WHERE conversation_id = ? AND user_id = ?`).run(id, req.userId);
  res.json({ id, isGroup: !!c.is_group, title: c.is_group ? c.title : others[0]?.name, others, messages: msgs });
});

const msgSchema = z.object({
  body: z.string().trim().min(1, 'Escreva a mensagem').max(2000),
  attachment: z.object({ type: z.enum(['workout', 'link']), title: z.string(), subtitle: z.string().optional(), activityId: z.number().optional(), workoutId: z.number().optional() }).optional(),
});

messages.post('/conversations/:id/messages', (req, res) => {
  const id = idParam(req);
  if (!isMember(id, req.userId)) throw forbidden();
  const b = parse(msgSchema, req.body);
  const now = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const mid = Number(db.prepare('INSERT INTO messages (conversation_id, sender_id, body, attachment, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.userId, b.body, b.attachment ? JSON.stringify(b.attachment) : null, now).lastInsertRowid);
  const m = db.prepare('SELECT * FROM messages WHERE id = ?').get(mid) as R;
  res.status(201).json({ id: m.id, body: m.body, createdAt: m.created_at, mine: true, sender: userCard(req.userId), attachment: parseJson(m.attachment, null) });
});

messages.delete('/messages/:id', (req, res) => {
  const id = idParam(req);
  const m = db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as R | undefined;
  if (!m) throw notFound('Mensagem');
  if (m.sender_id !== req.userId) throw forbidden();
  db.prepare('DELETE FROM messages WHERE id = ?').run(id);
  res.status(204).end();
});
