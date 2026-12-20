import { Image } from 'expo-image';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { HELPER_ART } from '@/features/game/ui';

/**
 * Fix helper motion (Yazan 2026-12-06: "eraser rub"). The Fix eraser comes onto the tile, rubs side to side, the wrong
 * X fades under it with a few crumbs, and the tile flashes clean. The mark is already cleared when this plays; the X
 * drawn here is its picture fading out. Light: one clock on the UI thread drives everything, about 1.3 s.
 */
const MS = 1300;
const CRUMBS = 7;

export function EraseFx({ k, x, y, size }: { k: number; x: number; y: number; size: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withTiming(1, { duration: MS, easing: Easing.linear }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // all timings below are in seconds of the 1.3 s run
  const at = (v: number) => { 'worklet'; return v * (MS / 1000); };
  const glowSt = useAnimatedStyle(() => {
    const s = at(t.value);
    return { opacity: s < 0.25 ? s / 0.25 : s < 1 ? 1 - (s - 0.25) / 0.75 : 0 };
  });
  const xSt = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.max(0, at(t.value) - 0.2) / 0.65) }));
  const eraserSt = useAnimatedStyle(() => {
    const s = at(t.value);
    const ein = Math.min(1, s / 0.18), eout = Math.min(1, Math.max(0, (s - 0.95) / 0.2));
    const rub = s > 0.15 && s < 0.95 ? Math.sin(((s - 0.15) * Math.PI * 2) / 0.27) : 0;
    return { opacity: ein * (1 - eout), transform: [{ translateX: rub * size * 0.22 }, { translateY: -size * 0.08 }, { rotate: `${rub * 7}deg` }, { scale: 0.85 + 0.15 * ein }] };
  });
  const flashSt = useAnimatedStyle(() => {
    const s = at(t.value);
    return { opacity: s > 0.85 && s < 1.3 ? (1 - (s - 0.85) / 0.45) * 0.4 : 0 };
  });
  const r = Math.max(5, size * 0.17);
  const xw = size * 0.56;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', zIndex: 5, left: x, top: y, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', left: -2 * k, top: -2 * k, right: -2 * k, bottom: -2 * k, borderRadius: r + 2 * k, borderWidth: 3 * k, borderColor: '#FFFFFF', boxShadow: `0px 0px ${12 * k}px rgba(255,255,255,0.95)` }, glowSt]} />
      <Animated.View style={xSt}>
        <Svg width={xw} height={xw} viewBox="0 0 20 20">
          <Path d="M5 5L15 15M15 5L5 15" stroke="#FFFFFF" strokeWidth={3.6} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: r, backgroundColor: '#FFFFFF' }, flashSt]} />
      {Array.from({ length: CRUMBS }, (_, i) => <Crumb key={i} t={t} i={i} size={size} />)}
      <Animated.View style={[{ position: 'absolute', width: size * 0.95, height: size * 0.95 }, eraserSt]}>
        <Image source={HELPER_ART.fix} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={0} />
      </Animated.View>
    </View>
  );
}

function Crumb({ t, i, size }: { t: SharedValue<number>; i: number; size: number }) {
  const d = Math.max(3, size * 0.07);
  const st = useAnimatedStyle(() => {
    const s = t.value * (MS / 1000);
    const u = Math.min(1, Math.max(0, (s - (0.25 + i * 0.09)) / 0.5));
    const on = u > 0 && u < 1;
    const dx = (i % 2 ? 1 : -1) * size * (0.15 + 0.25 * u) * (1 + (i % 3) * 0.3);
    const dy = size * (0.1 + 0.35 * u * u);
    return { opacity: on ? 1 - u : 0, transform: [{ translateX: dx }, { translateY: dy }] };
  });
  return <Animated.View style={[{ position: 'absolute', width: d, height: d, borderRadius: d, backgroundColor: '#F2B3A0' }, st]} />;
}
