import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * The signed-in session. On the phone the tokens live in the Keychain (iOS) / Keystore (Android)
 * through expo-secure-store, never in plain storage. On the web preview they stay only in memory
 * (signing in again after a reload), so no token ever goes to localStorage.
 */
export type Session = { accessToken: string; refreshToken: string; userId: number; role: 'user' | 'pro' };

const KEY = 'stayon.session';
const native = Platform.OS !== 'web';
let current: Session | null = null;
let ready = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Reads the saved session once, at app start. */
export async function loadSession(): Promise<void> {
  if (ready) return;
  try {
    const raw = native ? await SecureStore.getItemAsync(KEY) : null;
    current = raw ? (JSON.parse(raw) as Session) : null;
  } catch { current = null; }
  ready = true;
  emit();
}

export async function setSession(s: Session | null): Promise<void> {
  current = s;
  emit();
  if (!native) return;
  try {
    if (s) await SecureStore.setItemAsync(KEY, JSON.stringify(s), { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
    else await SecureStore.deleteItemAsync(KEY);
  } catch { /* the in-memory session still works for this run */ }
}

export const getSession = () => current;

type Snap = { ready: boolean; session: Session | null };
let snap: Snap = { ready, session: current };
const snapshot = () => (snap.ready === ready && snap.session === current ? snap : (snap = { ready, session: current }));

/** Re-renders when the person signs in or out. */
export function useSession(): Snap {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, snapshot, snapshot);
}
