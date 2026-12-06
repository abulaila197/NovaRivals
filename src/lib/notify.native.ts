import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * Phone reminders (Yazan 2026-12-06: phone-only, no server). Builds made before notifications were added have no
 * notifications module: then everything here quietly does nothing (an update over the air must never crash them).
 */
export type Reminder = { id: string; at: number; title: string; body: string };

type N = typeof import('expo-notifications');
let mod: N | null | undefined;
function lib(): N | null {
  if (mod !== undefined) return mod;
  try {
    mod = requireOptionalNativeModule('ExpoNotificationScheduler') ? (require('expo-notifications') as N) : null;
  } catch {
    mod = null;
  }
  if (mod) {
    mod.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
    if (Platform.OS === 'android') mod.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: mod.AndroidImportance.DEFAULT }).catch(() => {});
  }
  return mod;
}

export const notifyAvailable = () => !!lib();

/** asks the phone once (Android 13+ / iPhone); true when reminders may show */
export async function askNotify(): Promise<boolean> {
  const n = lib();
  if (!n) return false;
  try {
    const cur = await n.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await n.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

async function allowed(n: N) {
  try { return (await n.getPermissionsAsync()).granted; } catch { return false; }
}

export async function clearReminders(): Promise<void> {
  const n = lib();
  if (!n) return;
  try { await n.cancelAllScheduledNotificationsAsync(); } catch { /* nothing to clear */ }
}

/** replaces every planned reminder with this list (never asks: only plans when the player already allowed them) */
export async function scheduleReminders(list: Reminder[]): Promise<void> {
  const n = lib();
  if (!n) return;
  await clearReminders();
  if (!list.length || !(await allowed(n))) return;
  for (const r of list) {
    try {
      await n.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body },
        trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: 'reminders' },
      });
    } catch { /* one reminder failed: the others still go */ }
  }
}
