import { db } from '../../db/index.js';
import { addDays, today, weekStart } from '../../lib/util.js';
import { dayStreak, levelOf, personalRecords, weekSummary } from '../stats.js';

type R = Record<string, any>;

/** Facts about the user that both the demo and a real model can use. */
export async function userFacts(userId: number) {
  const t = today();
  const p = await db.prepare('SELECT display_name, level, focus_modality FROM profiles WHERE user_id = ?').get(userId) as R;
  const monthStart = `${t.slice(0, 7)}-01`;
  const prevStart = (() => { const d = new Date(`${monthStart}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 10); })();
  const sameDayPrev = addDays(prevStart, Number(t.slice(8)) - 1);
  const count = async (a: string, b: string) => (await db.prepare('SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND started_at >= ? AND started_at < ?').get(userId, a, b) as R).n as number;
  const pace = async (a: string, b: string) => (await db.prepare(`SELECT AVG(duration_s * 1000.0 / distance_m) AS p FROM activities WHERE user_id = ? AND type = 'run' AND distance_m >= 3000 AND started_at >= ? AND started_at < ?`).get(userId, a, b) as R).p as number | null;
  const m = await db.prepare('SELECT * FROM measurements WHERE user_id = ? AND weight_kg IS NOT NULL ORDER BY date DESC LIMIT 2').all(userId) as R[];
  const coach = await db.prepare(`SELECT p.display_name AS name FROM coaching c JOIN profiles p ON p.user_id = c.pro_id WHERE c.client_id = ? AND c.kind = 'training' LIMIT 1`).get(userId) as R | undefined;
  const sessions = await db.prepare(`SELECT title, modality, workout_id, est_minutes FROM plan_sessions WHERE user_id = ? AND date = ? ORDER BY id`).all(userId, t) as R[];
  return {
    name: p.display_name as string, level: `${(await levelOf(userId)).label}, fase ${(await levelOf(userId)).tier}`, focus: p.focus_modality as string | null, coachName: coach?.name as string | undefined,
    monthCount: await count(monthStart, addDays(t, 1)), prevMonthCount: await count(prevStart, addDays(sameDayPrev, 1)),
    paceNow: await pace(addDays(t, -30), addDays(t, 1)), pacePrev: await pace(addDays(t, -60), addDays(t, -30)),
    latest: m[0] ?? null, previous: m[1] ?? null, streak: await dayStreak(userId), week: await weekSummary(userId), weekStart: weekStart(t),
    todaySessions: sessions, records: await personalRecords(userId),
  };
}

export const fmtPace = (s: number | null) => (s ? `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}"` : '—');
export const fmtNum = (n: number, d = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
