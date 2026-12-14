import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { createContext, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { disappear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import type { ModeKey } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { tapLog } from '@/lib/tapLog';

/** Mode loading pages (Yazan 2026-12-02): a full scene per mode for 2 s between Home and the mode. */
export const LOADING_MS = 2000;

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
 * One still page with only the line moving (Yazan 2026-12-14: the start felt odd, the art zoomed while the kicker and
 * title faded in after the line). It stays hidden until the art and the title picture are both on screen (they are read
 * ahead at the splash, so that is a frame or two; 300 ms at most), then shows complete in one frame and the line starts.
 */
function ModeLoading({ mode, onReady }: { mode: ModeKey; onReady: () => void }) {
  const page = PAGES[mode];
  const look = page.look;
  const { k } = useFrame();
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, lang, heavyFont } = useI18n();
  const ar = lang === 'ar';
  // the line fills over the 2 s on the UI thread, so it keeps moving while the mode page builds underneath
  const fill = useSharedValue(0);
  const [got, setGot] = useState(0);
  const [ready, setReady] = useState(false);
  const shown = () => setGot((n) => n + 1);
  useEffect(() => { if (ready) tapLog(`loading ${mode}: page complete${got >= 2 ? '' : ' (pictures late)'}`); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setTimeout(() => setReady(true), 300); return () => clearTimeout(id); }, []);
  useEffect(() => { if (got >= 2) setReady(true); }, [got]);
  useEffect(() => {
    if (!ready) return;
    fill.value = withTiming(1, { duration: LOADING_MS, easing: Easing.linear });
    onReady();
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const barSt = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const barW = Math.min(W * 0.56, 240 * k);
  const title = page.title[ar ? 'ar' : 'en'];
  const line = page.line[ar ? 'ar' : 'en'];
  // never wider than the screen (32 px margins)
  const tk = Math.min(k, (W - 32 * k) / title.w);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1B1A2E', overflow: 'hidden' }]}>
      <View style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}>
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
    </View>
  );
}

/**
 * A mode page opened from Home (`?intro=1`) starts under its loading page (Yazan 2026-12-06: the page used to sit on a
 * full line while the mode page was built after the 2 s). The loading page draws first; one frame later the mode page
 * starts building underneath it, so the 2 s cover that work, and when they are up the loading page fades away over a
 * page that is already there. No page change, no waiting for pictures.
 */
export function ModeIntro({ mode, children }: { mode: ModeKey; children: ReactNode }) {
  const { intro } = useLocalSearchParams<{ intro?: string }>();
  const [cover, setCover] = useState(intro === '1');
  const [content, setContent] = useState(!cover);
  const [fading, setFading] = useState(false);
  // the mode page (header included) stays invisible under the cover and fades in as the cover fades out, so its header
  // can never show before the games (Yazan 2026-12-06: the header's shadow/elevation drew above the cover on phones)
  const show = useSharedValue(cover ? 0 : 1);
  // the 2 s count from when the loading page is complete on screen (ModeLoading onReady)
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!cover || !ready) return;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setContent(true)); });
    // the cover stops catching taps the moment it starts to fade (Yazan 2026-12-13: a tap during the fade did nothing),
    // then goes one frame later
    const id = setTimeout(() => {
      tapLog(`loading ${mode}: cover fades, taps pass`);
      setFading(true);
      show.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
      requestAnimationFrame(() => setCover(false));
    }, LOADING_MS);
    return () => { cancelAnimationFrame(raf); clearTimeout(id); };
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const pageSt = useAnimatedStyle(() => ({ opacity: show.value }));
  return (
    <View style={{ flex: 1, backgroundColor: '#1B1A2E' }}>
      {content ? <Animated.View style={[{ flex: 1 }, pageSt]}><UnderCover.Provider value={intro === '1'}>{children}</UnderCover.Provider></Animated.View> : null}
      {cover ? (
        <Animated.View exiting={disappear()} pointerEvents={fading ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}>
          <ModeLoading mode={mode} onReady={() => setReady(true)} />
        </Animated.View>
      ) : null}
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
