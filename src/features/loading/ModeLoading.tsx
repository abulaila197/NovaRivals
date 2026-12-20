import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { createContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { disappear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import type { ModeKey } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { tapLog } from '@/lib/tapLog';

/**
 * Mode loading pages (Yazan 2026-12-02): a full scene per mode between Home and the mode. Since Dec 20 a real loading
 * page: the bar follows the mode page being built underneath (its game cards, reported by GameGrid: buildStep), it
 * stays at least MIN_MS so it never flashes and leaves as soon as the page is built, never later than MAX_MS.
 */
const MIN_MS = 1000;
const MAX_MS = 4000;
/** after the last card, two frames and a moment so the finished page has drawn under the cover before it fades */
const SETTLE_MS = 150;

type Look = {
  kicker: string;
  bar: { track: string; edge: string; fill: [string, string] };
};

/**
 * Each page's own title (Yazan 2026-12-02: like MedNova's loading pages). Since 2026-12-13 (pages open lighter) the
 * title is one picture per language: its font, gradient, edge, drop and glow were 10 text layers and a font load each
 * time the page opened. The look and the bake live in tools/loading-titles. Sizes: the picture in design px (k = 1).
 */
type Title = { src: number; w: number; h: number };
const T = (src: number, w: number, h: number): Title => ({ src, w: w / 3, h: h / 3 });
const PAGES: Record<ModeKey, { art: number; title: { en: Title; ar: Title }; line: { en: number; ar: number }; look: Look }> = {
  free: {
    art: require('../../../assets/images/loading/free-play.webp'),
    title: { en: T(require('../../../assets/images/loading/titles/free-en.webp'), 751, 284), ar: T(require('../../../assets/images/loading/titles/free-ar.webp'), 599, 305) },
    line: { en: 64 * 1.12, ar: 52 * 1.45 },
    look: { kicker: '#FCE9C8', bar: { track: 'rgba(255,241,214,0.3)', edge: '#FFF1D6', fill: ['#FFB15C', '#FFB15C'] } },
  },
  league: {
    art: require('../../../assets/images/loading/league.webp'),
    title: { en: T(require('../../../assets/images/loading/titles/league-en.webp'), 802, 265), ar: T(require('../../../assets/images/loading/titles/league-ar.webp'), 504, 287) },
    line: { en: 66 * 1.12, ar: 56 * 1.45 },
    look: { kicker: '#E9D9FF', bar: { track: 'rgba(59,31,107,0.6)', edge: '#F5C542', fill: ['#C98A12', '#FFE27A'] } },
  },
  tournament: {
    art: require('../../../assets/images/loading/tournament.webp'),
    title: { en: T(require('../../../assets/images/loading/titles/tournament-en.webp'), 904, 253), ar: T(require('../../../assets/images/loading/titles/tournament-ar.webp'), 563, 288) },
    line: { en: 58 * 1.12, ar: 64 * 1.45 },
    look: { kicker: '#F3D9F0', bar: { track: 'rgba(26,18,48,0.7)', edge: '#FFFFFF', fill: ['#E45BC8', '#FF9A3D'] } },
  },
  race: {
    art: require('../../../assets/images/loading/coop.webp'),
    title: { en: T(require('../../../assets/images/loading/titles/race-en.webp'), 670, 308), ar: T(require('../../../assets/images/loading/titles/race-ar.webp'), 742, 326) },
    line: { en: 68 * 1.12, ar: 58 * 1.45 },
    look: { kicker: '#E8FFF8', bar: { track: 'rgba(255,255,255,0.3)', edge: '#FFFFFF', fill: ['#6FE0C4', '#F7B9A0'] } },
  },
};

/** the loading pages' pictures in one language (the splash reads them ahead: start/preload.ts) */
export const LOADING_PICTURES = (lang: 'en' | 'ar') => Object.values(PAGES).flatMap((p) => [p.art, p.title[lang].src]);

/**
 * The way into a mode (Yazan 2026-12-14: a grey page flashed between Home and the loading page). The loading page is
 * drawn ABOVE the whole app (RootCover in _layout), not inside the mode page, so Home stays on screen until the loading
 * page is complete: it is laid over Home invisible, its art and title report they are on screen (read ahead at the
 * splash, so a frame or two; 300 ms at most), it shows complete in one frame, and only then is the mode page opened
 * under it. There is never a frame without a full page. The 2 s count from that frame; then the cover fades away as the
 * mode page (built underneath meanwhile) fades in.
 */
type Phase = 'prep' | 'shown' | 'fading';
type Cover = { id: number; mode: ModeKey; phase: Phase; go: () => void } | null;
let cover: Cover = null;
let coverIds = 0;
const coverSubs = new Set<() => void>();
const setCoverState = (c: Cover) => { cover = c; coverSubs.forEach((f) => f()); };
/** the mode page under the cover reports its build: `done` of `total` cards on screen */
let build = { done: 0, total: 0 };
const buildSubs = new Set<(b: typeof build) => void>();
export function buildStep(done: number, total: number) {
  build = { done, total };
  buildSubs.forEach((f) => f(build));
}
const useCover = () => useSyncExternalStore((f) => { coverSubs.add(f); return () => { coverSubs.delete(f); }; }, () => cover);

/** Home's mode buttons: lay the loading page over Home, then open the mode page under it. */
export function openMode(mode: ModeKey, go: () => void) {
  if (cover) return; // a second tap while the way in is under way does nothing
  tapLog(`loading ${mode}: cover over Home`);
  setCoverState({ id: ++coverIds, mode, phase: 'prep', go });
}

/** the cover over the whole app; mounted once in _layout */
export function RootCover() {
  const c = useCover();
  if (!c) return null;
  return (
    <Animated.View key={c.id} exiting={disappear()} pointerEvents={c.phase === 'fading' ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}>
      <ModeLoading c={c} />
    </Animated.View>
  );
}

function ModeLoading({ c }: { c: NonNullable<Cover> }) {
  const { mode } = c;
  const page = PAGES[mode];
  const look = page.look;
  const { k } = useFrame();
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, lang, heavyFont } = useI18n();
  const ar = lang === 'ar';
  // the line follows the mode page's build (buildStep), animated on the UI thread
  const fill = useSharedValue(0);
  const [got, setGot] = useState(0);
  const [ready, setReady] = useState(false);
  const shown = () => setGot((n) => n + 1);
  useEffect(() => { const id = setTimeout(() => setReady(true), 300); return () => clearTimeout(id); }, []);
  useEffect(() => { if (got >= 2) setReady(true); }, [got]);
  useEffect(() => {
    if (!ready) return;
    tapLog(`loading ${mode}: page complete over Home${got >= 2 ? '' : ' (pictures late)'}`);
    setCoverState({ ...c, phase: 'shown' });
    const t0 = Date.now();
    build = { done: 0, total: 0 };
    let ended = false;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const end = (why: string) => {
      if (ended || cover?.id !== c.id) return;
      ended = true;
      tapLog(`loading ${mode}: cover fades after ${Date.now() - t0} ms (${why}), taps pass`);
      fill.value = withTiming(1, { duration: 120 });
      setCoverState({ ...c, phase: 'fading' });
      requestAnimationFrame(() => { if (cover?.id === c.id) setCoverState(null); });
    };
    // the bar: a small start for the page itself, then each card built underneath
    fill.value = withTiming(0.12, { duration: 250 });
    const onBuild = (b: typeof build) => {
      if (!b.total) return;
      fill.value = withTiming(0.12 + 0.88 * (b.done / b.total), { duration: 160, easing: Easing.out(Easing.quad) });
      if (b.done >= b.total && !wait) {
        wait = setTimeout(() => end('page built'), Math.max(SETTLE_MS, MIN_MS - (Date.now() - t0)));
      }
    };
    buildSubs.add(onBuild);
    // the mode page opens under the cover once the complete cover has been drawn
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => c.go()); });
    const max = setTimeout(() => end('time cap'), MAX_MS);
    return () => { buildSubs.delete(onBuild); cancelAnimationFrame(raf); clearTimeout(max); if (wait) clearTimeout(wait); };
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const barSt = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const barW = Math.min(W * 0.56, 240 * k);
  const title = page.title[ar ? 'ar' : 'en'];
  const line = page.line[ar ? 'ar' : 'en'];
  // never wider than the screen (32 px margins)
  const tk = Math.min(k, (W - 32 * k) / title.w);
  // invisible over Home (nothing of it, not even its backdrop) until complete
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1B1A2E', overflow: 'hidden', opacity: ready ? 1 : 0 }]}>
      <Image source={page.art} style={{ width: '100%', height: '100%' }} contentFit="cover" contentPosition="center" transition={0} onDisplay={shown} />
      <View style={{ position: 'absolute', top: insets.top + 40 * k, left: 16 * k, right: 16 * k, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch', alignItems: 'center' }}>
          <Text style={{ fontFamily: heavyFont, fontSize: (ar ? 13 : 12) * k, lineHeight: (ar ? 22 : 18) * k, letterSpacing: ar ? 0 : 4 * k, color: look.kicker, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 * k, textShadowOffset: { width: 0, height: 1 } }}>{t('appKicker')}</Text>
          {/* the title picture keeps the place of its line: its glow spills over evenly above and below */}
          <Image source={title.src} style={{ width: title.w * tk, height: title.h * tk, marginVertical: ((line - title.h) / 2) * tk }} contentFit="contain" transition={0} onDisplay={shown} />
        </View>
        {/* the line loader sits under the title (Yazan 2026-12-02); in Arabic it fills from the right */}
        <View style={{ marginTop: 22 * k, width: barW, height: 9 * k, borderRadius: 5 * k, backgroundColor: look.bar.track, borderWidth: 1.5 * k, borderColor: look.bar.edge, overflow: 'hidden', alignItems: ar ? 'flex-end' : 'flex-start' }}>
          <Animated.View style={[{ height: '100%', borderRadius: 5 * k, overflow: 'hidden' }, barSt]}>
            <LinearGradient colors={look.bar.fill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: barW, height: '100%', position: 'absolute', [ar ? 'right' : 'left']: 0 }} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

/**
 * A mode page opened from Home (`?intro=1`) builds under the cover (RootCover): invisible there, and it fades in as the
 * cover fades out, so its header can never show before the games (Yazan 2026-12-06). Opened any other way (no cover
 * under way) it just shows.
 */
export function ModeIntro({ mode, children }: { mode: ModeKey; children: ReactNode }) {
  const { intro } = useLocalSearchParams<{ intro?: string }>();
  const c = useCover();
  const [mine] = useState(() => (intro === '1' && cover?.mode === mode ? cover.id : 0));
  const covered = !!mine && c?.id === mine && c.phase !== 'fading';
  const show = useSharedValue(covered ? 0 : 1);
  // Dec 20 (dark empty screen after Back to games / after the home button): the fade lived only in a UI-thread value
  // that starts at 0. When Android rebuilt the page (unfreezing after a game, coming back from the background) the
  // view took that 0 again and the page stayed hidden over its navy back wall. Once the fade is over the page is a
  // plain view with no animated opacity at all, so no rebuild can hide it.
  const [settled, setSettled] = useState(!covered);
  useEffect(() => {
    if (covered) return;
    show.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
    const id = setTimeout(() => setSettled(true), 260);
    return () => clearTimeout(id);
  }, [covered]); // eslint-disable-line react-hooks/exhaustive-deps
  // leaving the page (Back) while its cover is up takes the cover away too
  useEffect(() => () => { if (mine && cover?.id === mine) setCoverState(null); }, [mine]);
  const pageSt = useAnimatedStyle(() => ({ opacity: show.value }));
  // same tree before and after (no remount of the page): only the style changes
  return (
    <View style={{ flex: 1, backgroundColor: settled ? '#F3E5CC' : '#1B1A2E' }}>
      <Animated.View style={[{ flex: 1 }, settled ? { opacity: 1 } : pageSt]}><UnderCover.Provider value={covered}>{children}</UnderCover.Provider></Animated.View>
    </View>
  );
}

/**
 * True while a mode page builds under its loading page: its game cards then mount one at a time (GameGrid), so the
 * build is many small steps instead of one long one (Yazan 2026-12-08: a 250 ms stutter halfway through the loading
 * page was all 8 cards mounting in one go).
 */
export const UnderCover = createContext(false);

/** Where each Home mode button goes: the mode page, opened under its loading page. */
export const MODE_ROUTE: Record<ModeKey, string> = { free: '/free?intro=1', league: '/league?intro=1', tournament: '/tournament?intro=1', race: '/coop?intro=1' };
