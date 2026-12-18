import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Where the API lives. In development the phone talks to the same computer that runs Metro:
 * we read its IP from the Expo dev server address and use port 4000.
 * Override with EXPO_PUBLIC_API_URL (e.g. http://192.168.0.10:4000) in apps/mobile/.env.
 */
function resolveBaseUrl(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, '');
  const hostUri = Constants.expoConfig?.hostUri ?? (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } }).manifest2?.extra?.expoGo?.debuggerHost;
  const host = hostUri?.split(':')[0];
  if (host) return `http://${host}:4000`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

export const API_URL = resolveBaseUrl();
const BASE = `${API_URL}/api/v1`;

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: { path?: string; message: string }[]) { super(message); }
  fieldError(path: string) { return this.details?.find((d) => d.path === path)?.message; }
}

/** Absolute URL for a file served by the API (avatars, post photos). */
export const fileUrl = (path?: string | null) => (path ? (path.startsWith('http') ? path : `${API_URL}${path}`) : null);

/**
 * Demo identity switch. The server already supports many users; without login the app acts as the demo
 * client (Bia) and, in the professional flow, as the demo professional (Ana) through the x-user-id header.
 */
let actingUserId: number | null = null;
export const setActingUser = (id: number | null) => { actingUserId = id; };
export const getActingUser = () => actingUserId;

type Opts = { method?: string; json?: unknown; form?: FormData; query?: Record<string, string | number | undefined> };

export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  const qs = opts.query ? `?${Object.entries(opts.query).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}` : '';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (actingUserId) headers['x-user-id'] = String(actingUserId);
  let body: BodyInit | undefined;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  if (opts.form) body = opts.form;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${qs}`, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body });
  } catch {
    throw new ApiError(0, `Não consegui falar com a API em ${API_URL}. Confira se ela está rodando no seu Mac (npm run api, na pasta do projeto) e se o celular está no mesmo Wi‑Fi.`);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Algo deu errado.', Array.isArray(data?.details) ? data.details : undefined);
  return data as T;
}

/** Turn an image picked on the phone into a multipart file part. */
export function filePart(uri: string, name = 'photo.jpg', type = 'image/jpeg') {
  return { uri, name, type } as unknown as Blob;
}
