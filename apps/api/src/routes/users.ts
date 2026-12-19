import { Router } from 'express';
import { db } from '../db/index.js';
import { HttpError, idParam, notFound } from '../lib/http.js';
import { addDays, today, weekStart } from '../lib/util.js';
import { activityDto, postDto } from '../services/serialize.js';
import { achievementsOf, followCounts, modalitySummary, personalRecords, userCard, weekStreak, weekSummary } from '../services/stats.js';

export const users = Router();
type R = Record<string, any>;

/** People you follow who trained today (with weekly ring), shown at the top of Início. */
users.get('/today-on', async (req, res) => {
  const t = today();
  const ids = (await db.prepare(`SELECT following_id AS id FROM follows WHERE follower_id = ?`).all(req.userId) as R[]).map((r) => r.id as number);
  const list = (await Promise.all(ids.map(async (id) => {
    const card = (await userCard(id))!;
    const w = await weekSummary(id);
    const onToday = !!await db.prepare(`SELECT 1 FROM activities WHERE user_id = ? AND substr(started_at, 1, 10) = ?`).get(id, t);
    return { ...card, weekFrac: Math.min(1, w.done / Math.max(1, w.goal)), onToday };
  }))).sort((a, b) => Number(b.onToday) - Number(a.onToday) || b.weekFrac - a.weekFrac);
  res.json(list);
});

/** LIKE pattern for a search term: % and _ typed by the person are literal. */
export const likeOf = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

users.get('/users', async (req, res) => {
  const q = likeOf(String(req.query.q ?? '').trim().slice(0, 60));
  const rows = await db.prepare(`SELECT user_id AS id FROM profiles WHERE (display_name LIKE ? OR username LIKE ?) AND user_id != ? LIMIT 20`).all(q, q, req.userId) as R[];
  res.json(await Promise.all(rows.map(async (r) => await userCard(r.id))));
});

/** Suggested profiles the person doesn't follow yet ("Sugestões para seguir" in search). */
users.get('/users/suggested', async (req, res) => {
  const rows = await db.prepare(`SELECT user_id AS id FROM profiles WHERE featured = 1 AND user_id != ?
    AND user_id NOT IN (SELECT following_id FROM follows WHERE follower_id = ?) ORDER BY user_id LIMIT 12`).all(req.userId, req.userId) as R[];
  res.json(await Promise.all(rows.map(async (r) => await userCard(r.id))));
});

users.get('/users/:id', async (req, res) => {
  const id = idParam(req);
  const p = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(id) as R | undefined;
  if (!p) throw notFound('Perfil');
  const isFollowing = !!await db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(req.userId, id);
  const mutual = await db.prepare(`SELECT f.follower_id AS id FROM follows f WHERE f.following_id = ? AND f.follower_id IN (SELECT following_id FROM follows WHERE follower_id = ?) AND f.follower_id != ? LIMIT 3`).all(id, req.userId, req.userId) as R[];
  const mutualCount = (await db.prepare(`SELECT COUNT(*) AS n FROM follows f WHERE f.following_id = ? AND f.follower_id IN (SELECT following_id FROM follows WHERE follower_id = ?) AND f.follower_id != ?`).get(id, req.userId, req.userId) as R).n;
  res.json({
    ...await userCard(id), bio: p.bio, city: p.city, modalities: JSON.parse(p.modalities || '[]'), counts: await followCounts(id), isFollowing, isMe: id === req.userId,
    mutual: await Promise.all(mutual.map(async (m) => await userCard(m.id))), mutualCount, private: p.privacy === 'followers' && !isFollowing && id !== req.userId,
  });
});

users.post('/users/:id/follow', async (req, res) => {
  const id = idParam(req);
  if (id === req.userId) throw new HttpError(400, 'Você não pode seguir você mesma.');
  if (!await db.prepare('SELECT 1 FROM users WHERE id = ?').get(id)) throw notFound('Perfil');
  await db.prepare('INSERT IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)').run(req.userId, id);
  res.json({ isFollowing: true, counts: await followCounts(id) });
});

users.delete('/users/:id/follow', async (req, res) => {
  const id = idParam(req);
  await db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(req.userId, id);
  res.json({ isFollowing: false, counts: await followCounts(id) });
});

/** Activities tab: the person's posts (activity posts first). */
users.get('/users/:id/posts', async (req, res) => {
  const id = idParam(req);
  if (!await canSee(id, req.userId)) { res.json([]); return; }
  const rows = await db.prepare(`SELECT p.* FROM posts p WHERE p.user_id = ? AND (p.user_id = ? OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers')
    ORDER BY p.created_at DESC LIMIT 30`).all(id, req.userId) as R[];
  res.json(await Promise.all(rows.map(async (p) => await postDto(p, req.userId))));
});

users.get('/users/:id/media', async (req, res) => {
  if (!await canSee(idParam(req), req.userId)) { res.json([]); return; }
  const rows = await db.prepare(`SELECT m.id, m.url, m.type, m.post_id AS postId FROM post_media m JOIN posts p ON p.id = m.post_id WHERE p.user_id = ? ORDER BY p.created_at DESC, m.position`).all(idParam(req));
  res.json(rows);
});

/** "Mais" tab: week by modality, week streak, trophies, records, year totals. */
users.get('/users/:id/summary', async (req, res) => {
  const id = idParam(req);
  const ws = weekStart(today());
  const y = today().slice(0, 4);
  res.json({
    weekStart: ws, weekEnd: addDays(ws, 6),
    week: await modalitySummary(id, ws, addDays(ws, 7)),
    year: await modalitySummary(id, `${y}-01-01`, `${Number(y) + 1}-01-01`),
    weekStreak: await weekStreak(id),
    trophies: (await achievementsOf(id)).filter((a) => a.earned && a.kind === 'medal'),
    records: await personalRecords(id),
  });
});

users.get('/users/:id/activities', async (req, res) => {
  const rows = await db.prepare('SELECT * FROM activities WHERE user_id = ? ORDER BY started_at DESC LIMIT 50').all(idParam(req)) as R[];
  res.json(await Promise.all(rows.map(activityDto)));
});

/** Profiles set to "só seguidores" only show content to followers (and to the owner). */
async function canSee(ownerId: number, viewerId: number) {
  if (ownerId === viewerId) return true;
  const p = await db.prepare('SELECT privacy FROM profiles WHERE user_id = ?').get(ownerId) as R | undefined;
  if (!p || p.privacy !== 'followers') return true;
  return !!await db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(viewerId, ownerId);
}
