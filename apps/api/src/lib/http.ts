import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodType } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown, public code?: string) {
    super(message);
  }
}

export const notFound = (what = 'Registro') => new HttpError(404, `${what} não encontrado.`);
export const forbidden = () => new HttpError(403, 'Você não tem permissão para isso.');

/** Validate a request body with a zod schema and return typed data. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, 'Confira os campos enviados.', result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  }
  return result.data;
}

export function idParam(req: Request, name = 'id'): number {
  const raw = req.params[name];
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Identificador inválido.');
  return n;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details, ...(err.code ? { code: err.code } : {}) });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Confira os campos enviados.', details: err.issues });
    return;
  }
  const e = err as { code?: string; message?: string };
  if (e?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    res.status(409).json({ error: 'Esse valor já está em uso.' });
    return;
  }
  if (e?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'Arquivo grande demais. O limite é 10 MB.' });
    return;
  }
  if (e?.code === 'LIMIT_UNEXPECTED_FILE' || e?.code === 'LIMIT_FILE_COUNT') {
    res.status(400).json({ error: 'Cada publicação aceita até 5 fotos ou vídeos.' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Algo deu errado no servidor. Tente de novo.' });
}
