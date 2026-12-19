import { db } from '../db/index.js';
import { paceSecondsPerKm } from '../lib/util.js';
import { userCard } from './stats.js';

type R = Record<string, any>;

type Pt = [number, number];
const dist = (a: Pt, b: Pt) => {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b[0] - a[0]) * toR, dLng = (b[1] - a[1]) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * toR) * Math.cos(b[0] * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
/** Route points; when the owner hides route ends, the first and last 200 m are cut (protects home address). */
export async function routeOf(a: R): Promise<Pt[] | null> {
  if (!a.route) return null;
  let pts: Pt[];
  try { pts = JSON.parse(a.route); } catch { return null; }
  const hide = (await db.prepare('SELECT hide_route_ends FROM profiles WHERE user_id = ?').get(a.user_id) as R | undefined)?.hide_route_ends;
  if (!hide || pts.length < 3) return pts;
  const cut = (list: Pt[]) => { let d = 0, i = 1; for (; i < list.length && d < 200; i++) d += dist(list[i - 1], list[i]); return i - 1; };
  const s = cut(pts), e = pts.length - cut([...pts].reverse());
  return e - s >= 2 ? pts.slice(s, e) : [];
}

export async function activityDto(a: R | undefined | null) {
  if (!a) return null;
  return {
    route: await routeOf(a),
    id: a.id, userId: a.user_id, type: a.type, title: a.title, description: a.description, place: a.place, startedAt: a.started_at,
    durationS: a.duration_s, distanceM: a.distance_m, paceSPerKm: paceSecondsPerKm(a.distance_m, a.duration_s),
    speedKmh: a.distance_m && a.duration_s ? Math.round((a.distance_m / 1000) / (a.duration_s / 3600) * 10) / 10 : null,
    calories: a.calories, elevationGainM: a.elevation_gain_m, elevationMaxM: a.elevation_max_m, avgHr: a.avg_hr,
    setsCount: a.sets_count, volumeKg: a.volume_kg, workoutId: a.workout_id, visibility: a.visibility, isPr: !!a.is_pr, prLabel: a.pr_label,
    completion: a.completion ? (JSON.parse(a.completion) as { done: number; total: number; missing: { name: string; setsDone: number; setsTarget: number }[] }) : null,
  };
}

export async function postDto(p: R, viewerId: number) {
  const activity = p.activity_id ? await activityDto(await db.prepare('SELECT * FROM activities WHERE id = ?').get(p.activity_id) as R) : null;
  const media = await db.prepare('SELECT id, url, type FROM post_media WHERE post_id = ? ORDER BY position').all(p.id);
  const likes = (await db.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id = ?').get(p.id) as R).n as number;
  const liked = !!await db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(p.id, viewerId);
  const comments = (await db.prepare('SELECT COUNT(*) AS n FROM comments WHERE post_id = ?').get(p.id) as R).n as number;
  const achievement = p.achievement_code ? await db.prepare('SELECT code, title, icon FROM achievements WHERE code = ?').get(p.achievement_code) : null;
  return {
    id: p.id, kind: p.kind, title: p.title, body: p.body, createdAt: p.created_at, updatedAt: p.updated_at,
    author: await userCard(p.user_id), mine: p.user_id === viewerId, activity, media, likes, liked, comments, achievement,
  };
}

export async function commentDto(c: R, viewerId: number) {
  return { id: c.id, postId: c.post_id, body: c.body, createdAt: c.created_at, edited: !!c.updated_at, mine: c.user_id === viewerId, author: await userCard(c.user_id),
    likes: 0 };
}
