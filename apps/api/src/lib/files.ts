import { db, tx } from '../db/index.js';

/**
 * Uploaded files (photos, videos, documents) are kept in the database: the free server has no permanent
 * disk. Each file is split in chunks, because TiDB limits one row to a few MB.
 */
const CHUNK = 2 * 1024 * 1024;

export async function putFile(name: string, mime: string, data: Buffer): Promise<void> {
  const chunks = Math.max(1, Math.ceil(data.length / CHUNK));
  await tx(async () => {
    await db.prepare('INSERT INTO files (name, mime, size, chunks) VALUES (?, ?, ?, ?)').run(name, mime, data.length, chunks);
    for (let i = 0; i < chunks; i++) {
      await db.prepare('INSERT INTO file_chunks (name, seq, data) VALUES (?, ?, ?)').run(name, i, data.subarray(i * CHUNK, (i + 1) * CHUNK));
    }
  });
}

export async function readStoredFile(name: string): Promise<{ mime: string; data: Buffer } | null> {
  const f = await db.prepare('SELECT mime, chunks FROM files WHERE name = ?').get<{ mime: string; chunks: number }>(name);
  if (!f) return null;
  const parts = await db.prepare('SELECT data FROM file_chunks WHERE name = ? ORDER BY seq').all<{ data: Buffer }>(name);
  if (parts.length !== f.chunks) return null;
  return { mime: f.mime, data: Buffer.concat(parts.map((p) => p.data)) };
}

export async function removeStoredFile(name: string): Promise<void> {
  await db.prepare('DELETE FROM files WHERE name = ?').run(name); // chunks go with it (ON DELETE CASCADE)
}

/** How many files are stored (used by the tests). */
export async function storedFileNames(): Promise<string[]> {
  return (await db.prepare('SELECT name FROM files').all<{ name: string }>()).map((r) => r.name);
}
