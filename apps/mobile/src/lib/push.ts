import { Platform } from 'react-native';
import { api } from '@/api/client';

/**
 * Reminders by Web Push, for the web app (PWA). On the iPhone they only work with StayOn added to the
 * Home Screen (Safari, iOS 16.4 or later); the browser tab cannot receive them.
 */
export type PushState = 'native' | 'unsupported' | 'install' | 'denied' | 'off' | 'on';

const w = globalThis as unknown as { navigator?: Navigator & { standalone?: boolean }; Notification?: typeof Notification; matchMedia?: (q: string) => MediaQueryList };
const isIos = () => /iPhone|iPad|iPod/.test(w.navigator?.userAgent ?? '');
const standalone = () => !!w.navigator?.standalone || !!w.matchMedia?.('(display-mode: standalone)').matches;
const supported = () => !!w.navigator && 'serviceWorker' in w.navigator && 'PushManager' in globalThis && !!w.Notification;

async function registration() {
  const nav = w.navigator!;
  return (await nav.serviceWorker.getRegistration('/')) ?? (await nav.serviceWorker.register('/sw.js', { scope: '/' }));
}

export async function pushState(): Promise<PushState> {
  if (Platform.OS !== 'web') return 'native';
  if (isIos() && !standalone()) return 'install';
  if (!supported()) return 'unsupported';
  if (w.Notification!.permission === 'denied') return 'denied';
  const reg = await w.navigator!.serviceWorker.getRegistration('/');
  return (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
}

const keyBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/** Must run straight from a tap: the browser asks for permission first, then this device subscribes. */
export async function enablePush(publicKey: string): Promise<PushState> {
  if (!supported()) return 'unsupported';
  const perm = await w.Notification!.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const reg = await registration();
  await w.navigator!.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  await api('/push/subscribe', { method: 'POST', json: sub.toJSON() });
  return 'on';
}

export async function disablePush(): Promise<PushState> {
  const reg = await w.navigator?.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api('/push/unsubscribe', { method: 'POST', json: { endpoint: sub.endpoint } }).catch(() => {});
    await sub.unsubscribe();
  }
  return 'off';
}
