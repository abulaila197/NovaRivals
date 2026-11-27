import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const NOVA = require('../../../assets/images/splash-nova.webp');
// Same NOVA splash as MedNova: a 1320 x 504 picture whose letters span 1240 px; letters drawn at 0.8 x 0.8 of the width.
const PIC_W = 1320;
const ART_AR = 504 / PIC_W;
const LETTERS = 0.8 * 0.8;

/**
 * The phone's own splash is plain black (app.json); this NOVA splash takes over at once and fades out once `hide` is true.
 */
export function BootSplash({ hide }: { hide: boolean }) {
  const { width, height } = useWindowDimensions();
  const [gone, setGone] = useState(false);
  const o = useSharedValue(1);
  useEffect(() => {
    if (hide) o.value = withTiming(0, { duration: 300 }, (fin) => { if (fin) scheduleOnRN(setGone, true); });
  }, [hide, o]);
  const fade = useAnimatedStyle(() => ({ opacity: o.value }));
  if (gone) return null;
  // On a tablet the letters follow the phone-like column, not the full width.
  const base = Math.min(width, height * 0.62);
  const w = ((base * LETTERS) / 1120) * PIC_W;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, s.root, fade]}
      pointerEvents={hide ? 'none' : 'auto'}
      onLayout={() => void SplashScreen.hideAsync()}
    >
      <Image source={NOVA} style={{ width: w, height: w * ART_AR }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

const s = StyleSheet.create({ root: { backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', zIndex: 50 } });
