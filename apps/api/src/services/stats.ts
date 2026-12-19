import { db, parseJson } from '../db/index.js';
import { addDays, today, weekStart } from '../lib/util.js';

export type UserCard = {
  id: number; name: string; username: string; initials: string; avatarUrl: string | null; avatarTone: string; level: string; proTitle: string | null; role: string;
};

export async function userCard(id: number): Promise<UserCard | null> {
  const r = await db.prepare(`SELECT u.id, u.role, p.display_name, p.username, p.initials, p.avatar_url, p.avatar_tone, p.pro_title, p.show_level
    FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`).get(id) as Record<string, any> | undefined;
  if (!r) return null;
  return { id: r.id, name: r.display_name, username: r.username, initials: r.initials, avatarUrl: r.avatar_url, avatarTone: r.avatar_tone, level: r.show_level ? (await levelOf(id)).label : '', proTitle: r.pro_title, role: r.role };
}

// ============================================================ levels (game-style)
/** XP the onboarding answer starts someone with, so an experienced athlete does not start at level 1. */
const START_XP: Record<string, number> = { Iniciante: 0, 'Intermediário': 600, 'Avançado': 1500, Performance: 2800 };
/** Phases: every few levels the person moves to a new named phase. */
export const TIERS: { name: string; from: number }[] = [
  { name: 'Largada', from: 1 }, { name: 'Ritmo', from: 5 }, { name: 'Constância', from: 10 }, { name: 'Força', from: 15 }, { name: 'Elite', from: 20 }, { name: 'Lenda', from: 30 },
];
/** Total XP needed to reach a level: 0, 100, 300, 600, 1000, … (each level asks 100 XP more than the last). */
export const xpForLevel = (n: number) => 50 * n * (n - 1);
export const XP = { activity: 20, perTenMinutes: 5, achievement: 30 };

export async function xpOf(userId: number) {
  const p = await db.prepare('SELECT level FROM profiles WHERE user_id = ?').get(userId) as { level: string } | undefined;
  const a = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(duration_s), 0) AS s FROM activities WHERE user_id = ?').get(userId) as { n: number; s: number };
  const ach = (await db.prepare('SELECT COUNT(*) AS n FROM user_achievements WHERE user_id = ?').get(userId) as { n: number }).n;
  return (START_XP[p?.level ?? ''] ?? 0) + a.n * XP.activity + Math.floor(a.s / 600) * XP.perTenMinutes + ach * XP.achievement;
}

export async function levelOf(userId: number) {
  const xp = await xpOf(userId);
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  const tierIdx = TIERS.reduce((acc, t, i) => (n >= t.from ? i : acc), 0);
  const next = TIERS[tierIdx + 1];
  return {
    number: n, label: `Nível ${n}`, tier: TIERS[tierIdx].name, tierIndex: tierIdx, nextTier: next ? { name: next.name, level: next.from } : null,
    xp, levelStartXp: xpForLevel(n), nextLevelXp: xpForLevel(n + 1),
  };
}

/** Distinct days with at least one activity, newest first. */
async function activeDays(userId: number, limit = 400): Promise<string[]> {
  return (await db.prepare(`SELECT DISTINCT substr(started_at, 1, 10) AS d FROM activities WHERE user_id = ? ORDER BY d DESC LIMIT ?`).all(userId, limit) as { d: string }[]).map((r) => r.d);
}

/** Consecutive days "on", counting today or ending yesterday. */
export async function dayStreak(userId: number): Promise<number> {
  const days = new Set(await activeDays(userId));
  let cur = today();
  if (!days.has(cur)) cur = addDays(cur, -1);
  let n = 0;
  while (days.has(cur)) { n++; cur = addDays(cur, -1); }
  return n;
}

/** Consecutive weeks with at least one activity (current week counts if it already has one). */
export async function weekStreak(userId: number): Promise<{ current: number; best: number }> {
  const weeks = new Set((await activeDays(userId)).map(weekStart));
  let cur = weekStart(today());
  if (!weeks.has(cur)) cur = addDays(cur, -7);
  let current = 0;
  while (weeks.has(cur)) { current++; cur = addDays(cur, -7); }
  const sorted = [...weeks].sort();
  let best = 0, run = 0, prev = '';
  for (const w of sorted) { run = prev && addDays(prev, 7) === w ? run + 1 : 1; best = Math.max(best, run); prev = w; }
  return { current, best };
}

export async function weekSummary(userId: number) {
  const start = weekStart(today());
  const end = addDays(start, 7);
  const days = await db.prepare(`SELECT COUNT(DISTINCT substr(started_at, 1, 10)) AS n FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ?`).get(userId, start, end) as { n: number };
  const goal = (await db.prepare('SELECT weekly_goal FROM profiles WHERE user_id = ?').get(userId) as { weekly_goal: number } | undefined)?.weekly_goal ?? 5;
  const counts = await db.prepare(`SELECT substr(started_at, 1, 10) AS d, COUNT(*) AS n FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ? GROUP BY d`).all(userId, start, end) as { d: string; n: number }[];
  const byDay = new Map(counts.map((c) => [c.d, c.n]));
  const typeRows = await db.prepare(`SELECT substr(started_at, 1, 10) AS d, type FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ? ORDER BY started_at`).all(userId, start, end) as { d: string; type: string }[];
  const typesByDay = new Map<string, string[]>();
  for (const r of typeRows) typesByDay.set(r.d, [...(typesByDay.get(r.d) ?? []), r.type]);
  const t = today();
  // Monday..Sunday with how many activities were logged each day and their types, in order
  // (the app shows the first one's icon, and an extra dot when there was more than one).
  const daily = Array.from({ length: 7 }, (_, i) => { const date = addDays(start, i); return { date, count: byDay.get(date) ?? 0, types: typesByDay.get(date) ?? [], isToday: date === t, isFuture: date > t }; });
  return { done: days.n, goal, start, daily };
}

/** Per-modality summary for a date range, used on profile "Mais" and progress. */
export async function modalitySummary(userId: number, from: string, to: string) {
  const rows = await db.prepare(`SELECT type, COUNT(*) AS n, COALESCE(SUM(distance_m), 0) AS dist, COALESCE(SUM(duration_s), 0) AS dur, COALESCE(SUM(calories), 0) AS kcal, COALESCE(SUM(elevation_gain_m), 0) AS gain
    FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ? GROUP BY type`).all(userId, from, to) as { type: string; n: number; dist: number; dur: number; kcal: number; gain: number }[];
  return rows;
}

export async function personalRecords(userId: number) {
  const runs = await db.prepare(`SELECT id, started_at, distance_m, duration_s FROM activities WHERE user_id = ? AND type = 'run' AND distance_m IS NOT NULL`).all(userId) as { id: number; started_at: string; distance_m: number; duration_s: number }[];
  const best = (minM: number, targetM: number) => {
    let r: { time: number; date: string; id: number } | null = null;
    for (const a of runs) {
      if (a.distance_m < minM) continue;
      const t = Math.round(a.duration_s * (targetM / a.distance_m));
      if (!r || t < r.time) r = { time: t, date: a.started_at.slice(0, 10), id: a.id };
    }
    return r;
  };
  const longest = runs.reduce<{ m: number; date: string } | null>((acc, a) => (!acc || a.distance_m > acc.m ? { m: a.distance_m, date: a.started_at.slice(0, 10) } : acc), null);
  return { k1: best(1000, 1000), k5: best(5000, 5000), k10: best(10000, 10000), half: best(21097, 21097), longest };
}

export async function followCounts(userId: number) {
  const followers = (await db.prepare('SELECT COUNT(*) AS n FROM follows WHERE following_id = ?').get(userId) as { n: number }).n;
  const following = (await db.prepare('SELECT COUNT(*) AS n FROM follows WHERE follower_id = ?').get(userId) as { n: number }).n;
  const activities = (await db.prepare('SELECT COUNT(*) AS n FROM activities WHERE user_id = ?').get(userId) as { n: number }).n;
  return { followers, following, activities };
}

export async function achievementsOf(userId: number) {
  return await db.prepare(`SELECT a.code, a.title, a.icon, a.kind, ua.earned_at IS NOT NULL AS earned, ua.earned_at
    FROM achievements a LEFT JOIN user_achievements ua ON ua.achievement_id = a.id AND ua.user_id = ? ORDER BY earned DESC, a.id`).all(userId) as { code: string; title: string; icon: string; kind: string; earned: number; earned_at: string | null }[];
}

export function jsonField<T>(v: unknown, f: T) { return parseJson<T>(v, f); }

export type StrengthRow = {
  exerciseId: number; name: string; muscleGroup: string; mediaUrl: string | null; sessions: number;
  points: { date: string; maxLoad: number }[]; firstKg: number; lastKg: number; recordKg: number; lastDate: string;
  /** Best load before the latest session, and whether that session beat it (a new record). */
  prevBestKg: number | null; newRecord: boolean;
};

/**
 * Strength over the last `days`: each exercise trained with load, its weekly best, first and latest
 * of those, the record, and whether the latest session set a new record. Most trained first.
 */
export async function strengthOf(userId: number, days = 120): Promise<StrengthRow[]> {
  const from = addDays(today(), -days);
  // Best load per exercise per day, all history: records need what came before the window too.
  const daily = await db.prepare(`SELECT exercise_id AS id, session_date AS date, MAX(load_kg) AS kg FROM set_logs
    WHERE user_id = ? AND done = 1 AND load_kg IS NOT NULL AND load_kg > 0 GROUP BY exercise_id, session_date ORDER BY session_date`).all(userId) as { id: number; date: string; kg: number }[];
  const by = new Map<number, { date: string; kg: number }[]>();
  for (const d of daily) by.set(d.id, [...(by.get(d.id) ?? []), { date: d.date, kg: Number(d.kg) }]);
  const ids = [...by.keys()].filter((id) => by.get(id)!.some((d) => d.date >= from));
  if (!ids.length) return [];
  const ex = new Map((await db.prepare(`SELECT id, name, muscle_group, media_url FROM exercises WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids) as Record<string, any>[]).map((e) => [e.id, e]));
  const weekKey = (iso: string) => weekStart(iso);
  const out: StrengthRow[] = [];
  for (const id of ids) {
    const e = ex.get(id); if (!e) continue;
    const all = by.get(id)!;
    const recent = all.filter((d) => d.date >= from);
    const weeks = new Map<string, { date: string; maxLoad: number }>();
    for (const d of recent) {
      const k = weekKey(d.date); const w = weeks.get(k);
      if (!w) weeks.set(k, { date: d.date, maxLoad: d.kg }); else w.maxLoad = Math.max(w.maxLoad, d.kg);
    }
    const points = [...weeks.values()];
    const last = all[all.length - 1];
    const before = all.slice(0, -1);
    const prevBestKg = before.length ? Math.max(...before.map((d) => d.kg)) : null;
    out.push({
      exerciseId: id, name: e.name, muscleGroup: e.muscle_group, mediaUrl: e.media_url, sessions: recent.length, points,
      firstKg: points[0].maxLoad, lastKg: points[points.length - 1].maxLoad, recordKg: Math.max(...all.map((d) => d.kg)), lastDate: last.date,
      prevBestKg, newRecord: prevBestKg != null && last.kg > prevBestKg,
    });
  }
  return out.sort((a, b) => b.sessions - a.sessions || b.lastDate.localeCompare(a.lastDate));
}
