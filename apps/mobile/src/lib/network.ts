import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Connection state for the whole app, kept in React Query's onlineManager: it refetches when the
 * connection comes back, and screens use it to say "sem internet" instead of a generic error.
 * On the phone NetInfo feeds it (isInternetReachable is null while unknown: only a definite false counts);
 * on the web React Query already listens to the browser's online/offline events.
 */
if (Platform.OS !== 'web') {
  onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false && s.isInternetReachable !== false)));
}

export const isOnline = () => onlineManager.isOnline();

export function useOnline() {
  return useSyncExternalStore((l) => onlineManager.subscribe(l), isOnline, isOnline);
}
