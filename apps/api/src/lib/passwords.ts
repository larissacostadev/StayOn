import { createHash, createHmac, randomBytes, randomInt, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { config } from './config.js';

/**
 * Password hashing with scrypt (memory-hard, built into Node: no native add-on to install).
 * Parameters follow the OWASP Password Storage Cheat Sheet (N=2^15, r=8, p=3, about 32 MB per hash).
 * Format: scrypt2$N$r$p$salt$hash. Older "scrypt:salt:hash" values (N=2^14) still verify and are
 * upgraded on the next successful login.
 */
const N = 2 ** 15, R = 8, P = 3, KEYLEN = 32;
const maxmem = (n: number, r: number, p: number) => 128 * n * r * p * 2;

function scryptAsync(pwd: string, salt: string, n: number, r: number, p: number, keylen = KEYLEN): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(pwd, salt, keylen, { N: n, r, p, maxmem: maxmem(n, r, p) }, (e, k) => (e ? reject(e) : resolve(k))));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('base64url');
  const key = await scryptAsync(password.normalize('NFKC'), salt, N, R, P);
  return `scrypt2$${N}$${R}$${P}$${salt}$${key.toString('base64url')}`;
}

/** Synchronous variant, only for the seed script. */
export function hashPasswordSync(password: string): string {
  const salt = randomBytes(16).toString('base64url');
  const key = scryptSync(password.normalize('NFKC'), salt, KEYLEN, { N, r: R, p: P, maxmem: maxmem(N, R, P) });
  return `scrypt2$${N}$${R}$${P}$${salt}$${key.toString('base64url')}`;
}

// A real hash of a random password: checking an unknown e-mail costs the same time as a real account.
const DUMMY = hashPasswordSync(randomBytes(12).toString('hex'));

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const value = stored || DUMMY;
  let ok = false;
  if (value.startsWith('scrypt2$')) {
    const [, n, r, p, salt, hash] = value.split('$');
    const key = await scryptAsync(password.normalize('NFKC'), salt, Number(n), Number(r), Number(p));
    const want = Buffer.from(hash, 'base64url');
    ok = key.length === want.length && timingSafeEqual(key, want);
  } else if (value.startsWith('scrypt:')) {
    const [, salt, hash] = value.split(':');
    const key = await scryptAsync(password, salt, 2 ** 14, 8, 1);
    const want = Buffer.from(hash, 'hex');
    ok = key.length === want.length && timingSafeEqual(key, want);
  }
  return ok && !!stored;
}

export const needsRehash = (stored: string | null | undefined) => !stored?.startsWith(`scrypt2$${N}$${R}$${P}$`);

/** Very common passwords, refused in any new password. */
const COMMON = new Set(['12345678', '123456789', '1234567890', 'password', 'password1', 'senha123', 'senha1234', 'qwerty123', '11111111', '00000000', 'abc12345', 'iloveyou', 'admin123', 'stayon123', 'brasil123', 'mudar123', '87654321', 'abcd1234', 'aa123456', 'q1w2e3r4']);

/** Policy for every new password (sign up, change, reset). Returns a message, or null when it is fine. */
export function passwordProblem(password: string, email?: string | null): string | null {
  if (password.length < 8) return 'Use pelo menos 8 caracteres.';
  if (password.length > 128) return 'Use no máximo 128 caracteres.';
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) return 'Misture letras e números.';
  if (COMMON.has(password.toLowerCase())) return 'Essa senha é muito comum. Escolha outra.';
  const local = email?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && password.toLowerCase().includes(local)) return 'A senha não pode conter o seu e-mail.';
  return null;
}

// ---------------------------------------------------------------- tokens and one-time codes

/** Random opaque token (256 bits). Only its SHA-256 is stored. */
export const newToken = (prefix: string) => `${prefix}_${randomBytes(32).toString('base64url')}`;
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** 8-character one-time code (about 40 bits) without look-alike characters, shown as "K7PX-2MQD". */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode(): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}
export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Codes are short, so they are hashed with a server-side secret (HMAC): a leaked table can't be brute-forced offline. */
export const hashCode = (code: string) => createHmac('sha256', config.authPepper).update(normalizeCode(code)).digest('hex');
export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}
