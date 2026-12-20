import MaskedView from '@react-native-masked-view/masked-view';
import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { createContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type TextStyle } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import type { ModeKey } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

/** Mode loading pages (Yazan 2026-12-02): a full scene per mode for 2 s between Home and the mode. */
export const LOADING_MS = 2000;

type Grad = { colors: [string, string, ...string[]]; locations?: [number, number, ...number[]]; across?: boolean };
type Look = {
  /** the title's font per language, size in design px, and its fill (one colour or a gradient) */
  font: { en: string; ar: string };
  size: { en: number; ar: number };
  fill: string | Grad;
  /** EN only: the last word in this colour (Free Play) */
  word2?: string;
  stroke?: string;
  /** a solid copy just below the title, then a soft glow */
  drop: { y: number; color: string };
  glow: string;
  tilt?: { en: string; ar?: string };
  skew?: string;
  kicker: string;
  bar: { track: string; edge: string; fill: Grad };
};

/** Each page's own title look (Yazan 2026-12-02: like MedNova's loading pages, no line under the title). */
export const PAGES: Record<ModeKey, { art: number; label: StringKey; look: Look }> = {
  // a cosy attic: handwritten, warm cream, a little tilted
  free: {
    art: require('../../../assets/images/loading/free-play.webp'), label: 'loadFree',
    look: {
      font: { en: 'CaveatBrush_400Regular', ar: 'Marhey_700Bold' }, size: { en: 64, ar: 52 },
      fill: '#FFF1D6', word2: '#FFB15C', drop: { y: 3, color: '#9A4F1E' }, glow: 'rgba(80,35,10,0.55)', tilt: { en: '-3deg' },
      kicker: '#FCE9C8', bar: { track: 'rgba(255,241,214,0.3)', edge: '#FFF1D6', fill: { colors: ['#FFB15C', '#FFB15C'] } },
    },
  },
  // a summit in space: gold trophy letters with a purple edge
  league: {
    art: require('../../../assets/images/loading/league.webp'), label: 'modeLeague',
    look: {
      font: { en: 'LuckiestGuy_400Regular', ar: 'Lalezar_400Regular' }, size: { en: 66, ar: 56 },
      fill: { colors: ['#FFF4B8', '#F5C542', '#C98A12'], locations: [0.1, 0.5, 0.9] }, stroke: '#3B1F6B',
      drop: { y: 4, color: '#2A1450' }, glow: 'rgba(245,197,66,0.6)',
      kicker: '#E9D9FF', bar: { track: 'rgba(59,31,107,0.6)', edge: '#F5C542', fill: { colors: ['#C98A12', '#FFE27A'], across: true } },
    },
  },
  // the arena: comic fight letters split in the two spotlight colours
  tournament: {
    art: require('../../../assets/images/loading/tournament.webp'), label: 'modeTournament',
    look: {
      font: { en: 'Bangers_400Regular', ar: 'Rakkas_400Regular' }, size: { en: 58, ar: 64 },
      fill: { colors: ['#E45BC8', '#E45BC8', '#FF9A3D', '#FF9A3D'], locations: [0, 0.48, 0.52, 1], across: true }, stroke: '#1A1230',
      drop: { y: 4, color: '#1A1230' }, glow: 'rgba(228,91,200,0.5)', skew: '-8deg',
      kicker: '#F3D9F0', bar: { track: 'rgba(26,18,48,0.7)', edge: '#FFFFFF', fill: { colors: ['#E45BC8', '#FF9A3D'], across: true } },
    },
  },
  // dawn sky: soft rounded letters, mint to rose-gold
  race: {
    art: require('../../../assets/images/loading/coop.webp'), label: 'modeRace',
    look: {
      font: { en: 'Fredoka_700Bold', ar: 'Lemonada_700Bold' }, size: { en: 68, ar: 58 },
      fill: { colors: ['#8FF0D6', '#FFFFFF', '#F7B9A0'], across: true }, drop: { y: 3, color: '#2E6E66' }, glow: 'rgba(143,240,214,0.6)',
      kicker: '#E8FFF8', bar: { track: 'rgba(255,255,255,0.3)', edge: '#FFFFFF', fill: { colors: ['#6FE0C4', '#F7B9A0'], across: true } },
    },
  },
};
// each page loads only its own two fonts
export const FONTS: Record<string, number> = {
  CaveatBrush_400Regular: require('@expo-google-fonts/caveat-brush/400Regular/CaveatBrush_400Regular.ttf'),
  Marhey_700Bold: require('@expo-google-fonts/marhey/700Bold/Marhey_700Bold.ttf'),
  LuckiestGuy_400Regular: require('@expo-google-fonts/luckiest-guy/400Regular/LuckiestGuy_400Regular.ttf'),
  Lalezar_400Regular: require('@expo-google-fonts/lalezar/400Regular/Lalezar_400Regular.ttf'),
  Bangers_400Regular: require('@expo-google-fonts/bangers/400Regular/Bangers_400Regular.ttf'),
  Rakkas_400Regular: require('@expo-google-fonts/rakkas/400Regular/Rakkas_400Regular.ttf'),
  Fredoka_700Bold: require('@expo-google-fonts/fredoka/700Bold/Fredoka_700Bold.ttf'),
  Lemonada_700Bold: require('@expo-google-fonts/lemonada/700Bold/Lemonada_700Bold.ttf'),
};

const cssGrad = (g: Grad) => `linear-gradient(${g.across ? '90deg' : '180deg'}, ${g.colors.map((c, i) => `${c}${g.locations ? ` ${g.locations[i] * 100}%` : ''}`).join(', ')})`;

/** Text filled with a gradient (a mask on phones, the CSS text clip on web). */
function GradText({ g, style, children }: { g: Grad; style: TextStyle; children: ReactNode }) {
  if (Platform.OS === 'web') {
    return <Text style={[style, { color: 'transparent', backgroundImage: cssGrad(g), backgroundClip: 'text', WebkitBackgroundClip: 'text' } as TextStyle]}>{children}</Text>;
  }
  return (
    <MaskedView maskElement={<Text style={style}>{children}</Text>}>
      <LinearGradient colors={g.colors} locations={g.locations} start={{ x: 0, y: 0 }} end={g.across ? { x: 1, y: 0 } : { x: 0, y: 1 }}>
        <Text style={[style, { opacity: 0 }]}>{children}</Text>
      </LinearGradient>
    </MaskedView>
  );
}

export function Title({ text, look, k, ar }: { text: string; look: Look; k: number; ar: boolean }) {
  const size = look.size[ar ? 'ar' : 'en'] * k;
  const base: TextStyle = { fontFamily: look.font[ar ? 'ar' : 'en'], fontSize: size, lineHeight: size * (ar ? 1.45 : 1.12), textAlign: 'center', includeFontPadding: false, letterSpacing: ar ? 0 : 1, paddingHorizontal: size * 0.12 };
  const words = !ar && look.word2 ? text.split(' ') : null;
  const solid = (color: string, second?: string) =>
    words && second ? <Text style={[base, { color }]}>{words.slice(0, -1).join(' ')} <Text style={{ color: second }}>{words[words.length - 1]}</Text></Text> : <Text style={[base, { color }]}>{text}</Text>;
  const sw = 2 * k;
  const ring = look.stroke ? [[-sw, 0], [sw, 0], [0, -sw], [0, sw], [-sw, -sw], [sw, sw], [-sw, sw], [sw, -sw]] : [];
  const layer = (dx: number, dy: number, node: ReactNode, key: string) => <View key={key} pointerEvents="none" style={{ position: 'absolute', left: dx, right: -dx, top: dy, alignItems: 'center' }}>{node}</View>;
  const transform = [...(look.tilt?.[ar ? 'ar' : 'en'] ? [{ rotate: look.tilt[ar ? 'ar' : 'en']! }] : []), ...(look.skew && !ar ? [{ skewX: look.skew }] : [])];
  return (
    <View style={{ alignSelf: 'stretch', alignItems: 'center', transform }}>
      {/* glow + solid drop below, then the edge, then the fill */}
      {layer(0, look.drop.y * k, <Text style={[base, { color: look.drop.color, textShadowColor: look.glow, textShadowRadius: 16 * k, textShadowOffset: { width: 0, height: 0 } }]}>{text}</Text>, 'drop')}
      {ring.map(([dx, dy], i) => layer(dx, dy, <Text style={[base, { color: look.stroke }]}>{text}</Text>, `s${i}`))}
      {typeof look.fill === 'string' ? solid(look.fill, look.word2) : <GradText g={look.fill} style={base}>{text}</GradText>}
    </View>
  );
}

function ModeLoading({ mode }: { mode: ModeKey }) {
  const page = PAGES[mode];
  const look = page.look;
  const { k } = useFrame();
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, lang, heavyFont } = useI18n();
  const ar = lang === 'ar';
  const fam = look.font[ar ? 'ar' : 'en'];
  const [fontReady, fontErr] = useFonts({ [fam]: FONTS[fam] });
  // the art settles from a slight zoom and the line fills over the 2 s (both on the UI thread, so they keep moving while
  // the mode page builds underneath)
  const zoom = useSharedValue(1.06);
  const fill = useSharedValue(0);
  useEffect(() => {
    zoom.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    fill.value = withTiming(1, { duration: LOADING_MS, easing: Easing.linear });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const artSt = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const barSt = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const barW = Math.min(W * 0.56, 240 * k);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1B1A2E', overflow: 'hidden' }]}>
      <Animated.View entering={appear()} style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, artSt]}>
        <Image source={page.art} style={{ width: '100%', height: '100%' }} contentFit="cover" contentPosition="center" />
      </Animated.View>
      <View style={{ position: 'absolute', top: insets.top + 40 * k, left: 16 * k, right: 16 * k, alignItems: 'center' }}>
        {fontReady || fontErr ? (
          <Animated.View entering={appear(150)} style={{ alignSelf: 'stretch', alignItems: 'center' }}>
            <Text style={{ fontFamily: heavyFont, fontSize: (ar ? 13 : 12) * k, lineHeight: (ar ? 22 : 18) * k, letterSpacing: ar ? 0 : 4 * k, color: look.kicker, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 * k, textShadowOffset: { width: 0, height: 1 } }}>{t('appKicker')}</Text>
            <Title text={t(page.label)} look={look} k={k} ar={ar} />
          </Animated.View>
        ) : null}
        {/* the line loader sits under the title (Yazan 2026-12-02); in Arabic it fills from the right */}
        <View style={{ marginTop: 22 * k, width: barW, height: 9 * k, borderRadius: 5 * k, backgroundColor: look.bar.track, borderWidth: 1.5 * k, borderColor: look.bar.edge, overflow: 'hidden', alignItems: ar ? 'flex-end' : 'flex-start' }}>
          <Animated.View style={[{ height: '100%', borderRadius: 5 * k, overflow: 'hidden' }, barSt]}>
            <LinearGradient colors={look.bar.fill.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: barW, height: '100%', position: 'absolute', [ar ? 'right' : 'left']: 0 }} />
          </Animated.View>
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
  useEffect(() => {
    if (!cover) return;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setContent(true)); });
    // the cover stops catching taps the moment it starts to fade (Yazan 2026-12-13: a tap during the fade did nothing),
    // then goes one frame later
    const id = setTimeout(() => {
      setFading(true);
      show.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
      requestAnimationFrame(() => setCover(false));
    }, LOADING_MS);
    return () => { cancelAnimationFrame(raf); clearTimeout(id); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pageSt = useAnimatedStyle(() => ({ opacity: show.value }));
  return (
    <View style={{ flex: 1, backgroundColor: '#1B1A2E' }}>
      {content ? <Animated.View style={[{ flex: 1 }, pageSt]}><UnderCover.Provider value={intro === '1'}>{children}</UnderCover.Provider></Animated.View> : null}
      {cover ? (
        <Animated.View exiting={disappear()} pointerEvents={fading ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}>
          <ModeLoading mode={mode} />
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
