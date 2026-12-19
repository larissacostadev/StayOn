import { config } from './lib/config.js';
import cors from 'cors';
import express from 'express';
import { join } from 'node:path';
import { readStoredFile } from './lib/files.js';
import { errorHandler, HttpError } from './lib/http.js';
import { signUploadsInJson, verifySignedFile } from './lib/upload.js';
import { requireAuth } from './middleware/auth.js';
import { authPrivate, authPublic } from './routes/auth.js';
import { pro } from './routes/pro.js';
import { care } from './routes/care.js';
import { ai } from './routes/ai.js';
import { health } from './routes/health.js';
import { me } from './routes/me.js';
import { messages } from './routes/messages.js';
import { nutrition } from './routes/nutrition.js';
import { posts } from './routes/posts.js';
import { progress } from './routes/progress.js';
import { training } from './routes/training.js';
import { users } from './routes/users.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind a proxy in production (Render, Fly…), so req.ip is the real client for rate limits.
  if (config.isProdLike) app.set('trust proxy', 1);

  // Security headers: this API only serves JSON and files, never pages.
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; media-src 'self'; frame-ancestors 'none'");
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (config.isProdLike) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });
  // The phone app sends no Origin header; browsers only from the listed web origins.
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)) }));
  app.use(express.json({ limit: '1mb' }));

  // Private files: only with a valid, unexpired signature (the API hands out signed links).
  app.get('/uploads/:name', async (req, res, next) => {
    if (!verifySignedFile(req.params.name, req.query.e, req.query.s)) return next(new HttpError(404, 'Arquivo não encontrado ou link expirado.'));
    const f = await readStoredFile(req.params.name);
    if (!f) return next(new HttpError(404, 'Arquivo não encontrado.'));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.params.name.endsWith('.pdf')) res.setHeader('Content-Disposition', 'attachment');
    res.type(f.mime).send(f.data);
  });
  // Bundled public assets (exercise photos from the Free Exercise DB, demo documents).
  app.use('/static', express.static(join(config.apiRoot, 'static'), { maxAge: '30d' }));

  app.get('/health', (_req, res) => res.json({ ok: true, name: 'StayOn API' }));

  app.use(signUploadsInJson);
  app.use('/api/v1/auth', authPublic);

  const api = express.Router();
  api.use(requireAuth);
  api.use(authPrivate);
  api.use('/me', me);
  api.use(users);
  api.use(posts);
  api.use(training);
  api.use(nutrition);
  api.use(progress);
  api.use(messages);
  api.use(ai);
  api.use(health);
  api.use(pro);
  api.use(care);
  app.use('/api/v1', api);

  app.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  app.use(errorHandler);
  return app;
}
