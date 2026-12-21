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

/** gameHz: refresh rate held on game screens (Android): 60, 120, or 0 = the phone's own choice (default, GAME_HZ) */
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

/** the game-screen refresh rate when Admin hasn't picked one (Yazan 2026-12-21: the 60 Hz lock never reached a build
 * before 1.0.5, so phones were always on their own rate; that stays the default until tested) */
export const GAME_HZ: 0 | 60 | 120 = 0;
