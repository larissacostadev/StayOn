import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Local notification for the end of a rest, so the phone buzzes even when it is locked or the app is in the
 * background. Works in Expo Go (local notifications only, no push server). One rest alert at a time.
 */
const web = Platform.OS === 'web';
let current: string | null = null;
let asked = false;

if (!web) {
  // While the app is open the rest bar already shows the time, so the alert stays quiet in the foreground.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

async function allowed() {
  if (web) return false;
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  if (asked || !now.canAskAgain) return false;
  asked = true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Schedule (or move) the "rest is over" alert to fire at `until` (ms timestamp). */
export async function scheduleRestEnd(until: number, next: string, label: string) {
  try {
    await cancelRestEnd();
    const seconds = Math.round((until - Date.now()) / 1000);
    if (seconds < 1 || !(await allowed())) return;
    current = await Notifications.scheduleNotificationAsync({
      content: { title: 'Descanso acabou', body: `${next}: ${label}`, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, repeats: false },
    });
  } catch { /* notifications are a nice-to-have: the in-app timer still works */ }
}

export async function cancelRestEnd() {
  if (web || !current) return;
  const id = current; current = null;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}
