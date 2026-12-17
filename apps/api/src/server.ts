import { networkInterfaces } from 'node:os';
import { createApp } from './app.js';
import { db } from './db/index.js';

// Load apps/api/.env if present (Node 22 built-in).
try { process.loadEnvFile?.(new URL('../.env', import.meta.url).pathname); } catch { /* no .env: fine */ }

const PORT = Number(process.env.PORT ?? 4000);

const seeded = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n > 0;
if (!seeded) {
  console.warn('⚠️  Banco vazio. Rode "npm run seed" (na pasta apps/api) para criar a usuária demo.');
}

createApp().listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n!.address);
  console.log(`StayOn API rodando na porta ${PORT}`);
  for (const ip of ips) console.log(`  → http://${ip}:${PORT}/health  (use este endereço no celular)`);
});
