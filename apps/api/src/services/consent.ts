import { db, tx } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { deleteUpload } from '../lib/upload.js';

export const PRIVACY_VERSION = '2026-12';
export const PURPOSES = ['terms', 'health', 'ai'] as const;
export type Purpose = (typeof PURPOSES)[number];

type R = Record<string, any>;

export async function recordConsent(userId: number, purpose: Purpose, granted: boolean, version = PRIVACY_VERSION) {
  await db.prepare('INSERT INTO consents (user_id, purpose, version, granted) VALUES (?, ?, ?, ?)').run(userId, purpose, version, granted ? 1 : 0);
}

/** Latest decision per purpose. A purpose never answered counts as not granted. */
export async function consentState(userId: number) {
  const rows = await db.prepare(`SELECT c.purpose, c.granted, c.version, c.created_at FROM consents c
    WHERE c.user_id = ? AND c.id = (SELECT MAX(id) FROM consents WHERE user_id = c.user_id AND purpose = c.purpose)`).all(userId) as R[];
  const out = {} as Record<Purpose, { granted: boolean; version: string | null; at: string | null }>;
  for (const p of PURPOSES) {
    const r = rows.find((x) => x.purpose === p);
    out[p] = { granted: !!r?.granted, version: r?.version ?? null, at: r?.created_at ?? null };
  }
  return out;
}

export async function hasConsent(userId: number, purpose: Purpose) {
  const r = await db.prepare('SELECT granted FROM consents WHERE user_id = ? AND purpose = ? ORDER BY id DESC LIMIT 1').get(userId, purpose) as R | undefined;
  return !!r?.granted;
}

/** Health data (sensitive under LGPD art. 11) is only stored while the person allows it. */
export async function requireHealthConsent(userId: number, forClient = false) {
  if (await hasConsent(userId, 'health')) return;
  throw new HttpError(403, forClient
    ? 'Esta pessoa desativou o uso de dados de saúde no StayOn. Peça para ela reativar em Configurações > Privacidade e dados.'
    : 'Você desativou o uso de dados de saúde. Para registrar, reative em Configurações > Privacidade e dados.');
}

/** Upload URLs that belong to the user's health records (meal photos, exam files they're the client of). */
async function healthFiles(userId: number) {
  return [
    ...(await db.prepare('SELECT photo_url AS u FROM meal_logs WHERE user_id = ? AND photo_url IS NOT NULL').all(userId) as R[]),
    ...(await db.prepare('SELECT url AS u FROM client_files WHERE client_id = ?').all(userId) as R[]),
  ].map((r) => r.u as string);
}

/** Erases health records: measurements, meal check-ins and photos, water, fasts, files kept by professionals, AI notes about them. */
export async function deleteHealthData(userId: number) {
  const files = await healthFiles(userId);
  const counts = await tx(async () => ({
    measurements: (await db.prepare('DELETE FROM measurements WHERE user_id = ?').run(userId)).changes,
    mealLogs: (await db.prepare('DELETE FROM meal_logs WHERE user_id = ?').run(userId)).changes,
    water: (await db.prepare('DELETE FROM water_logs WHERE user_id = ?').run(userId)).changes,
    fasts: (await db.prepare('DELETE FROM fasts WHERE user_id = ?').run(userId)).changes,
    deviceData: (await db.prepare('DELETE FROM health_samples WHERE user_id = ?').run(userId)).changes,
    files: (await db.prepare('DELETE FROM client_files WHERE client_id = ?').run(userId)).changes,
    aiNotes: (await db.prepare('DELETE FROM client_ai_messages WHERE client_id = ?').run(userId)).changes,
  }));
  files.forEach(deleteUpload);
  return counts;
}

/** Every uploaded file tied to the account, so deleting it leaves nothing on disk. */
export async function accountFiles(userId: number) {
  const q = async (sql: string, ...a: unknown[]) => (await db.prepare(sql).all(...a) as R[]).map((r) => r.u as string | null);
  return [
    ...await q('SELECT avatar_url AS u FROM profiles WHERE user_id = ?', userId),
    ...await q('SELECT m.url AS u FROM post_media m JOIN posts p ON p.id = m.post_id WHERE p.user_id = ?', userId),
    ...await q('SELECT photo_url AS u FROM meal_logs WHERE user_id = ?', userId),
    ...await q('SELECT url AS u FROM client_files WHERE client_id = ? OR pro_id = ?', userId, userId),
    ...await q('SELECT media_url AS u FROM exercises WHERE owner_id = ? UNION ALL SELECT media_url_2 FROM exercises WHERE owner_id = ?', userId, userId),
  ].filter((u): u is string => !!u);
}
