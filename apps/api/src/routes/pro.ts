import { Router } from 'express';
import { z } from 'zod';
import { db, parseJson } from '../db/index.js';
import { HttpError, parse } from '../lib/http.js';
import { addDays, today, weekStart } from '../lib/util.js';
import { userCard } from '../services/stats.js';

/** Professional side: onboarding details (registry, services) and the daily dashboard. */
export const pro = Router();
type R = Record<string, any>;

const service = z.object({ title: z.string().trim().min(2).max(60), detail: z.string().max(200).default(''), priceCents: z.number().int().min(0).max(10_000_000), active: z.boolean().default(true), icons: z.array(z.string()).max(3).default([]) });
const proProfileSchema = z.object({
  areas: z.array(z.string()).max(6),
  registry: z.object({ number: z.string().trim().max(20), uf: z.string().trim().max(2), fullName: z.string().trim().max(80), documentSent: z.boolean() }).partial(),
  specialties: z.array(z.string()).max(12),
  format: z.enum(['online', 'presencial', 'ambos']),
  city: z.string().max(60), place: z.string().max(120), slots: z.number().int().min(0).max(500),
  years: z.number().int().min(0).max(60), about: z.string().max(300),
  services: z.array(service).max(10),
  plan: z.enum(['start', 'pro', 'equipe']),
}).partial();

pro.patch('/me/pro-profile', (req, res) => {
  const b = parse(proProfileSchema, req.body);
  const cur = parseJson<Record<string, unknown>>((db.prepare('SELECT pro_profile FROM profiles WHERE user_id = ?').get(req.userId) as R).pro_profile, {});
  const next = { ...cur, ...b, registry: { ...(cur.registry as object ?? {}), ...(b.registry ?? {}) } };
  db.prepare('UPDATE profiles SET pro_profile = ? WHERE user_id = ?').run(JSON.stringify(next), req.userId);
  res.json(next);
});

pro.get('/pro/dashboard', (req, res) => {
  const me = db.prepare('SELECT u.role FROM users u WHERE u.id = ?').get(req.userId) as R;
  if (me.role !== 'pro') throw new HttpError(403, 'Painel disponível só para contas de profissional.');
  const t = today(), ws = weekStart(t);
  const clients = (db.prepare('SELECT DISTINCT client_id FROM coaching WHERE pro_id = ?').all(req.userId) as R[]).map((r) => r.client_id as number);
  const invite = (db.prepare('SELECT invite_code FROM coaching WHERE pro_id = ? AND invite_code IS NOT NULL LIMIT 1').get(req.userId) as R | undefined)?.invite_code ?? null;
  const ids = clients.length ? clients : [-1];
  const inList = ids.map(() => '?').join(',');
  const trainedToday = (db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM activities WHERE user_id IN (${inList}) AND substr(started_at, 1, 10) = ?`).get(...ids, t) as R).n;
  const plannedToday = (db.prepare(`SELECT COUNT(*) AS n FROM plan_sessions WHERE author_id = ? AND date = ?`).get(req.userId, t) as R).n;
  const weekWorkouts = (db.prepare(`SELECT COUNT(*) AS n FROM activities WHERE user_id IN (${inList}) AND started_at >= ?`).get(...ids, ws) as R).n;
  const weekPrs = (db.prepare(`SELECT COUNT(*) AS n FROM activities WHERE user_id IN (${inList}) AND is_pr = 1 AND started_at >= ?`).get(...ids, ws) as R).n;
  const active = (db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM activities WHERE user_id IN (${inList}) AND started_at >= ?`).get(...ids, addDays(t, -14)) as R).n;

  const alerts: R[] = [];
  for (const c of clients) {
    const last = (db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;
    const days = last ? Math.round((Date.parse(t) - Date.parse(last)) / 864e5) : null;
    const pr = db.prepare(`SELECT id, pr_label FROM activities WHERE user_id = ? AND is_pr = 1 AND started_at >= ? ORDER BY started_at DESC LIMIT 1`).get(c, addDays(t, -7)) as R | undefined;
    const unread = db.prepare(`SELECT m.body, m.conversation_id FROM messages m JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = ?
      WHERE m.sender_id = ? AND m.created_at > COALESCE(cm.last_read_at, '0') ORDER BY m.created_at DESC LIMIT 1`).get(req.userId, c) as R | undefined;
    const card = userCard(c)!;
    if (days == null || days >= 4) alerts.push({ client: card, kind: 'stopped', text: days == null ? 'Ainda não registrou treino' : `${days} dias sem treinar`, action: 'Mandar recado' });
    if (unread) alerts.push({ client: card, kind: 'message', text: unread.body.length > 48 ? `${unread.body.slice(0, 46)}…` : unread.body, action: 'Responder', conversationId: unread.conversation_id });
    if (pr) {
      const post = db.prepare('SELECT id FROM posts WHERE activity_id = ?').get(pr.id) as R | undefined;
      const liked = post ? !!db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, req.userId) : false;
      alerts.push({ client: card, kind: 'record', text: `Bateu PR: ${pr.pr_label}`, action: liked ? 'Tá on dado' : 'Dar Tá on', activityId: pr.id, postId: post?.id, liked });
    }
  }
  const todayActs = (db.prepare(`SELECT * FROM activities WHERE user_id IN (${inList}) AND substr(started_at, 1, 10) = ? ORDER BY started_at DESC LIMIT 10`).all(...ids, t) as R[]).map((a) => ({
    id: a.id, type: a.type, title: a.title, who: userCard(a.user_id)?.name.split(' ')[0] ?? '', time: a.started_at.slice(11, 16), durationS: a.duration_s, distanceM: a.distance_m, setsCount: a.sets_count,
  }));
  const clientList = clients.map((c) => {
    const last = (db.prepare('SELECT MAX(substr(started_at, 1, 10)) AS d FROM activities WHERE user_id = ?').get(c) as R).d as string | null;
    return { ...userCard(c)!, lastActivity: last };
  });
  res.json({ clientList, clients: clients.length, active, trainedToday, plannedToday: Math.max(plannedToday, trainedToday), weekWorkouts, weekPrs, alerts, today: todayActs, invite });
});

/** Demo helper: lets the app act as the demo professional without login (multi-user is ready on the server). */
pro.get('/demo/accounts', (_req, res) => {
  const rows = db.prepare(`SELECT p.user_id AS id, p.display_name AS name, u.role FROM profiles p JOIN users u ON u.id = p.user_id WHERE p.username IN ('biamartins', 'anaprado')`).all();
  res.json(rows);
});
