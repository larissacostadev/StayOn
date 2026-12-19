import type { Request, Response } from 'express';
import { config } from './config.js';
import { REFRESH_TTL, type Tokens } from '../services/auth.js';

/**
 * Web app (PWA) sessions. The phone keeps tokens in the Keychain; a browser has no safe equivalent,
 * so there the refresh token lives only in an HttpOnly cookie that page scripts can't read, and the
 * access token (15 min) only in memory.
 * - Path /api/v1/auth: the cookie goes only to refresh and logout, never to other routes.
 * - SameSite=Strict + the x-stayon-web header (which other sites can't send without passing CORS):
 *   no other site can use the cookie.
 */
const NAME = 'stayon_rt';
const PATH = '/api/v1/auth';
const MAX_AGE_S = REFRESH_TTL / 1000;

export const isWeb = (req: Request) => req.header('x-stayon-web') === '1';

export function readWebCookie(req: Request): string | undefined {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === NAME) return decodeURIComponent(v.join('=')) || undefined;
  }
  return undefined;
}

const attrs = (maxAge: number) => `Path=${PATH}; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${config.isProdLike ? '; Secure' : ''}`;

export function clearWebCookie(res: Response) {
  res.append('Set-Cookie', `${NAME}=; ${attrs(0)}`);
}

/** Answers a sign-in, sign-up or refresh. On the web the refresh token goes in the cookie, not the body. */
export function sendTokens(req: Request, res: Response, tokens: Tokens, user: { id: number; role: string }) {
  if (!isWeb(req)) { res.json({ ...tokens, user }); return; }
  res.append('Set-Cookie', `${NAME}=${encodeURIComponent(tokens.refreshToken)}; ${attrs(MAX_AGE_S)}`);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ...tokens, refreshToken: '', user });
}
