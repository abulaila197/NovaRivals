import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import { adminFlags, GAME_HZ } from '@/features/admin/gate';

/**
 * Even frame pacing on fast Android phones (Yazan 2026-12-13, the S26 recording): while a game is on screen the app
 * asks for one fixed refresh rate instead of the phone's adaptive 60-120 Hz, because a steady 60 looks smoother than
 * a jumpy 60-120. Default: the phone's own rate (GAME_HZ, Yazan 2026-12-21, until 60 Hz is tested); Admin can pick 60 or 120. The native piece
 * (modules/nova-frame-rate) is in builds from 1.0.5 on (Dec 21: its Android code was never committed before, a
 * .gitignore 'android/' rule hid it, so 1.0.2-1.0.4 have none): on older builds this does nothing (safe for updates).
 */
type Mod = { supportedRates(): number[]; setRate(hz: number): Promise<boolean> };
const mod = Platform.OS === 'android' ? requireOptionalNativeModule<Mod>('NovaFrameRate') : null;

export const supportedRates = (): number[] => { try { return mod?.supportedRates() ?? []; } catch { return []; } };

let holds = 0;
const apply = (hz: number) => { mod?.setRate(hz).catch(() => {}); };
/** a game screen holds the fixed rate while it is mounted; returns the release */
export function holdGameRate(): () => void {
  if (!mod) return () => {};
  holds += 1;
  const want = adminFlags().gameHz ?? GAME_HZ;
  if (holds === 1 && want) apply(want);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds -= 1;
    if (holds === 0) apply(0);
  };
}
