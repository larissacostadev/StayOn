import webpush from 'web-push';
import { db } from '../db/index.js';
import { localDateTime, weekdayIndex } from '../lib/util.js';

/**
 * Water and meal reminders by Web Push. The VAPID keys are made on first use and kept in the
 * database, so there is nothing to configure. A run sends what fell due in the last WINDOW minutes
 * and was not sent yet; it is safe to call often (every minute while the server is awake, and from
 * the scheduled ping that wakes the free server).
 */
type R = Record<string, any>;
export type Push = { title: string; body: string; url: string; tag: string };
export type Sender = (sub: { endpoint: string; p256dh: string; auth: string }, p: Push) => Promise<'ok' | 'gone' | 'error'>;
const WINDOW = 30;
/** Training reminder time from the onboarding choice ("Fim do dia" or "Fim do dia · 18:30"). */
const SLOT: Record<string, string> = { 'manha cedo': '06:30', almoco: '12:00', 'fim do dia': '18:30' };
export function slotTime(slot: string | null): string | null {
  if (!slot) return null;
  const m = slot.match(/(\d{1,2})[:h](\d{2})/);
  if (m) return `${m[1].padStart(2, '0')}:${m[2]}`;
  return SLOT[slot.split('·')[0].trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')] ?? null;
}

let keys: { publicKey: string; privateKey: string } | null = null;
export async function vapidKeys() {
  if (keys) return keys;
  const row = await db.prepare("SELECT value FROM app_secrets WHERE name = 'vapid'").get() as R | undefined;
  if (row) return (keys = JSON.parse(row.value));
  await db.prepare("INSERT IGNORE INTO app_secrets (name, value) VALUES ('vapid', ?)").run(JSON.stringify(webpush.generateVAPIDKeys()));
  // Read back: when two servers start together, both use the one that was saved first.
  keys = JSON.parse((await db.prepare("SELECT value FROM app_secrets WHERE name = 'vapid'").get() as R).value);
  return keys!;
}

export const webPushSender: Sender = async (sub, p) => {
  const k = await vapidKeys();
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(p),
      { vapidDetails: { subject: 'https://stayon-api.onrender.com', publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 1800 });
    return 'ok';
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return code === 404 || code === 410 ? 'gone' : 'error';
  }
};

/** Sends to every device of the person; devices the push service no longer knows are removed. */
export async function sendToUser(userId: number, p: Push, send: Sender = webPushSender) {
  const subs = await db.prepare('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?').all(userId) as R[];
  let ok = 0;
  for (const s of subs) {
    const r = await send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, p);
    if (r === 'ok') ok++;
    if (r === 'gone') await db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(s.id);
  }
  return ok;
}

const mins = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + (m || 0); };
const hhmm = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const liters = (ml: number) => (ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** One pass: what is due now for everyone with a device, sent at most once per slot and day. */
export async function runReminders(now = new Date(), send: Sender = webPushSender) {
  const local = localDateTime(now.toISOString());
  const date = local.slice(0, 10);
  const nowMin = mins(local.slice(11, 16));
  const due = (at: number) => at <= nowMin && nowMin < at + WINDOW;
  const users = await db.prepare(`SELECT DISTINCT p.user_id AS id, s.water, s.water_every, s.water_from, s.water_to, s.meals, s.meal_lead, s.fasting,
    pr.reminder_slot, pr.training_days, pr.notifications
    FROM push_subscriptions p LEFT JOIN reminder_settings s ON s.user_id = p.user_id LEFT JOIN profiles pr ON pr.user_id = p.user_id`).all() as R[];
  let sent = 0;
  const once = async (userId: number, kind: string, ref: string, p: Push) => {
    const r = await db.prepare('INSERT IGNORE INTO reminder_sent (user_id, kind, ref, date) VALUES (?, ?, ?, ?)').run(userId, kind, ref, date);
    if (r.changes === 1) sent += await sendToUser(userId, p, send);
  };
  for (const u of users) {
    const water = u.water ?? 1, every = Math.max(30, u.water_every ?? 120), from = mins(u.water_from ?? '08:00'), to = mins(u.water_to ?? '21:00');
    const meals = u.meals ?? 1, lead = u.meal_lead ?? 0;
    // Fasting: when a scheduled fast starts, one hour before the end, and at the end. Any time of day.
    if (u.fasting ?? 1) {
      const fasts = await db.prepare('SELECT id, hours, started_at, planned_end, UNIX_TIMESTAMP(created_at) * 1000 AS created_ms FROM fasts WHERE user_id = ? AND ended_at IS NULL').all(u.id) as R[];
      for (const f of fasts) {
        const t = now.getTime(), start = Date.parse(f.started_at), end = Date.parse(f.planned_end);
        const hit = (at: number) => t >= at && t < at + 45 * 60_000;
        const clock = (ms: number) => localDateTime(new Date(ms).toISOString()).slice(11, 16);
        const url = '/jejum';
        // Only for a fast set for later: one started "now" needs no notice.
        if (start - Number(f.created_ms) > 5 * 60_000 && hit(start))
          await once(u.id, 'fast', `${f.id}s`, { title: `Jejum de ${f.hours} h começou ⏱️`, body: `Termina às ${clock(end)}. Pode água, café e chás sem açúcar ou adoçante.`, url, tag: `fast-${f.id}` });
        if (end - start > 2 * 3600_000 && hit(end - 3600_000))
          await once(u.id, 'fast', `${f.id}h`, { title: 'Falta 1 hora para o fim do jejum', body: `Você está quase lá: termina às ${clock(end)}. Beba água.`, url, tag: `fast-${f.id}` });
        if (hit(end))
          await once(u.id, 'fast', `${f.id}e`, { title: 'Jejum concluído! 🎉', body: `Você completou ${f.hours} h. Toque para encerrar e quebrar o jejum com calma.`, url, tag: `fast-${f.id}` });
      }
    }
    // Training: on the days chosen in onboarding, at the chosen time, if nothing was done yet today.
    const wk = slotTime(u.reminder_slot);
    const days = (() => { try { return JSON.parse(u.training_days ?? '[]') as number[]; } catch { return []; } })();
    const notif = (() => { try { return JSON.parse(u.notifications ?? '{}') as Record<string, boolean>; } catch { return {}; } })();
    if (wk && notif.reminders !== false && days.includes(weekdayIndex(date)) && due(mins(wk))) {
      const doneToday = await db.prepare('SELECT 1 FROM activities WHERE user_id = ? AND started_at LIKE ? LIMIT 1').get(u.id, `${date}%`);
      if (!doneToday) {
        const w = await db.prepare('SELECT id, letter, name FROM workouts WHERE user_id = ? AND template_id IS NULL AND weekday = ? ORDER BY position LIMIT 1').get(u.id, weekdayIndex(date)) as R | undefined;
        await once(u.id, 'workout', 'day', { title: 'Hoje é dia de treino 💪', body: w ? `${w.letter ? `Treino ${w.letter} · ` : ''}${w.name} te espera.` : 'Bora? Até um treino curto conta.', url: w ? `/treino/${w.id}` : '/iniciar-treino', tag: 'workout' });
      }
    }
    if (meals) {
      const rows = await db.prepare(`SELECT m.id, m.time, m.name, (SELECT title FROM meal_options o WHERE o.meal_id = m.id ORDER BY o.is_default DESC, o.position LIMIT 1) AS opt,
        EXISTS (SELECT 1 FROM meal_logs l WHERE l.meal_id = m.id AND l.date = ?) AS done FROM meals m WHERE m.user_id = ?`).all(date, u.id) as R[];
      for (const m of rows) {
        if (m.done || !/^\d{2}:\d{2}$/.test(m.time) || !due(mins(m.time) - lead)) continue;
        await once(u.id, 'meal', String(m.id), { title: `${m.name} · ${m.time}`, body: m.opt ? `No plano: ${m.opt}. Toque para ver as opções.` : 'Hora da refeição do seu plano. Toque para ver.', url: `/refeicao/${m.id}`, tag: `meal-${m.id}` });
      }
    }
    if (water) {
      const slot = from + Math.floor((nowMin - from) / every) * every;
      if (nowMin < from || slot > to || !due(slot)) continue;
      const t = await db.prepare('SELECT water_ml FROM nutrition_targets WHERE user_id = ?').get(u.id) as R | undefined;
      const goal = t?.water_ml || 2000;
      const drank = Number((await db.prepare('SELECT COALESCE(SUM(ml), 0) AS ml FROM water_logs WHERE user_id = ? AND date = ?').get(u.id, date) as R).ml);
      if (drank >= goal) continue;
      // Logged water a moment ago: no need to remind now.
      const recent = await db.prepare('SELECT 1 FROM water_logs WHERE user_id = ? AND date = ? AND created_at >= NOW() - INTERVAL 40 MINUTE LIMIT 1').get(u.id, date);
      if (recent) continue;
      await once(u.id, 'water', hhmm(slot), { title: 'Hora de beber água 💧', body: `Você bebeu ${liters(drank)} de ${liters(goal)} L hoje. Um copo agora ajuda.`, url: '/plano?tab=dieta', tag: 'water' });
    }
  }
  return sent;
}
