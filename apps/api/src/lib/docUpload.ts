import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { UPLOADS_DIR } from '../db/paths.js';
import { HttpError } from './http.js';

const DOCS: Record<string, string> = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif' };

/** Attachments about a client: PDF or photo of an exam, up to 15 MB. */
export const docUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname || '').toLowerCase() || DOCS[file.mimetype] || '.bin'}`),
  }),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (DOCS[file.mimetype]) cb(null, true);
    else cb(new HttpError(415, 'Envie um PDF ou uma foto (JPG, PNG, HEIC).'));
  },
});
