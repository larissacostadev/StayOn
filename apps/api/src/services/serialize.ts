import { db } from '../db/index.js';
import { paceSecondsPerKm } from '../lib/util.js';
import { userCard } from './stats.js';

type R = Record<string, any>;

export function activityDto(a: R | undefined | null) {
  if (!a) return null;
  return {
    id: a.id, userId: a.user_id, type: a.type, title: a.title, description: a.description, place: a.place, startedAt: a.started_at,
    durationS: a.duration_s, distanceM: a.distance_m, paceSPerKm: paceSecondsPerKm(a.distance_m, a.duration_s),
    speedKmh: a.distance_m && a.duration_s ? Math.round((a.distance_m / 1000) / (a.duration_s / 3600) * 10) / 10 : null,
    calories: a.calories, elevationGainM: a.elevation_gain_m, elevationMaxM: a.elevation_max_m, avgHr: a.avg_hr,
    setsCount: a.sets_count, volumeKg: a.volume_kg, workoutId: a.workout_id, visibility: a.visibility, isPr: !!a.is_pr, prLabel: a.pr_label,
  };
}

export function postDto(p: R, viewerId: number) {
  const activity = p.activity_id ? activityDto(db.prepare('SELECT * FROM activities WHERE id = ?').get(p.activity_id) as R) : null;
  const media = db.prepare('SELECT id, url, type FROM post_media WHERE post_id = ? ORDER BY position').all(p.id);
  const likes = (db.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id = ?').get(p.id) as R).n as number;
  const liked = !!db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(p.id, viewerId);
  const comments = (db.prepare('SELECT COUNT(*) AS n FROM comments WHERE post_id = ?').get(p.id) as R).n as number;
  const achievement = p.achievement_code ? db.prepare('SELECT code, title, icon FROM achievements WHERE code = ?').get(p.achievement_code) : null;
  return {
    id: p.id, kind: p.kind, title: p.title, body: p.body, createdAt: p.created_at, updatedAt: p.updated_at,
    author: userCard(p.user_id), mine: p.user_id === viewerId, activity, media, likes, liked, comments, achievement,
  };
}

export function commentDto(c: R, viewerId: number) {
  return { id: c.id, postId: c.post_id, body: c.body, createdAt: c.created_at, edited: !!c.updated_at, mine: c.user_id === viewerId, author: userCard(c.user_id),
    likes: 0 };
}
