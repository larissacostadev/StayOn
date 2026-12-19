import type { NextFunction, Request, Response } from 'express';
import { db } from '../db/index.js';
import { HttpError } from './http.js';

/**
 * Small fixed-window rate limiter kept in memory (one API process). Enough for this stage; with
 * several servers it moves to a shared store. Keyed by client IP unless `key` says otherwise.
 */
export function rateLimit({ windowMs, max, name, key }: { windowMs: number; max: number; name: string; key?: (req: Request) => string }) {
  const hits = new Map<string, { n: number; reset: number }>();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset <= now) hits.delete(k); }, windowMs).unref();
  return (req: Request, res: Response, next: NextFunction) => {
    const k = `${name}:${key ? key(req) : clientIp(req)}`;
    const now = Date.now();
    let h = hits.get(k);
    if (!h || h.reset <= now) { h = { n: 0, reset: now + windowMs }; hits.set(k, h); }
    h.n += 1;
    if (h.n > max) {
      const wait = Math.ceil((h.reset - now) / 1000);
      res.setHeader('Retry-After', String(wait));
      return next(new HttpError(429, `Muitas tentativas. Tente de novo em ${wait < 90 ? `${wait} segundos` : `${Math.ceil(wait / 60)} minutos`}.`));
    }
    next();
  };
}

export const clientIp = (req: Request) => req.ip ?? req.socket.remoteAddress ?? 'unknown';

// ------------------------------------------------ persistent counters (survive restarts), per e-mail

/** Records one event (failed login, code request) for a key. */
export async function countEvent(key: string) {
  await db.prepare('INSERT INTO auth_events (`key`, at) VALUES (?, ?)').run(key, Date.now());
}

/** How many events this key had in the last `windowMs`. */
export async function eventsSince(key: string, windowMs: number): Promise<number> {
  return (await db.prepare('SELECT COUNT(*) AS n FROM auth_events WHERE `key` = ? AND at > ?').get(key, Date.now() - windowMs) as { n: number }).n;
}

export async function clearEvents(key: string) {
  await db.prepare('DELETE FROM auth_events WHERE `key` = ?').run(key);
}

/** Old counters are useless after a day. */
export async function pruneEvents() {
  await db.prepare('DELETE FROM auth_events WHERE at < ?').run(Date.now() - 24 * 3600_000);
}
