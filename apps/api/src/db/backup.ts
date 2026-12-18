/**
 * Consistent copy of the database, safe while the API is running (SQLite VACUUM INTO).
 * Usage: npm run db:backup     → data/backups/stayon-AAAA-MM-DD-HHMM.db (keeps the latest 14)
 * Restore: stop the API and copy a backup over data/stayon.db.
 */
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { db, DATA_DIR } from './index.js';

const dir = join(DATA_DIR, 'backups');
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace('T', '-').replace(':', '');
const file = join(dir, `stayon-${stamp}.db`);
db.prepare('VACUUM INTO ?').run(file);
const ok = (db.prepare('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check;
console.log(`Backup salvo em ${file} (verificação do banco: ${ok})`);

const old = readdirSync(dir).filter((f) => /^stayon-.*\.db$/.test(f)).sort().reverse().slice(14);
for (const f of old) rmSync(join(dir, f), { force: true });
