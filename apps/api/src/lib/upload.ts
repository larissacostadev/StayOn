import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { config } from './config.js';
import { putFile, readStoredFile, removeStoredFile } from './files.js';
import { HttpError } from './http.js';


// =========================================================== what a file really is (magic bytes)

type Kind = { mime: string; ext: string; group: 'image' | 'video' | 'pdf' };

/** Detects the type from the file's first bytes. The name and the MIME the client sends are ignored. */
export function sniff(buf: Buffer): Kind | null {
  const ascii = (a: number, b: number) => buf.subarray(a, b).toString('latin1');
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: '.jpg', group: 'image' };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: '.png', group: 'image' };
  if (buf.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { mime: 'image/webp', ext: '.webp', group: 'image' };
  if (buf.length >= 5 && ascii(0, 5) === '%PDF-') return { mime: 'application/pdf', ext: '.pdf', group: 'pdf' };
  if (buf.length >= 12 && ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (['heic', 'heix', 'mif1', 'msf1', 'hevc', 'heim', 'heis'].includes(brand)) return { mime: 'image/heic', ext: '.heic', group: 'image' };
    if (brand === 'qt  ') return { mime: 'video/quicktime', ext: '.mov', group: 'video' };
    if (['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V ', 'dash', 'MSNV'].includes(brand)) return { mime: 'video/mp4', ext: '.mp4', group: 'video' };
  }
  return null;
}

// =========================================================== removing metadata (location, camera)

/** JPEG: drops APP1 (EXIF with GPS, XMP) and APP13 (IPTC) segments. Pixels are untouched. */
function stripJpeg(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length && buf[i] === 0xff) {
    const marker = buf[i + 1];
    if (marker === 0xda) break; // start of scan: image data follows
    const len = buf.readUInt16BE(i + 2);
    if (marker !== 0xe1 && marker !== 0xed) out.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  out.push(buf.subarray(i));
  return Buffer.concat(out);
}

/** PNG: drops text, EXIF and timestamp chunks. */
function stripPng(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.subarray(i + 4, i + 8).toString('latin1');
    const end = i + 12 + len;
    if (!['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'].includes(type)) out.push(buf.subarray(i, end));
    i = end;
  }
  return Buffer.concat(out);
}

// =========================================================== upload middleware

type Allow = 'media' | 'image' | 'document';
const ALLOWED: Record<Allow, Kind['group'][]> = { media: ['image', 'video'], image: ['image'], document: ['pdf', 'image'] };
const MESSAGES: Record<Allow, string> = {
  media: 'Formato não suportado. Envie fotos (JPG, PNG) ou vídeos (MP4).',
  image: 'Envie uma imagem (JPG ou PNG).',
  document: 'Envie um PDF ou uma foto (JPG, PNG).',
};

/**
 * Files arrive in memory, are checked by content, have metadata removed, and only then are written
 * to the database with a random name chosen by the server. Never executed, never served with a client name.
 */
function secure(allow: Allow): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : [];
    const kinds = files.map((f) => sniff(f.buffer));
    if (kinds.some((k) => !k || !ALLOWED[allow].includes(k.group))) return next(new HttpError(415, MESSAGES[allow]));
    (async () => {
      for (const [i, f] of files.entries()) {
        const k = kinds[i]!;
        const data = k.mime === 'image/jpeg' ? stripJpeg(f.buffer) : k.mime === 'image/png' ? stripPng(f.buffer) : f.buffer;
        const name = `${randomUUID()}${k.ext}`;
        await putFile(name, k.mime, data);
        Object.assign(f, { filename: name, mimetype: k.mime, size: data.length, buffer: Buffer.alloc(0) });
      }
    })().then(() => next(), next);
  };
}

/** Multer then the content check, as one handler. */
const chain = (a: RequestHandler, b: RequestHandler): RequestHandler => (req, res, next) => a(req, res, (e?: unknown) => (e ? next(e) : b(req, res, next)));

const mem = (maxMb: number, files: number) => multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * 1024 * 1024, files, fields: 20 } });
const mediaM = mem(10, 5), docM = mem(15, 1);

/** Photos and videos (posts, profile photo, meal photo): up to 10 MB each. */
export const upload = {
  single: (field: string, allow: Allow = 'media') => chain(mediaM.single(field), secure(allow)),
  array: (field: string, max: number) => chain(mediaM.array(field, max), secure('media')),
};
/** Attachments about a client: a PDF or a photo of an exam, up to 15 MB. */
export const docUpload = { single: (field: string) => chain(docM.single(field), secure('document')) };

/** Voice clips for dictation: checked by content, kept only in memory, never written to disk. */
export function sniffAudio(buf: Buffer): { mime: string; ext: string } | null {
  const ascii = (a: number, b: number) => buf.subarray(a, b).toString('latin1');
  if (buf.length >= 12 && ascii(4, 8) === 'ftyp') return { mime: 'audio/mp4', ext: '.m4a' }; // iOS/Android .m4a (AAC)
  if (buf.length >= 4 && buf.readUInt32BE(0) === 0x1a45dfa3) return { mime: 'audio/webm', ext: '.webm' }; // browsers
  if (buf.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return { mime: 'audio/wav', ext: '.wav' };
  if (buf.length >= 4 && ascii(0, 4) === 'OggS') return { mime: 'audio/ogg', ext: '.ogg' };
  if (buf.length >= 3 && (ascii(0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0))) return { mime: 'audio/mpeg', ext: '.mp3' };
  return null;
}
const audioM = mem(5, 1);
export const audioUpload = (field: string) => chain(audioM.single(field), (req, _res, next) => {
  if (!req.file) return next(new HttpError(400, 'Envie o áudio.'));
  const k = sniffAudio(req.file.buffer);
  if (!k) return next(new HttpError(415, 'Formato de áudio não suportado.'));
  Object.assign(req.file, { mimetype: k.mime, originalname: `fala${k.ext}` });
  next();
});

export const publicUrl = (filename: string) => `/uploads/${filename}`;

/** Remove a file we stored, given its stored URL. Ignores URLs we don't own. */
export async function deleteUpload(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith('/uploads/')) return;
  const name = url.slice('/uploads/'.length).split('?')[0];
  if (!/^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(name)) return;
  await removeStoredFile(name).catch((e) => console.error('Falha ao apagar arquivo:', (e as Error).message));
}

/** The stored bytes of one of our files, given its stored URL (for the AI to read an exam). */
export async function uploadBytes(url: string): Promise<Buffer | null> {
  if (!url.startsWith('/uploads/')) return null;
  return (await readStoredFile(url.slice('/uploads/'.length).split('?')[0]))?.data ?? null;
}

// =========================================================== signed, expiring links

const HOUR = 3600_000;
const sign = (name: string, exp: number) => createHmac('sha256', config.filesSecret).update(`${name}.${exp}`).digest('base64url');

/**
 * Files are private: /uploads only answers with a valid signature. Links expire in 1 to 2 hours
 * (rounded to the hour, so the same link is reused and phones can cache the image).
 */
export function signedUrl(path: string): string {
  const name = path.slice('/uploads/'.length);
  const exp = (Math.floor(Date.now() / HOUR) + 2) * HOUR;
  return `${path}?e=${exp}&s=${sign(name, exp)}`;
}

export function verifySignedFile(name: string, e: unknown, s: unknown): boolean {
  const exp = Number(e);
  if (!/^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(name) || !Number.isFinite(exp) || exp < Date.now() || typeof s !== 'string') return false;
  const want = Buffer.from(sign(name, exp)), got = Buffer.from(s);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Wraps res.json so every "/uploads/…" path in an answer goes out as a signed link. */
export function signUploadsInJson(_req: Request, res: Response, next: NextFunction) {
  const json = res.json.bind(res);
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return v.startsWith('/uploads/') && !v.includes('?') ? signedUrl(v) : v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  res.json = (body: unknown) => json(walk(body));
  next();
}
