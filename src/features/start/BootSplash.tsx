import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { splashUp, useBootDone } from './boot';
import { bootMark } from './bootLog';

const NOVA = require('../../../assets/images/splash-nova.webp');
// Same NOVA splash as MedNova: a 1320 x 504 picture whose letters span 1240 px; letters drawn at 0.8 x 0.8 of the width.
const PIC_W = 1320;
const ART_AR = 504 / PIC_W;
const LETTERS = 0.8 * 0.8;
/** if no intro takes over (reduce motion, a link opened another page), the splash leaves this long after `hide` */
const NO_INTRO_MS = 600;

/**
 * The phone's own splash is plain black (app.json); this NOVA splash takes over at once and leaves at once. No fade in
 * or out (Yazan 2026-12-22: any splash in/out effect looks like lag). Once `hide` is true the home intro removes it in
 * the frame of its first picture (boot.ts splashUp); then it is unmounted.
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
  if (gone) return null;
  // On a tablet the letters follow the phone-like column, not the full width.
  const base = Math.min(width, height * 0.62);
  const w = ((base * LETTERS) / 1120) * PIC_W;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, s.root, st]}
      pointerEvents={hide ? 'none' : 'auto'}
      onLayout={() => { bootMark('NOVA splash drawn'); void SplashScreen.hideAsync(); }}
    >
      <Image source={NOVA} style={{ width: w, height: w * ART_AR }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

const s = StyleSheet.create({ root: { backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', zIndex: 50 } });
