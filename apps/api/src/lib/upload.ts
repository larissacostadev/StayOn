import multer from 'multer';
import { mkdirSync, rmSync } from 'node:fs';
import { extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { UPLOADS_DIR } from '../db/paths.js';
import { HttpError } from './http.js';

mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp', 'video/mp4', 'video/quicktime']);

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname || '').toLowerCase() || guessExt(file.mimetype)}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED.has(file.mimetype)) cb(null, true);
    else cb(new HttpError(415, 'Formato não suportado. Use JPG, PNG, HEIC ou MP4.'));
  },
});

function guessExt(mime: string) {
  return ({ 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'video/mp4': '.mp4', 'video/quicktime': '.mov' } as Record<string, string>)[mime] ?? '.jpg';
}

export const publicUrl = (filename: string) => `/uploads/${filename}`;

/** Remove a file we stored, given its public URL. Ignores URLs we don't own. */
export function deleteUpload(url: string | null | undefined) {
  if (!url || !url.startsWith('/uploads/')) return;
  const name = url.slice('/uploads/'.length);
  if (name.includes('/') || name.includes('..')) return;
  rmSync(join(UPLOADS_DIR, name), { force: true });
}
