import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { DevSettings } from 'react-native';

/**
 * Over-the-air updates (EAS Update). Store builds listen on the "production" channel (Live).
 * The admin page can switch this phone to the "test" channel ("Get updates first"), so Yazan sees an update
 * before players do. The switch is saved and re-applied at every start.
 */
const KEY = 'nr.admin.updates';
export type UpdateInfo = { enabled: boolean; channel: string; testFirst: boolean; id: string | null; runtime: string | null };

async function testFirstSaved() {
  try { return (await AsyncStorage.getItem(KEY)) === 'test'; } catch { return false; }
}
function apply(on: boolean) {
  if (!Updates.isEnabled) return;
  try { Updates.setUpdateRequestHeadersOverride(on ? { 'expo-channel-name': 'test' } : null); } catch { /* older runtime */ }
}
// re-apply the saved choice at start
testFirstSaved().then((on) => { if (on) apply(true); });

export async function updateInfo(): Promise<UpdateInfo> {
  const testFirst = await testFirstSaved();
  return { enabled: Updates.isEnabled, channel: testFirst ? 'test' : (Updates.channel ?? 'none'), testFirst, id: Updates.updateId, runtime: Updates.runtimeVersion };
}
export async function setTestFirst(on: boolean): Promise<void> {
  try { await AsyncStorage.setItem(KEY, on ? 'test' : 'live'); } catch { /* ignore */ }
  apply(on);
}
export async function checkNow(): Promise<'reloading' | 'none' | 'off' | 'error'> {
  if (!Updates.isEnabled) return 'off';
  try {
    const r = await Updates.checkForUpdateAsync();
    if (!r.isAvailable) return 'none';
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
    return 'reloading';
  } catch {
    return 'error';
  }
}
export async function reloadApp(): Promise<void> {
  try { await Updates.reloadAsync(); } catch { DevSettings.reload(); }
}
