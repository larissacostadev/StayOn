import cors from 'cors';
import express from 'express';
import { join } from 'node:path';
import { API_ROOT, UPLOADS_DIR } from './db/paths.js';
import { errorHandler } from './lib/http.js';
import { currentUser } from './middleware/auth.js';
import { pro } from './routes/pro.js';
import { care } from './routes/care.js';
import { ai } from './routes/ai.js';
import { me } from './routes/me.js';
import { messages } from './routes/messages.js';
import { nutrition } from './routes/nutrition.js';
import { posts } from './routes/posts.js';
import { progress } from './routes/progress.js';
import { training } from './routes/training.js';
import { users } from './routes/users.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));
  // Bundled exercise photos (Free Exercise DB, public domain)
  app.use('/static', express.static(join(API_ROOT, 'static'), { maxAge: '30d' }));

  app.get('/health', (_req, res) => res.json({ ok: true, name: 'StayOn API', aiProvider: process.env.AI_PROVIDER === 'anthropic' && process.env.ANTHROPIC_API_KEY ? 'anthropic' : 'demo' }));

  const api = express.Router();
  api.use(currentUser);
  api.use('/me', me);
  api.use(users);
  api.use(posts);
  api.use(training);
  api.use(nutrition);
  api.use(progress);
  api.use(messages);
  api.use(ai);
  api.use(pro);
  api.use(care);
  app.use('/api/v1', api);

  app.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  app.use(errorHandler);
  return app;
}
