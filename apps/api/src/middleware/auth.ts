import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/http.js';
import { sessionForAccess } from '../services/auth.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId: number;
      sessionId: string;
    }
  }
}

/**
 * Every /api/v1 route (except /auth sign-in, sign-up, refresh and password recovery) needs a valid
 * access token: "Authorization: Bearer sa_…". The user always comes from the session, never from
 * anything the client sends.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const m = /^Bearer (sa_[A-Za-z0-9_-]{20,})$/.exec(req.header('authorization') ?? '');
  const s = m ? await sessionForAccess(m[1]) : null;
  if (!s) return next(new HttpError(401, 'Sua sessão terminou. Entre de novo.'));
  req.userId = s.userId;
  req.sessionId = s.id;
  next();
}
