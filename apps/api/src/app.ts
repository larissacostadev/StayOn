import { config } from './lib/config.js';
import cors from 'cors';
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readStoredFile } from './lib/files.js';
import { errorHandler, HttpError } from './lib/http.js';
import { signUploadsInJson, verifySignedFile } from './lib/upload.js';
import { requireAuth } from './middleware/auth.js';
import { authPrivate, authPublic } from './routes/auth.js';
import { pro } from './routes/pro.js';
import { care } from './routes/care.js';
import { cronReminders, reminders } from './routes/reminders.js';
import { fasting } from './routes/fasting.js';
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

  // Security headers. The API answers JSON and files; the web app (below) gets its own page policy.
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
  // credentials: the web preview in development (localhost:8081) keeps its session cookie for the API.
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)), credentials: true }));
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
  // Reminders: the scheduled ping (GitHub Actions) wakes the free server and sends what is due.
  app.post('/cron/reminders', async (_req, res, next) => { try { res.json(await cronReminders()); } catch (e) { next(e); } });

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
  api.use(reminders);
  api.use(fasting);
  app.use('/api/v1', api);

  // The web app (PWA), built by `npm run build:web` into apps/api/web. Same address as the API, so the
  // session cookie is first-party (Safari on the iPhone blocks cookies between different sites).
  const webDir = join(config.apiRoot, 'web');
  if (existsSync(join(webDir, 'index.html'))) {
    const page = (res: express.Response) => {
      res.setHeader('Content-Security-Policy', [
        "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
        "media-src 'self' blob:", "font-src 'self' data:", "connect-src 'self' blob:", "worker-src 'self' blob:",
        "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
      ].join('; '));
      // Camera, microphone (dictation) and location (GPS runs) only for this site.
      res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
    };
    app.use(express.static(webDir, {
      index: false,
      setHeaders: (res, path) => {
        page(res as express.Response);
        // Bundles have a content hash in the name: cache for a year. Everything else: revalidate.
        res.setHeader('Cache-Control', path.includes(`${join('_expo', 'static')}`) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }));
    const index = join(webDir, 'index.html');
    app.get(/^\/(?!api\/|uploads\/|static\/|health$).*/, (req, res, next) => {
      if (!req.accepts('html')) return next();
      page(res);
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(index);
    });
  }

  app.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  app.use(errorHandler);
  return app;
}
