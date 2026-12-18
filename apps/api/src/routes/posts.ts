import { Router } from 'express';
import { z } from 'zod';
import { db, tx } from '../db/index.js';
import { forbidden, HttpError, idParam, notFound, parse } from '../lib/http.js';
import { deleteUpload, publicUrl, upload } from '../lib/upload.js';
import { commentDto, postDto } from '../services/serialize.js';

export const posts = Router();
type R = Record<string, any>;

/** Feed: people you follow + you. `filter=following|gym|challenges|run`. */
posts.get('/feed', (req, res) => {
  const filter = String(req.query.filter ?? 'following');
  const limit = Math.min(Number(req.query.limit ?? 20), 50);
  const before = req.query.before ? String(req.query.before) : '9999';
  let rows: R[];
  const types: Record<string, string> = { run: "('run','walk')", gym: "('gym','functional','hyrox')" };
  if (types[filter]) {
    rows = db.prepare(`SELECT p.* FROM posts p JOIN activities a ON a.id = p.activity_id WHERE a.type IN ${types[filter]} AND p.created_at < @before
      AND (p.user_id = @me OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = @me))
      AND (p.user_id = @me OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers') ORDER BY p.created_at DESC LIMIT @limit`).all({ me: req.userId, limit, before }) as R[];
  } else if (filter === 'challenges') {
    // Achievements and runs that count for a challenge the user joined
    rows = db.prepare(`SELECT p.* FROM posts p LEFT JOIN activities a ON a.id = p.activity_id WHERE p.created_at < @before
      AND (p.kind = 'achievement' OR a.type IN (SELECT DISTINCT c.modality FROM challenges c JOIN challenge_participants cp ON cp.challenge_id = c.id WHERE cp.user_id = @me))
      AND (p.user_id = @me OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = @me))
      AND (p.user_id = @me OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers') ORDER BY p.created_at DESC LIMIT @limit`).all({ me: req.userId, limit, before }) as R[];
  } else {
    rows = db.prepare(`SELECT p.* FROM posts p WHERE p.created_at < @before AND (p.user_id = @me OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = @me))
      AND (p.user_id = @me OR p.activity_id IS NULL OR (SELECT visibility FROM activities WHERE id = p.activity_id) = 'followers')
      ORDER BY p.created_at DESC LIMIT @limit`).all({ me: req.userId, limit, before }) as R[];
  }
  res.json(rows.map((p) => postDto(p, req.userId)));
});

posts.get('/posts/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM posts WHERE id = ?').get(idParam(req)) as R | undefined;
  if (!p) throw notFound('Publicação');
  res.json(postDto(p, req.userId));
});

const postSchema = z.object({
  title: z.string().trim().max(80).optional(),
  body: z.string().trim().max(2000).optional(),
  activityId: z.coerce.number().int().positive().optional(),
});

posts.post('/posts', upload.array('media', 5), (req, res) => {
  const b = parse(postSchema, req.body);
  if (b.activityId) {
    const a = db.prepare('SELECT user_id FROM activities WHERE id = ?').get(b.activityId) as R | undefined;
    if (!a || a.user_id !== req.userId) throw forbidden();
  }
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (!b.title && !b.body && !b.activityId && !files.length) throw new HttpError(400, 'Escreva algo ou adicione uma foto.');
  const id = tx(() => {
    const pid = Number(db.prepare('INSERT INTO posts (user_id, activity_id, kind, title, body) VALUES (?, ?, ?, ?, ?)')
      .run(req.userId, b.activityId ?? null, b.activityId ? 'activity' : 'text', b.title ?? '', b.body ?? '').lastInsertRowid);
    files.forEach((f, i) => db.prepare('INSERT INTO post_media (post_id, url, type, position) VALUES (?, ?, ?, ?)').run(pid, publicUrl(f.filename), f.mimetype.startsWith('video') ? 'video' : 'image', i));
    return pid;
  });
  res.status(201).json(postDto(db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R, req.userId));
});

const editSchema = z.object({
  title: z.string().trim().max(80).optional(),
  body: z.string().trim().max(2000).optional(),
  removeMediaIds: z.array(z.coerce.number()).optional(),
});

posts.patch('/posts/:id', upload.array('media', 5), (req, res) => {
  const id = idParam(req);
  const p = own(id, req.userId);
  const raw = { ...req.body, removeMediaIds: typeof req.body.removeMediaIds === 'string' ? JSON.parse(req.body.removeMediaIds || '[]') : req.body.removeMediaIds };
  const b = parse(editSchema, raw);
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  tx(() => {
    db.prepare(`UPDATE posts SET title = ?, body = ?, updated_at = datetime('now') WHERE id = ?`).run(b.title ?? p.title, b.body ?? p.body, id);
    for (const mid of b.removeMediaIds ?? []) {
      const m = db.prepare('SELECT url FROM post_media WHERE id = ? AND post_id = ?').get(mid, id) as R | undefined;
      if (m) { db.prepare('DELETE FROM post_media WHERE id = ?').run(mid); deleteUpload(m.url); }
    }
    const left = (db.prepare('SELECT COUNT(*) AS n FROM post_media WHERE post_id = ?').get(id) as R).n as number;
    if (left + files.length > 5) throw new HttpError(400, 'Cada publicação aceita até 5 fotos ou vídeos.');
    const start = (db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM post_media WHERE post_id = ?').get(id) as R).n as number;
    files.forEach((f, i) => db.prepare('INSERT INTO post_media (post_id, url, type, position) VALUES (?, ?, ?, ?)').run(id, publicUrl(f.filename), f.mimetype.startsWith('video') ? 'video' : 'image', start + i));
  });
  res.json(postDto(db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R, req.userId));
});

posts.delete('/posts/:id', (req, res) => {
  const id = idParam(req);
  own(id, req.userId);
  const media = db.prepare('SELECT url FROM post_media WHERE post_id = ?').all(id) as R[];
  db.prepare('DELETE FROM posts WHERE id = ?').run(id);
  media.forEach((m) => deleteUpload(m.url));
  res.status(204).end();
});

posts.post('/posts/:id/like', (req, res) => {
  const id = idParam(req);
  if (!db.prepare('SELECT 1 FROM posts WHERE id = ?').get(id)) throw notFound('Publicação');
  db.prepare('INSERT OR IGNORE INTO likes (post_id, user_id) VALUES (?, ?)').run(id, req.userId);
  res.json(postDto(db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R, req.userId));
});

posts.delete('/posts/:id/like', (req, res) => {
  const id = idParam(req);
  db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').run(id, req.userId);
  const p = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R | undefined;
  if (!p) throw notFound('Publicação');
  res.json(postDto(p, req.userId));
});

posts.get('/posts/:id/comments', (req, res) => {
  const rows = db.prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at').all(idParam(req)) as R[];
  res.json(rows.map((c) => commentDto(c, req.userId)));
});

const commentSchema = z.object({ body: z.string().trim().min(1, 'Escreva o comentário').max(500) });

posts.post('/posts/:id/comments', (req, res) => {
  const id = idParam(req);
  if (!db.prepare('SELECT 1 FROM posts WHERE id = ?').get(id)) throw notFound('Publicação');
  const b = parse(commentSchema, req.body);
  const cid = Number(db.prepare('INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)').run(id, req.userId, b.body).lastInsertRowid);
  res.status(201).json(commentDto(db.prepare('SELECT * FROM comments WHERE id = ?').get(cid) as R, req.userId));
});

posts.patch('/comments/:id', (req, res) => {
  const id = idParam(req);
  const c = db.prepare('SELECT * FROM comments WHERE id = ?').get(id) as R | undefined;
  if (!c) throw notFound('Comentário');
  if (c.user_id !== req.userId) throw forbidden();
  const b = parse(commentSchema, req.body);
  db.prepare(`UPDATE comments SET body = ?, updated_at = datetime('now') WHERE id = ?`).run(b.body, id);
  res.json(commentDto(db.prepare('SELECT * FROM comments WHERE id = ?').get(id) as R, req.userId));
});

posts.delete('/comments/:id', (req, res) => {
  const id = idParam(req);
  const c = db.prepare('SELECT * FROM comments WHERE id = ?').get(id) as R | undefined;
  if (!c) throw notFound('Comentário');
  if (c.user_id !== req.userId) throw forbidden();
  db.prepare('DELETE FROM comments WHERE id = ?').run(id);
  res.status(204).end();
});

function own(id: number, userId: number) {
  const p = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as R | undefined;
  if (!p) throw notFound('Publicação');
  if (p.user_id !== userId) throw forbidden();
  return p;
}
