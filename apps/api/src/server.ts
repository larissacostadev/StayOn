import { config } from './lib/config.js';
import { networkInterfaces } from 'node:os';
import { createApp } from './app.js';
import { cronReminders } from './routes/reminders.js';
import { db } from './db/index.js';
import { pruneEvents } from './lib/rateLimit.js';
import { pruneSessions } from './services/auth.js';

const PORT = config.PORT;

// Housekeeping: expired sessions, codes and throttling counters.
const prune = async () => { try { await pruneSessions(); await pruneEvents(); } catch (e) { console.error(e); } };
await prune();
setInterval(prune, 3600_000).unref();
// Water and meal reminders, every minute while the server is awake (the scheduled ping wakes it).
setInterval(() => { cronReminders().catch((e) => console.error('lembretes', e)); }, 60_000).unref();

const seeded = (await db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n > 0;
if (!seeded && !config.isProdLike) {
  console.warn('⚠️  Banco vazio. Rode "npm run seed" (na pasta apps/api) para criar a usuária demo.');
}

createApp().listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n!.address);
  console.log(`StayOn API rodando na porta ${PORT}`);
  if (!config.isProdLike) for (const ip of ips) console.log(`  → http://${ip}:${PORT}/health  (use este endereço no celular)`);
});
