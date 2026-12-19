/**
 * Copy of every table as JSON (works with TiDB Cloud and any MySQL, while the API is running).
 * Usage: npm run db:backup     → data/backups/stayon-AAAA-MM-DD-HHMM.json (keeps the latest 14)
 * TiDB Cloud also keeps its own automatic backups; this file is an extra copy you control.
 * Stored files (file_chunks) are included as base64.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { db, DATA_DIR, pool } from './index.js';

const dir = join(DATA_DIR, 'backups');
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace('T', '-').replace(':', '');
const file = join(dir, `stayon-${stamp}.json`);

const tables = (await db.prepare('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name').all<{ t: string }>()).map((r) => r.t);
const out: Record<string, unknown[]> = {};
for (const t of tables) {
  const rows = await db.prepare(`SELECT * FROM \`${t}\``).all();
  out[t] = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Buffer.isBuffer(v) ? { base64: v.toString('base64') } : v])));
}
writeFileSync(file, JSON.stringify({ createdAt: new Date().toISOString(), tables: out }));
console.log(`Backup salvo em ${file} (${tables.length} tabelas)`);

const old = readdirSync(dir).filter((f) => /^stayon-.*\.json$/.test(f)).sort().reverse().slice(14);
for (const f of old) rmSync(join(dir, f), { force: true });
await pool.end();
