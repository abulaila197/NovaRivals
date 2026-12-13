import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

/**
 * The hidden admin page (Yazan 2026-12-03). It opens from Settings: tap the Settings title 7 times, then enter the
 * secret code. Only the code's SHA-256 is in the app. Once opened on a phone, it stays open there (saved).
 * Everything it changes is this phone's own save; store purchases are never faked.
 */
const HASH = '2a4d06f47002a591cdbb925d3ddfa28d043e94a0b5e0bf616920fff76c470685';
const KEY = 'nr.admin.v1';
export const ADMIN_TAPS = 7;

/** gameHz: refresh rate held on game screens (Android): 60 (default), 120, or 0 = the phone's own choice */
export type AdminFlags = { open?: boolean; unlimited?: boolean; fps?: boolean; gameHz?: 0 | 60 | 120 };
let flags: AdminFlags = {};
const subs = new Set<(f: AdminFlags) => void>();
AsyncStorage.getItem(KEY)
  .then((v) => { if (v) { flags = JSON.parse(v) as AdminFlags; subs.forEach((f) => f(flags)); } })
  .catch(() => {});

export const adminFlags = () => flags;
export function onAdminFlags(f: (x: AdminFlags) => void) { subs.add(f); return () => { subs.delete(f); }; }
export function setAdminFlags(patch: AdminFlags) {
  flags = { ...flags, ...patch };
  AsyncStorage.setItem(KEY, JSON.stringify(flags)).catch(() => {});
  subs.forEach((f) => f(flags));
}

export async function checkCode(code: string): Promise<boolean> {
  try {
    const h = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `nova-rivals:${code.trim()}`);
    if (h !== HASH) return false;
    setAdminFlags({ open: true });
    return true;
  } catch {
    return false;
  }
}

/**
 * Tester code (Yazan 2026-12-13, closed testing only): in Settings, the right number fills Sparks to the top, as often
 * as needed. Only its SHA-256 is in the app. TURN OFF BEFORE THE PUBLIC LAUNCH: set TESTER_CODE_ON to false (the box
 * then disappears from Settings).
 */
export const TESTER_CODE_ON = true;
const TESTER_HASH = 'd9b984fef7f81c08c27c95b713cca8f9e086ad950fc7f3f7b1d2a7ba3016f41f';
export async function checkTesterCode(code: string): Promise<boolean> {
  if (!TESTER_CODE_ON) return false;
  try {
    return (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `nova-rivals-tester:${code.trim()}`)) === TESTER_HASH;
  } catch {
    return false;
  }
}
