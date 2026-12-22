import AsyncStorage from '@react-native-async-storage/async-storage';
import { bootMark } from '@/features/start/bootLog';
import { SparksVisible } from '@/features/game/sparks';
import { router, useFocusEffect } from 'expo-router';
import { Activity, createContext, memo, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import { tapLog } from '@/lib/tapLog';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * Kept-alive menu pages (Dec 20, Yazan's recordings: Characters, Albums and Admin dropped frames every time they
 * opened, because each visit built the whole page again). Like game menus, Home now builds these pages ONCE as hidden
 * full-screen layers and keeps them: opening one only fades it in, Back fades it out. The pages are built ahead
 * after the app's start-up work is over (one at a time), or on the first open if you are quicker.
 *
 * - A page inside a layer leaves through usePageExit() (TopBar's back button and Android's back button use it).
 * - While a layer is fully shown, Home under it is hidden (opacity 0), so the phone does not draw both.
 * - openMenu() falls back to the normal page route when Home is not the screen in front (e.g. Admin from a game).
 * - DETACHED WHILE HIDDEN (Dec 22, Yazan's START reports: with the 4 pages kept only see-through, every screen update
 *   cost ~67 ms instead of ~5 ms and the intro ran at 16-24 fps): a hidden page sits in a React <Activity> set to
 *   hidden, so it keeps everything it built but its views leave the live screen (display none) and its effects and
 *   timers stop. Showing it attaches it again. Each page is built once attached (pictures, effects), then detached.
 */
export type MenuName = 'characters' | 'albums' | 'shop' | 'quests' | 'admin';

const PageExit = createContext<(() => void) | null>(null);
/** inside a kept-alive layer: closes it; on a normal page route: null */
export const usePageExit = () => useContext(PageExit);

type Host = { open: (n: MenuName) => boolean };
/** how long each open took, tap to the page's second frame on screen (the frame report lists them) */
export const pageOpens: { at: number; page: string; ms: number; built: boolean }[] = [];
let openAt = 0;
let host: Host | null = null;
const tabs: Partial<Record<MenuName, (tab: string) => void>> = {};

/** open a menu page: the kept layer when Home is in front, otherwise its route */
export function openMenu(n: MenuName, href: string) {
  openAt = performance.now();
  if (host?.open(n)) return;
  router.push(href as never);
}
/** a page in a layer lets others switch its tab (Albums: the photo screen's "card holder" button) */
export function useMenuTab(n: MenuName, set: (tab: string) => void, on: boolean) {
  useEffect(() => {
    if (!on) return;
    tabs[n] = set;
    return () => { if (tabs[n] === set) delete tabs[n]; };
  }, [n, set, on]);
}
export function setMenuTab(n: MenuName, tab: string) { tabs[n]?.(tab); }

// built ahead UNDER THE SPLASH (Dec 20, Yazan: nobody waits 10 s on Home): Home mounts behind the still splash
// picture, so the pages are built there one per frame and the splash leaves once they are ready (app/_layout waits
// for menusReady, capped). The logo intro then plays with nothing heavy beside it.
const AHEAD: MenuName[] = ['characters', 'albums', 'shop', 'quests'];
/**
 * Admin start tests (one start only, they clear themselves), for START reports:
 * - 'none': no pages built ahead (each is built on its first open)
 * - 'attached': the pages kept the Dec 20 way (only see-through, still attached), 'attached:<page>' only that page
 */
const MENU_TEST_NEXT = 'nr.admin.menuTestNext';
export type MenuTest = 'none' | 'attached' | `attached:${MenuName}`;
let menuTest: MenuTest | '' | null = null;
let ahead_: MenuName[] = AHEAD;
/** hidden pages detached (the normal way); off only in the 'attached' tests */
let DETACH = true;
const keepCheck = AsyncStorage.getItem(MENU_TEST_NEXT)
  .then((v) => {
    menuTest = (v ?? '') as MenuTest | '';
    if (!v) return;
    AsyncStorage.removeItem(MENU_TEST_NEXT).catch(() => {});
    if (v === 'none') ahead_ = [];
    else if (v.startsWith('attached')) { DETACH = false; const only = v.split(':')[1] as MenuName | undefined; if (only) ahead_ = [only]; }
  })
  .catch(() => { menuTest = ''; });
export function setMenuTestNext(v: MenuTest) { return AsyncStorage.setItem(MENU_TEST_NEXT, v).catch(() => {}); }
let readyNow: () => void = () => {};
/** resolves once the menu pages are built (the splash waits for it, capped) */
export const menusReady = new Promise<void>((r) => { readyNow = r; });
const FADE_MS = 160;
/** a fully shown page is plain React opacity, not only an animated value (Android can rebuild views from React's styles
 *  after the app comes back, see home/HomeScreen) */
const SHOWN = { opacity: 1 };

export function MenuLayers({ pages, onCover }: { pages: Record<MenuName, () => ReactNode>; onCover: (covered: boolean) => void }) {
  const [built, setBuilt] = useState<MenuName[]>([]);
  const [open, setOpen] = useState<MenuName | null>(null);
  const focused = useRef(false);
  useFocusEffect(useCallback(() => { focused.current = true; return () => { focused.current = false; }; }, []));
  const add = useCallback((n: MenuName) => setBuilt((b) => (b.includes(n) ? b : [...b, n])), []);
  useEffect(() => {
    host = { open: (n) => { if (!focused.current) return false; fresh.current = !builtRef.current.includes(n); add(n); setOpen(n); return true; } };
    // low memory: let the hidden pages go (the open one stays); they are built again on the next open
    const mem = AppState.addEventListener('memoryWarning', () => { tapLog('menu pages released (low memory)'); setBuilt((b) => b.filter((x) => x === openRef.current)); });
    return () => { host = null; mem.remove(); };
  }, [add]);
  // one page per frame: the next starts on the frame after the last one was put on screen; ready two frames after the last
  const ahead = useRef(true); // only at start: pages released on low memory are built again on their next open
  const [checked, setChecked] = useState(menuTest !== null);
  useEffect(() => { if (!checked) keepCheck.then(() => setChecked(true)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ahead.current || !checked) return;
    if (menuTest && built.length === 0) bootMark(`menus Admin test: ${menuTest === 'none' ? 'not kept ready' : menuTest.replace('attached', 'kept attached (old way)')}`);
    const next = ahead_.find((n) => !built.includes(n));
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => { if (next) { bootMark(`menu building: ${next}`); add(next); } else { ahead.current = false; readyNow(); } }); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [built, add, checked]);
  const builtRef = useRef(built); builtRef.current = built;
  const openRef = useRef(open); openRef.current = open;
  const fresh = useRef(false);
  // open timing: two frames after the page was asked for
  useEffect(() => {
    if (!open) return;
    const t0 = openAt, wasFresh = fresh.current;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => {
      const ms = Math.round(performance.now() - t0);
      pageOpens.push({ at: Date.now(), page: open, ms, built: !wasFresh });
      if (pageOpens.length > 20) pageOpens.shift();
      tapLog(`menu ${open} open ${ms} ms${wasFresh ? ' (built now)' : ''}`);
    }); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [open]);
  const close = useCallback(() => { onCover(false); setOpen(null); }, [onCover]);
  // Android back: closes the layer only while Home is in front (a page pushed above it handles its own back)
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!focused.current) return false; close(); return true; });
    return () => sub.remove();
  }, [open, close]);
  return (
    <>
      {built.map((n) => (
        <Layer key={n} shown={open === n} onClose={close} onShown={() => { if (open === n) onCover(true); }}>
          <Page render={pages[n]} />
        </Layer>
      ))}
    </>
  );
}

// the page only redraws for its own data, never because a layer opened or closed (render functions are fixed)
const Page = memo(function Page({ render }: { render: () => ReactNode }) { return <>{render()}</>; });

function Layer({ shown, onClose, onShown, children }: { shown: boolean; onClose: () => void; onShown: () => void; children: ReactNode }) {
  const a = useSharedValue(0);
  const shownCb = useRef(onShown);
  shownCb.current = onShown;
  const [live, hide] = useLive(shown);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const done = () => { if (shownRef.current) setFull(true); shownCb.current(); };
    if (!shown) setFull(false);
    a.value = withTiming(shown ? 1 : 0, { duration: FADE_MS }, (fin) => { if (fin) scheduleOnRN(shown ? done : hide); });
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownRef = useRef(shown); shownRef.current = shown;
  const st = useAnimatedStyle(() => ({ opacity: a.value }));
  return (
    <Animated.View pointerEvents={shown ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: 50 }, shown && full ? SHOWN : st]} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
      <Detach live={shown || live}><SparksVisible.Provider value={shown}><PageExit.Provider value={onClose}>{children}</PageExit.Provider></SparksVisible.Provider></Detach>
    </Animated.View>
  );
}

/**
 * A page inside a kept page (Characters -> one character): stays built and is reused for every item (only its data
 * changes), shown and hidden with the same fade. Its Back (TopBar, Android back) closes only this inner page.
 */
export function SubLayer({ shown, onClose, onShown, children }: { shown: boolean; onClose: () => void; onShown?: (shown: boolean) => void; children: ReactNode }) {
  const focused = useRef(false);
  useFocusEffect(useCallback(() => { focused.current = true; return () => { focused.current = false; }; }, []));
  // added after the outer layer's handler, so Android calls this one first
  useEffect(() => {
    if (!shown) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!focused.current) return false; onClose(); return true; });
    return () => sub.remove();
  }, [shown, onClose]);
  const a = useSharedValue(0);
  const cb = useRef(onShown);
  cb.current = onShown;
  const [live, hide] = useLive(shown);
  const [full, setFull] = useState(false);
  const shownRef = useRef(shown); shownRef.current = shown;
  useEffect(() => {
    const done = () => cb.current?.(shown);
    const fullIn = () => { if (shownRef.current) setFull(true); done(); };
    if (!shown) { setFull(false); done(); } // the page under it shows again before the fade-out starts
    a.value = withTiming(shown ? 1 : 0, { duration: FADE_MS }, (fin) => { if (fin) scheduleOnRN(shown ? fullIn : hide); });
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: a.value }));
  return (
    <Animated.View pointerEvents={shown ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: 10 }, shown && full ? SHOWN : st]} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
      <Detach live={shown || live}><PageExit.Provider value={onClose}>{children}</PageExit.Provider></Detach>
    </Animated.View>
  );
}

/**
 * Attached while shown or fading out, and for its first two frames (so a page built ahead really builds: pictures,
 * effects); detached once the fade-out ends. Returns [kept attached, detach now].
 */
function useLive(shown: boolean): [boolean, () => void] {
  const [live, setLive] = useState(true);
  const shownRef = useRef(shown); shownRef.current = shown;
  useEffect(() => { if (shown) setLive(true); }, [shown]);
  const hide = useCallback(() => { if (!shownRef.current) setLive(false); }, []);
  useEffect(() => {
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(hide); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [hide]);
  return [live, hide];
}

/** a hidden page keeps everything it built, but leaves the live screen (see the top of this file) */
function Detach({ live, children }: { live: boolean; children: ReactNode }) {
  if (!DETACH) return <>{children}</>;
  return (
    <Activity mode={live ? 'visible' : 'hidden'}>
      <View style={StyleSheet.absoluteFill}>{children}</View>
    </Activity>
  );
}

/**
 * A tab inside a kept page (Shop tabs, Albums' card holder): kept built, but off the live screen while another tab is
 * shown, so opening the page only puts the tab you see back on screen (Dec 22: Albums 186 ms, Shop 155 ms when every
 * tab came back at once). Its one child must be a view.
 */
export function KeptTab({ on, children }: { on: boolean; children: ReactNode }) {
  return <Activity mode={on ? 'visible' : 'hidden'}>{children}</Activity>;
}
