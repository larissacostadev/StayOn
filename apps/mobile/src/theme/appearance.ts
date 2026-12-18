import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import type { ColorTheme } from './tokens';

/**
 * Appearance chosen on this device (mode and color theme). It applies at once and survives a restart,
 * without waiting for the server; the server copy follows in the background.
 */
export type Look = { theme?: 'light' | 'dark' | 'auto'; colorTheme?: ColorTheme };
const KEY = 'stayon-appearance';

function load(): Look {
  try {
    if (Platform.OS === 'web') return JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}');
    const f = new File(Paths.document, `${KEY}.json`);
    return f.exists ? JSON.parse(f.textSync()) : {};
  } catch {
    return {};
  }
}
function save(l: Look) {
  try {
    if (Platform.OS === 'web') { globalThis.localStorage?.setItem(KEY, JSON.stringify(l)); return; }
    const f = new File(Paths.document, `${KEY}.json`);
    if (!f.exists) f.create();
    f.write(JSON.stringify(l));
  } catch { /* the choice still applies until the app closes */ }
}

let look: Look = load();
const subs = new Set<() => void>();
export const getLook = () => look;
export function setLook(next: Look) {
  look = { ...look, ...next };
  save(look);
  subs.forEach((f) => f());
}
export const useLook = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getLook, getLook);
