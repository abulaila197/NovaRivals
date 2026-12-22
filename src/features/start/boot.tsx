import { useSyncExternalStore } from 'react';
import { makeMutable } from 'react-native-reanimated';

/**
 * True once start-up is done and the NOVA splash leaves: the home intro may begin. Dec 22: a small store, not a state
 * of the app's root. When it was the root's state, the moment it turned true re-rendered the whole app (Home and the
 * 4 menu pages built under the splash), hundreds of ms right when the intro began (Yazan's recording: UI 10 fps,
 * app thread gaps 400-600 ms). Now only what reads it (Home, the splash, the notice bar) updates.
 */
let goNow = false;
const subs = new Set<() => void>();
export function setBootGo(v: boolean) {
  if (goNow === v) return;
  goNow = v;
  subs.forEach((f) => f());
}
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useBootDone = () => useSyncExternalStore(sub, () => goNow);

/**
 * 1 while the NOVA splash covers the screen. Dec 22 (Yazan: after NOVA left, a blank cream moment came before the
 * sabers): the home intro sets it to 0 itself, on the UI thread, in the same frame that draws its first picture, so
 * the splash and the intro hand over with no frame in between (BootSplash leaves at once anyway if no intro runs).
 */
export const splashUp = makeMutable(1);

/** what covers the screen before the intro: the NOVA splash, then the loading page (start/BootSplash) */
export type BootPhase = 'splash' | 'loading';
let phaseNow: BootPhase = 'splash';
let photoNow = false;
const psubs = new Set<() => void>();
const emit = () => psubs.forEach((f) => f());
const psub = (f: () => void) => { psubs.add(f); return () => { psubs.delete(f); }; };
export function setBootPhase(v: BootPhase) { if (phaseNow !== v) { phaseNow = v; emit(); } }
export const useBootPhase = () => useSyncExternalStore(psub, () => phaseNow);
/** the loading page's photo is drawn (under the NOVA splash), so the page shows complete at once */
export function setLoadPhotoReady() { if (!photoNow) { photoNow = true; emit(); } }
export const useLoadPhotoReady = () => useSyncExternalStore(psub, () => photoNow);

/**
 * True once NOVA's picture is really on the glass (not only its black page). Dec 22 (Yazan's video of 1.0.6: NOVA's
 * page was up ~0.9 s with no picture, and on a first open NOVA never showed): the start-up work began in the same
 * moment as the page and held the picture back, while NOVA's 2 s already ran. Now the 2 s and all other start-up work
 * begin here (app/_layout).
 */
let novaNow = false;
export function setNovaShown() { if (!novaNow) { novaNow = true; emit(); } }
export const useNovaShown = () => useSyncExternalStore(psub, () => novaNow);
