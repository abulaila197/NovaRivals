import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '@/i18n';
import { setLoadPhotoReady, setNovaShown, splashUp, useBootDone, useBootPhase, useNovaShown } from './boot';
import { bootMark, bootMarks, onBootMark } from './bootLog';

const NOVA = require('../../../assets/images/splash-nova.webp');
/** the loading page's photo: Sovereign raising his sceptre (Yazan, Dec 22), 768 x 1376 */
const PHOTO = require('../../../assets/images/loading-sovereign.webp');
const PHOTO_W = 768;
const PHOTO_H = 1376;
/** a darker shade of the photo's bottom edge (#2e2d2d), the band under the photo that holds the bar */
const BAND = '#1C1B1B';
const BAND_CLEAR = 'rgba(28,27,27,0)';
// Same NOVA splash as MedNova: a 1320 x 504 picture whose letters span 1240 px; letters drawn at 0.8 x 0.8 of the width.
const PIC_W = 1320;
const ART_AR = 504 / PIC_W;
const LETTERS = 0.8 * 0.8;
/** if no intro takes over (reduce motion, a link opened another page), the splash leaves this long after `hide` */
const NO_INTRO_MS = 600;
/** if the phone never reports NOVA's picture as shown, start-up goes on this long after NOVA's page is up */
const NOVA_PICTURE_MAX_MS = 1500;

/** NOVA is on screen: the phone's black launch cover leaves and the start-up work begins (boot.ts useNovaShown) */
function novaUp(how: string) {
  bootMark(how);
  setNovaShown();
  void SplashScreen.hideAsync();
}

/**
 * The phone's own splash is plain black (app.json); this NOVA splash takes over at once and leaves at once. No fade in
 * or out (Yazan 2026-12-22: any splash in/out effect looks like lag). After NOVA's 2 s the Sovereign loading page
 * (drawn underneath once NOVA is visible) shows while the rest of the start-up work runs (app/_layout BootGate). Once `hide`
 * is true the home intro removes both in the frame of its first picture (boot.ts splashUp); then they are unmounted.
 */
export function BootSplash() {
  const hide = useBootDone();
  const { width, height } = useWindowDimensions();
  const [gone, setGone] = useState(false);
  useEffect(() => { splashUp.value = 1; }, []);
  useEffect(() => {
    if (!hide) return;
    const a = setTimeout(() => { if (splashUp.value) { bootMark('splash removed without intro'); splashUp.value = 0; } }, NO_INTRO_MS);
    const b = setTimeout(() => setGone(true), NO_INTRO_MS + 400);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [hide]);
  const st = useAnimatedStyle(() => ({ opacity: splashUp.value ? 1 : 0 }));
  const phase = useBootPhase();
  const shown = useNovaShown();
  const [laidOut, setLaidOut] = useState(false);
  useEffect(() => {
    if (!laidOut || shown) return;
    const id = setTimeout(() => novaUp('NOVA picture not reported (limit)'), NOVA_PICTURE_MAX_MS);
    return () => clearTimeout(id);
  }, [laidOut, shown]);
  if (gone) return null;
  // On a tablet the letters follow the phone-like column, not the full width.
  const base = Math.min(width, height * 0.62);
  const w = ((base * LETTERS) / 1120) * PIC_W;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, s.root, st]}
      pointerEvents={hide ? 'none' : 'auto'}
      onLayout={() => { if (!laidOut) { bootMark('NOVA page up (no picture yet)'); setLaidOut(true); } }}
    >
      {/* the loading page: drawn under NOVA once NOVA is visible (its big photo must not hold NOVA's picture back), so
          it shows complete the moment NOVA goes */}
      {shown ? <LoadPage /> : null}
      {phase === 'splash' ? (
        <View style={[StyleSheet.absoluteFill, s.nova]}>
          <Image source={NOVA} style={{ width: w, height: w * ART_AR }} contentFit="contain" transition={0} priority="high"
            onDisplay={() => { if (!shown) novaUp('NOVA picture shown'); }} onError={() => { if (!shown) novaUp('NOVA picture failed'); }} />
        </View>
      ) : null}
    </Animated.View>
  );
}

/**
 * The bar follows the real start-up pieces as they end (start/bootLog marks), weighted by how long each usually takes
 * on Yazan's phone. It never runs ahead of the work; each step glides in 250 ms on the UI thread.
 */
const STEPS: [string, number][] = [
  ['Home + intro pictures read', 1],
  ['fonts loaded', 1],
  ['menu building: albums', 2], // = Characters built
  ['menu building: shop', 2],
  ['menu building: quests', 2],
  ['menus built', 2],
  ['shared sounds decoded', 2],
  ['ads: consent checked', 1],
  ['ads: SDK started', 2],
  ['ads ready (started + first ad)', 3],
];
const STEPS_ALL = STEPS.reduce((a, [, n]) => a + n, 0);
function progress() {
  let done = 0;
  for (const [name, n] of STEPS) if (bootMarks.some((m) => m.name === name || (name === 'menus built' && m.name.startsWith('menus Admin test')))) done += n;
  return done / STEPS_ALL;
}

function LoadPage() {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { lang } = useI18n();
  const ar = lang === 'ar';
  const k = Math.min(W / 390, H / 844);
  const fill = useSharedValue(progress());
  useEffect(() => onBootMark(() => { fill.value = withTiming(progress(), { duration: 250 }); }), [fill]);
  const barSt = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const barW = Math.min(W * 0.62, 260 * k);
  // the whole photo at full width (Dec 22, Yazan: filling a tall phone's screen zoomed it ~18% and cut its sides); the
  // space left under it is a dark band in the photo's ground colour, with the bar in it. A screen too short for the
  // full-width photo (tablets) fills with it instead.
  const photoH = (W * PHOTO_H) / PHOTO_W;
  const fits = photoH <= H - 60 * k;
  const bandH = fits ? H - photoH : 0;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: BAND }]}>
      <Image source={PHOTO} style={fits ? { position: 'absolute', top: 0, left: 0, width: W, height: photoH } : StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={0} onLoad={setLoadPhotoReady} onError={setLoadPhotoReady} />
      {fits ? (
        <LinearGradient colors={[BAND_CLEAR, BAND]} style={{ position: 'absolute', left: 0, right: 0, top: photoH - 70 * k, height: 70 * k }} />
      ) : (
        <LinearGradient colors={[BAND_CLEAR, BAND]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H * 0.25 }} />
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: fits ? Math.max(insets.bottom, 0) + (bandH - insets.bottom - 11 * k) / 2 : insets.bottom + 46 * k, alignItems: 'center' }}>
        <View style={{ width: barW, height: 11 * k, borderRadius: 6 * k, backgroundColor: 'rgba(26,14,40,0.7)', borderWidth: 1.5 * k, borderColor: '#FFE9B0', overflow: 'hidden', alignItems: ar ? 'flex-end' : 'flex-start' }}>
          <Animated.View style={[{ height: '100%', borderRadius: 6 * k, overflow: 'hidden' }, barSt]}>
            <LinearGradient colors={['#C98A12', '#FFE27A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: barW, height: '100%', position: 'absolute', [ar ? 'right' : 'left']: 0 }} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  nova: { backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' },
});
