import { Router } from 'express';
import { db } from '../db/index.js';
import { HttpError, idParam, notFound } from '../lib/http.js';
import { addDays, today, weekStart } from '../lib/util.js';
import { activityDto, postDto } from '../services/serialize.js';
import { achievementsOf, followCounts, modalitySummary, personalRecords, userCard, weekStreak, weekSummary } from '../services/stats.js';

export const users = Router();
type R = Record<string, any>;

/** People you follow who trained today (with weekly ring), shown at the top of Início. */
users.get('/today-on', (req, res) => {
  const t = today();
  const ids = (db.prepare(`SELECT following_id AS id FROM follows WHERE follower_id = ?`).all(req.userId) as R[]).map((r) => r.id as number);
  const list = ids.map((id) => {
    const card = userCard(id)!;
    const w = weekSummary(id);
    const onToday = !!db.prepare(`SELECT 1 FROM activities WHERE user_id = ? AND substr(started_at, 1, 10) = ?`).get(id, t);
    return { ...card, weekFrac: Math.min(1, w.done / Math.max(1, w.goal)), onToday };
  }).sort((a, b) => Number(b.onToday) - Number(a.onToday) || b.weekFrac - a.weekFrac);
  res.json(list);
});

users.get('/users', (req, res) => {
  const q = `%${String(req.query.q ?? '').trim()}%`;
  const rows = db.prepare(`SELECT user_id AS id FROM profiles WHERE (display_name LIKE ? OR username LIKE ?) AND user_id != ? LIMIT 20`).all(q, q, req.userId) as R[];
  res.json(rows.map((r) => userCard(r.id)));
});

users.get('/users/:id', (req, res) => {
  const id = idParam(req);
  const p = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(id) as R | undefined;
  if (!p) throw notFound('Perfil');
  const isFollowing = !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(req.userId, id);
  const mutual = db.prepare(`SELECT f.follower_id AS id FROM follows f WHERE f.following_id = ? AND f.follower_id IN (SELECT following_id FROM follows WHERE follower_id = ?) AND f.follower_id != ? LIMIT 3`).all(id, req.userId, req.userId) as R[];
  const mutualCount = (db.prepare(`SELECT COUNT(*) AS n FROM follows f WHERE f.following_id = ? AND f.follower_id IN (SELECT following_id FROM follows WHERE follower_id = ?) AND f.follower_id != ?`).get(id, req.userId, req.userId) as R).n;
  res.json({
    ...userCard(id), bio: p.bio, city: p.city, modalities: JSON.parse(p.modalities || '[]'), counts: followCounts(id), isFollowing, isMe: id === req.userId,
    mutual: mutual.map((m) => userCard(m.id)), mutualCount, private: p.privacy === 'followers' && !isFollowing && id !== req.userId,
  });
});

users.post('/users/:id/follow', (req, res) => {
  const id = idParam(req);
  if (id === req.userId) throw new HttpError(400, 'Você não pode seguir você mesma.');
  if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(id)) throw notFound('Perfil');
  db.prepare('INSERT OR IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)').run(req.userId, id);
  res.json({ isFollowing: true, counts: followCounts(id) });
});

users.delete('/users/:id/follow', (req, res) => {
  const id = idParam(req);
  db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(req.userId, id);
  res.json({ isFollowing: false, counts: followCounts(id) });
});

/** Activities tab: the person's posts (activity posts first). */
users.get('/users/:id/posts', (req, res) => {
  const id = idParam(req);
  if (!canSee(id, req.userId)) { res.json([]); return; }
  const rows = db.prepare(`SELECT p.* FROM posts p WHERE p.user_id = ? AND (p.user_id = ? OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers')
    ORDER BY p.created_at DESC LIMIT 30`).all(id, req.userId) as R[];
  res.json(rows.map((p) => postDto(p, req.userId)));
});

users.get('/users/:id/media', (req, res) => {
  if (!canSee(idParam(req), req.userId)) { res.json([]); return; }
  const rows = db.prepare(`SELECT m.id, m.url, m.type, m.post_id AS postId FROM post_media m JOIN posts p ON p.id = m.post_id WHERE p.user_id = ? ORDER BY p.created_at DESC, m.position`).all(idParam(req));
  res.json(rows);
});

/** "Mais" tab: week by modality, week streak, trophies, records, year totals. */
users.get('/users/:id/summary', (req, res) => {
  const id = idParam(req);
  const ws = weekStart(today());
  const y = today().slice(0, 4);
  res.json({
    weekStart: ws, weekEnd: addDays(ws, 6),
    week: modalitySummary(id, ws, addDays(ws, 7)),
    year: modalitySummary(id, `${y}-01-01`, `${Number(y) + 1}-01-01`),
    weekStreak: weekStreak(id),
    trophies: achievementsOf(id).filter((a) => a.earned && a.kind === 'medal'),
    records: personalRecords(id),
  });
});

users.get('/users/:id/activities', (req, res) => {
  const rows = db.prepare('SELECT * FROM activities WHERE user_id = ? ORDER BY started_at DESC LIMIT 50').all(idParam(req)) as R[];
  res.json(rows.map(activityDto));
});

/** Profiles set to "só seguidores" only show content to followers (and to the owner). */
function canSee(ownerId: number, viewerId: number) {
  if (ownerId === viewerId) return true;
  const p = db.prepare('SELECT privacy FROM profiles WHERE user_id = ?').get(ownerId) as R | undefined;
  if (!p || p.privacy !== 'followers') return true;
  return !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(viewerId, ownerId);
}
