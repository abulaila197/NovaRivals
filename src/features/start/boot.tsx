import AsyncStorage from '@react-native-async-storage/async-storage';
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

/**
 * TEST (Dec 22, Yazan: try a loading page after the NOVA splash, with the Final Charge photo and a bar). Which work
 * each cover holds, switched in Admin (kept until changed, read at start):
 * - 'B': NOVA ~2 s (fonts + Home/intro pictures + the photo), then the loading page while menus, sounds and the
 *   first ad finish (page capped at 6 s)
 * - 'A': NOVA also holds the menu building (the screen-freezing part), the loading page only waits for sounds + ad
 * - 'off': no loading page (NOVA holds everything, as before)
 */
export type LoadPageMode = 'B' | 'A' | 'off';
const LOAD_PAGE_KEY = 'nr.admin.loadPage';
let modeNow: LoadPageMode = 'B';
let modeRead = false;
export const loadPageModeReady = AsyncStorage.getItem(LOAD_PAGE_KEY)
  .then((v) => { if (v === 'A' || v === 'off' || v === 'B') modeNow = v; })
  .catch(() => {})
  .then(() => { modeRead = true; emit(); return modeNow; });
export function setLoadPageMode(v: LoadPageMode) { return AsyncStorage.setItem(LOAD_PAGE_KEY, v).catch(() => {}); }
export function loadPageModeNow() { return modeNow; }

/** what covers the screen before the intro: the NOVA splash, then (test) the loading page */
export type BootPhase = 'splash' | 'loading';
let phaseNow: BootPhase = 'splash';
let photoNow = false;
const psubs = new Set<() => void>();
const emit = () => psubs.forEach((f) => f());
const psub = (f: () => void) => { psubs.add(f); return () => { psubs.delete(f); }; };
export function setBootPhase(v: BootPhase) { if (phaseNow !== v) { phaseNow = v; emit(); } }
export const useBootPhase = () => useSyncExternalStore(psub, () => phaseNow);
/** the loading page's mode once read ('off' until then, so nothing extra is drawn before it is known) */
export const useLoadPageMode = () => useSyncExternalStore(psub, () => (modeRead ? modeNow : 'off'));
/** the loading page's photo is drawn (under the NOVA splash), so the page shows complete at once */
export function setLoadPhotoReady() { if (!photoNow) { photoNow = true; emit(); } }
export const useLoadPhotoReady = () => useSyncExternalStore(psub, () => photoNow);

/** resolves when the NOVA splash is first on screen (the loading-page test counts NOVA's 2 s from here) */
let novaShownNow: () => void = () => {};
export const novaShown = new Promise<void>((r) => { novaShownNow = r; });
export function setNovaShown() { novaShownNow(); }
