import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { HttpError, parse } from '../lib/http.js';
import { runReminders, sendToUser, vapidKeys } from '../services/reminders.js';

/** Notification devices and reminder settings of the signed-in person. */
export const reminders = Router();
type R = Record<string, any>;

const DEFAULTS = { water: true, waterEvery: 120, waterFrom: '08:00', waterTo: '21:00', meals: true, mealLead: 0, fasting: true };
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário no formato HH:MM');
const settingsSchema = z.object({
  water: z.boolean(), waterEvery: z.number().int().min(30).max(360), waterFrom: time, waterTo: time,
  meals: z.boolean(), mealLead: z.number().int().min(0).max(60), fasting: z.boolean(),
}).partial();

async function settingsOf(userId: number) {
  const s = await db.prepare('SELECT * FROM reminder_settings WHERE user_id = ?').get(userId) as R | undefined;
  const devices = (await db.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?').get(userId) as R).n as number;
  return {
    ...(s ? { water: !!s.water, waterEvery: s.water_every, waterFrom: s.water_from, waterTo: s.water_to, meals: !!s.meals, mealLead: s.meal_lead, fasting: !!s.fasting } : DEFAULTS),
    devices, publicKey: (await vapidKeys()).publicKey,
  };
}

reminders.get('/reminders', async (req, res) => { res.json(await settingsOf(req.userId)); });

reminders.put('/reminders', async (req, res) => {
  const b = parse(settingsSchema, req.body);
  const cur = await settingsOf(req.userId);
  const n = { ...cur, ...b };
  if (n.waterFrom >= n.waterTo) throw new HttpError(400, 'O fim tem que ser depois do início.');
  await db.prepare(`INSERT INTO reminder_settings (user_id, water, water_every, water_from, water_to, meals, meal_lead, fasting) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE water = VALUES(water), water_every = VALUES(water_every), water_from = VALUES(water_from), water_to = VALUES(water_to), meals = VALUES(meals), meal_lead = VALUES(meal_lead), fasting = VALUES(fasting)`)
    .run(req.userId, n.water ? 1 : 0, n.waterEvery, n.waterFrom, n.waterTo, n.meals ? 1 : 0, n.mealLead, n.fasting ? 1 : 0);
  res.json(await settingsOf(req.userId));
});

const subSchema = z.object({ endpoint: z.string().url().max(700).startsWith('https://'), keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }) });

/** This device starts getting reminders. The same browser re-subscribing just moves to this account. */
reminders.post('/push/subscribe', async (req, res) => {
  const b = parse(subSchema, req.body);
  await db.prepare(`INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), p256dh = VALUES(p256dh), auth = VALUES(auth)`).run(req.userId, b.endpoint, b.keys.p256dh, b.keys.auth);
  res.status(201).json(await settingsOf(req.userId));
});

reminders.post('/push/unsubscribe', async (req, res) => {
  const b = parse(z.object({ endpoint: z.string().max(700) }), req.body);
  await db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?').run(req.userId, b.endpoint);
  res.json(await settingsOf(req.userId));
});

reminders.post('/push/test', async (req, res) => {
  const ok = await sendToUser(req.userId, { title: 'StayOn ✓', body: 'Lembretes ligados. É assim que eles vão aparecer.', url: '/plano?tab=dieta', tag: 'test' });
  res.json({ sent: ok });
});

/**
 * Public: runs the reminder pass. Called every few minutes by the scheduled ping that also wakes
 * the free server. It only sends what is due and never twice, and runs at most once a minute.
 */
let lastRun = 0;
export async function cronReminders() {
  if (Date.now() - lastRun < 50_000) return { skipped: true, sent: 0 };
  lastRun = Date.now();
  return { skipped: false, sent: await runReminders() };
}
