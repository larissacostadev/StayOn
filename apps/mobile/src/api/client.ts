import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { isOnline } from '@/lib/network';
import { getSession, registerWebRestore, setSession, type Session } from './session';

/**
 * Where the API lives. In development the phone talks to the same computer that runs Metro:
 * we read its IP from the Expo dev server address and use port 4000.
 * Override with EXPO_PUBLIC_API_URL (e.g. http://192.168.0.10:4000) in apps/mobile/.env.
 */
function resolveBaseUrl(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, '');
  // The web app (PWA) is served by the API itself: same address. In development, the API on port 4000.
  if (Platform.OS === 'web' && typeof window !== 'undefined') return __DEV__ ? `http://${window.location.hostname}:4000` : window.location.origin;
  const hostUri = Constants.expoConfig?.hostUri ?? (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } }).manifest2?.extra?.expoGo?.debuggerHost;
  const host = hostUri?.split(':')[0];
  if (host) return `http://${host}:4000`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

export const API_URL = resolveBaseUrl();
const BASE = `${API_URL}/api/v1`;
/** Online server (free Render plan sleeps when idle and takes about a minute to wake up). */
const REMOTE = API_URL.startsWith('https://');

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: { path?: string; message: string }[], public code?: string) { super(message); }
  fieldError(path: string) { return this.details?.find((d) => d.path === path)?.message; }
}

/** Absolute URL for a file served by the API (avatars, post photos). */
export const fileUrl = (path?: string | null) => (path ? (path.startsWith('http') ? path : `${API_URL}${path}`) : null);

const DEVICE = String(Constants.deviceName ?? (Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android' : 'Navegador')).slice(0, 80);

type Opts = { method?: string; json?: unknown; form?: FormData; query?: Record<string, string | number | undefined>; auth?: boolean };
type Tokens = { accessToken: string; refreshToken: string; user: { id: number; role: 'user' | 'pro' } };

/** Saves the tokens of a sign-in, sign-up or refresh. */
let tokenAt = 0;
export const saveTokens = (t: Tokens) => { tokenAt = Date.now(); return setSession({ accessToken: t.accessToken, refreshToken: t.refreshToken, userId: t.user.id, role: t.user.role }); };

const WEB = Platform.OS === 'web';
/** On the web the API keeps the refresh token in an HttpOnly cookie; this header asks for that mode. */
const WEB_HEADERS: Record<string, string> = WEB ? { 'x-stayon-web': '1' } : {};

/** Web: asks for new tokens with the cookie. A second tab may have just rotated it: try once more. */
async function webRefresh(): Promise<Tokens | null> {
  for (let i = 0; i < 2; i++) {
    const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include', headers: { Accept: 'application/json', 'x-device-name': DEVICE, ...WEB_HEADERS } });
    if (res.ok) return await res.json();
    if (res.status !== 401) throw new Error(`refresh ${res.status}`);
    if (((await res.json().catch(() => null)) as { code?: string } | null)?.code === 'no_session') return null;
    await new Promise((r) => setTimeout(r, 1200));
  }
  return null;
}

registerWebRestore(async (): Promise<Session | null> => {
  if (!WEB) return null;
  try {
    const t = await webRefresh();
    if (!t) return null;
    tokenAt = Date.now();
    return { accessToken: t.accessToken, refreshToken: '', userId: t.user.id, role: t.user.role };
  } catch { return null; }
});

let refreshing: Promise<boolean> | null = null;
/** One refresh at a time, even when several requests get 401 together. */
function refreshSession(): Promise<boolean> {
  const s = getSession();
  if (!s) return Promise.resolve(false);
  refreshing ??= (async () => {
    try {
      if (WEB) {
        const t = await webRefresh();
        if (!t) { await setSession(null); return false; }
        await saveTokens(t);
        return true;
      }
      const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'x-device-name': DEVICE }, body: JSON.stringify({ refreshToken: s.refreshToken }) });
      if (!res.ok) { if (res.status === 401) await setSession(null); return false; }
      await saveTokens(await res.json());
      return true;
    } catch { return false; } finally { refreshing = null; }
  })();
  return refreshing;
}

async function request(path: string, opts: Opts): Promise<Response> {
  const qs = opts.query ? `?${Object.entries(opts.query).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}` : '';
  const headers: Record<string, string> = { Accept: 'application/json', 'x-device-name': DEVICE, ...WEB_HEADERS };
  const token = opts.auth === false ? null : getSession()?.accessToken;
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  if (opts.form) body = opts.form;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.form ? 120_000 : REMOTE ? 65_000 : 30_000);
  try {
    return await fetch(`${BASE}${path}${qs}`, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, signal: ctrl.signal, credentials: WEB ? 'include' : undefined });
  } catch (e) {
    if (!isOnline()) throw new ApiError(0, 'Você está sem internet. Assim que a conexão voltar, é só tentar de novo.');
    if (ctrl.signal.aborted) throw new ApiError(0, 'O StayOn demorou demais para responder. Tente de novo.');
    throw new ApiError(0, __DEV__
      ? `Não consegui falar com a API em ${API_URL}. Confira se ela está rodando no seu Mac (npm run api, na pasta do projeto) e se o celular está no mesmo Wi‑Fi. (${e instanceof Error ? e.message : String(e)})`
      : 'Não foi possível falar com o StayOn agora. Confira sua conexão e tente de novo.');
  } finally { clearTimeout(timer); }
}

export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  // Access tokens last 15 minutes: refresh first before an upload, so a big body is never refused midway.
  if (opts.form && opts.auth !== false && getSession() && Date.now() - tokenAt > 12 * 60_000) await refreshSession();
  let res: Response;
  try {
    res = await request(path, opts);
  } catch (e) {
    // An upload with an expired session can be cut short by the server (401 before the file is read),
    // which the phone reports as a network error. Renew the session once and send again.
    if (!(opts.form && e instanceof ApiError && e.status === 0 && isOnline() && opts.auth !== false && getSession() && (await refreshSession()))) throw e;
    res = await request(path, opts);
  }
  // Access tokens last 15 minutes: renew once and repeat the request.
  if (res.status === 401 && opts.auth !== false && getSession() && (await refreshSession())) res = await request(path, opts);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: { error?: string; details?: unknown; code?: string } | null = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) throw new ApiError(res.status, data?.error ?? (res.status >= 500 ? 'O StayOn está instável agora. Tente de novo em instantes.' : 'Algo deu errado.'), Array.isArray(data?.details) ? data.details : undefined, data?.code);
  return data as T;
}

/**
 * Turn a file on the phone (photo, PDF, voice clip) into a multipart file part.
 * Expo's fetch (SDK 58) does not read React Native's old `{ uri, name, type }` parts: it needs a part
 * that can give its bytes. The file is read from disk only when the request is sent.
 */
export function filePart(uri: string, name = 'photo.jpg', type = 'image/jpeg') {
  return { name, type, bytes: async () => new Uint8Array(await new File(uri).arrayBuffer()) } as unknown as Blob;
}

/** Adds a file to a form. On the web the picked file is a blob: or data: link, read here into a real Blob. */
export async function addFile(form: FormData, field: string, uri: string, name: string, type: string) {
  if (Platform.OS !== 'web') return form.append(field, filePart(uri, name, type));
  const blob = await (await fetch(uri)).blob();
  form.append(field, new Blob([blob], { type: blob.type || type }), name);
}
