import type { NextFunction, Request, Response } from 'express';
import { db } from '../db/index.js';
import { HttpError } from '../lib/http.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId: number;
    }
  }
}

/**
 * MVP: there is no login yet. Every request acts as the demo user (or the user in the
 * `x-user-id` header, useful for tests). When real auth arrives, replace this middleware
 * with token verification; routes already read `req.userId` only.
 */
export function currentUser(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('x-user-id');
  const demoId = Number(process.env.DEMO_USER_ID ?? 0) || (db.prepare(`SELECT user_id FROM profiles WHERE username = 'biamartins'`).get() as { user_id: number } | undefined)?.user_id;
  const id = header ? Number(header) : demoId;
  if (!id) return next(new HttpError(503, 'Banco sem dados. Rode "npm run seed" na pasta apps/api.'));
  const exists = db.prepare('SELECT 1 FROM users WHERE id = ?').get(id);
  if (!exists) return next(new HttpError(401, 'Usuário não encontrado.'));
  req.userId = id;
  next();
}
