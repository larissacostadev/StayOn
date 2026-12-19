import { Router } from 'express';
import { z } from 'zod';
import { db, tx } from '../db/index.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { deleteUpload, publicUrl, upload } from '../lib/upload.js';
import { commentDto, postDto } from '../services/serialize.js';

export const posts = Router();
type R = Record<string, any>;

/** Feed: people you follow + you. `filter=following|gym|challenges|run`. */
posts.get('/feed', async (req, res) => {
  const filter = String(req.query.filter ?? 'following');
  const limit = Math.min(Number(req.query.limit ?? 20), 50);
  const before = req.query.before ? String(req.query.before) : '9999-12-31 23:59:59';
  let rows: R[];
  const types: Record<string, string> = { run: "('run','walk')", gym: "('gym','functional','hyrox')" };
  if (types[filter]) {
    rows = await db.prepare(`SELECT p.* FROM posts p JOIN activities a ON a.id = p.activity_id WHERE a.type IN ${types[filter]} AND p.created_at < @before
      AND (p.user_id = @me OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = @me))
      AND (p.user_id = @me OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers') ORDER BY p.created_at DESC LIMIT @limit`).all({ me: req.userId, limit, before }) as R[];
  } else if (filter === 'challenges') {
    // Achievements and runs that count for a challenge the user joined
    rows = await db.prepare(`SELECT p.* FROM posts p LEFT JOIN activities a ON a.id = p.activity_id WHERE p.created_at < @before
      AND (p.kind = 'achievement' OR a.type IN (SELECT DISTINCT c.modality FROM challenges c JOIN challenge_participants cp ON cp.challenge_id = c.id WHERE cp.user_id = @me))
      AND (p.user_id = @me OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = @me))
      AND (p.user_id = @me OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers') ORDER BY p.created_at DESC LIMIT @limit`).all({ me: req.userId, limit, before }) as R[];
  } else {
    rows = await db.prepare(`SELECT p.* FROM posts p WHERE p.created_at < @before AND (p.user_id = @me OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = @me))
      AND (p.user_id = @me OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers')
      ORDER BY p.created_at DESC LIMIT @limit`).all({ me: req.userId, limit, before }) as R[];
  }
  res.json(await Promise.all(rows.map(async (p) => await postDto(p, req.userId))));
});

posts.get('/posts/:id', async (req, res) => {
  const p = await db.prepare('SELECT * FROM posts WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!p) throw notFound('Publicação');
  res.json(await postDto(p, req.userId));
});

const postSchema = z.object({
  title: z.string().trim().max(80).optional(),
  body: z.string().trim().max(2000).optional(),
  activityId: z.coerce.number().int().positive().optional(),
});

posts.post('/posts', upload.array('media', 5), async (req, res) => {
  const b = parse(postSchema, req.body);
  if (b.activityId) {
    const a = await db.prepare('SELECT user_id FROM activities WHERE id = ?').get(b.activityId) as R | undefined;
    if (!a || a.user_id !== req.userId) throw forbidden();
  }
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (!b.title && !b.body && !b.activityId && !files.length) throw new HttpError(400, 'Escreva algo ou adicione uma foto.');
  const id = await tx(async () => {
    const pid = Number((await db.prepare('INSERT INTO posts (user_id, activity_id, kind, title, body) VALUES (?, ?, ?, ?, ?)')
      .run(req.userId, b.activityId ?? null, b.activityId ? 'activity' : 'text', b.title ?? '', b.body ?? '')).lastInsertRowid);
    for (const [i, f] of files.entries()) { await db.prepare('INSERT INTO post_media (post_id, url, type, position) VALUES (?, ?, ?, ?)').run(pid, publicUrl(f.filename), f.mimetype.startsWith('video') ? 'video' : 'image', i); }
    return pid;
  });
  res.status(201).json(await postDto(await db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R, req.userId));
});

const editSchema = z.object({
  title: z.string().trim().max(80).optional(),
  body: z.string().trim().max(2000).optional(),
  removeMediaIds: z.array(z.coerce.number()).optional(),
});

posts.patch('/posts/:id', upload.array('media', 5), async (req, res) => {
  const id = idParam(req);
  const p = await own(id, req.userId);
  const raw = { ...req.body, removeMediaIds: typeof req.body.removeMediaIds === 'string' ? JSON.parse(req.body.removeMediaIds || '[]') : req.body.removeMediaIds };
  const b = parse(editSchema, raw);
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  await tx(async () => {
    await db.prepare(`UPDATE posts SET title = ?, body = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`).run(b.title ?? p.title, b.body ?? p.body, id);
    for (const mid of b.removeMediaIds ?? []) {
      const m = await db.prepare('SELECT url FROM post_media WHERE id = ? AND post_id = ?').get(mid, id) as R | undefined;
      if (m) { await db.prepare('DELETE FROM post_media WHERE id = ?').run(mid); await deleteUpload(m.url); }
    }
    const left = (await db.prepare('SELECT COUNT(*) AS n FROM post_media WHERE post_id = ?').get(id) as R).n as number;
    if (left + files.length > 5) throw new HttpError(400, 'Cada publicação aceita até 5 fotos ou vídeos.');
    const start = (await db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM post_media WHERE post_id = ?').get(id) as R).n as number;
    for (const [i, f] of files.entries()) { await db.prepare('INSERT INTO post_media (post_id, url, type, position) VALUES (?, ?, ?, ?)').run(id, publicUrl(f.filename), f.mimetype.startsWith('video') ? 'video' : 'image', start + i); }
  });
  res.json(await postDto(await db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R, req.userId));
});

posts.delete('/posts/:id', async (req, res) => {
  const id = idParam(req);
  await own(id, req.userId);
  const media = await db.prepare('SELECT url FROM post_media WHERE post_id = ?').all(id) as R[];
  await db.prepare('DELETE FROM posts WHERE id = ?').run(id);
  for (const m of media) await deleteUpload(m.url);
  res.status(204).end();
});

posts.post('/posts/:id/like', async (req, res) => {
  const id = idParam(req);
  if (!await db.prepare('SELECT 1 FROM posts WHERE id = ?').get(id)) throw notFound('Publicação');
  await db.prepare('INSERT IGNORE INTO likes (post_id, user_id) VALUES (?, ?)').run(id, req.userId);
  res.json(await postDto(await db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R, req.userId));
});

posts.delete('/posts/:id/like', async (req, res) => {
  const id = idParam(req);
  await db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').run(id, req.userId);
  const p = await db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R | undefined;
  if (!p) throw notFound('Publicação');
  res.json(await postDto(p, req.userId));
});

posts.get('/posts/:id/comments', async (req, res) => {
  const rows = await db.prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at').all(idParam(req)) as R[];
  res.json(await Promise.all(rows.map(async (c) => await commentDto(c, req.userId))));
});

const commentSchema = z.object({ body: z.string().trim().min(1, 'Escreva o comentário').max(500) });

posts.post('/posts/:id/comments', async (req, res) => {
  const id = idParam(req);
  if (!await db.prepare('SELECT 1 FROM posts WHERE id = ?').get(id)) throw notFound('Publicação');
  const b = parse(commentSchema, req.body);
  const cid = Number((await db.prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)').run(id, req.userId, b.body)).lastInsertRowid);
  res.status(201).json(await commentDto(await db.prepare('SELECT * FROM comments WHERE id = ?').get(cid) as R, req.userId));
});

posts.patch('/comments/:id', async (req, res) => {
  const id = idParam(req);
  const c = await db.prepare('SELECT * FROM comments WHERE id = ?').get(id) as R | undefined;
  if (!c) throw notFound('Comentário');
  if (c.user_id !== req.userId) throw forbidden();
  const b = parse(commentSchema, req.body);
  await db.prepare(`UPDATE comments SET body = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`).run(b.body, id);
  res.json(await commentDto(await db.prepare('SELECT * FROM comments WHERE id = ?').get(id) as R, req.userId));
});

posts.delete('/comments/:id', async (req, res) => {
  const id = idParam(req);
  const c = await db.prepare('SELECT * FROM comments WHERE id = ?').get(id) as R | undefined;
  if (!c) throw notFound('Comentário');
  if (c.user_id !== req.userId) throw forbidden();
  await db.prepare('DELETE FROM comments WHERE id = ?').run(id);
  res.status(204).end();
});

async function own(id: number, userId: number) {
  const p = await db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R | undefined;
  if (!p) throw notFound('Publicação');
  if (p.user_id !== userId) throw forbidden();
  return p;
}
