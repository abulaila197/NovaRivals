import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { bootMark } from '@/features/start/bootLog';
import { AppState, DevSettings } from 'react-native';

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

/**
 * Quiet update checks (Yazan 2026-12-22: on a weak network the app sat ~7 s on a black screen before the splash).
 * Builds from 1.0.6 on no longer check at launch (app.json updates.checkAutomatically ON_ERROR_RECOVERY: only after a
 * crash), because that check happens before the app can draw anything. Instead the app checks here, once Home is up
 * and again when it comes back after a while; a new update is downloaded in the background and starts at the next
 * open, as before. On older builds (they still check at launch) this does nothing.
 */
const QUIET_GAP_MS = 30 * 60 * 1000;
let lastQuiet = 0;
let quietOn = false;
async function quietCheck() {
  if (Date.now() - lastQuiet < QUIET_GAP_MS) return;
  lastQuiet = Date.now();
  bootMark('update check');
  try {
    const r = await Updates.checkForUpdateAsync();
    if (r.isAvailable) await Updates.fetchUpdateAsync();
  } catch { /* no network: try again next time */ }
}
export function startQuietChecks(): void {
  if (quietOn || !Updates.isEnabled) return;
  const auto = Updates.checkAutomatically as string | null;
  if (auto !== 'ON_ERROR_RECOVERY' && auto !== 'NEVER') return;
  quietOn = true;
  // well after Home's intro, so its first seconds stay free
  setTimeout(quietCheck, 8000);
  AppState.addEventListener('change', (st) => { if (st === 'active') quietCheck(); });
}
