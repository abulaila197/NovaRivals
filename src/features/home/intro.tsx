/**
 * Home intro A, "Saber clash" (approved by Yazan 2026-11-27; preview newapp/motion/intro-preview-AB.html).
 * After the NOVA splash: two sabers slash an X, the logo slams in where they cross, the world shakes, dust and
 * little stars burst, a shine runs over the logo, then the logo glides to its home spot and the home screen builds in.
 * All times are in ms from the intro start.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type EasingFunction,
  type EasingFunctionFactory,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

export const T = {
  saberA: 0,
  saberB: 140,
  saberDur: 620,
  hit: 480,
  slam: 520, // logo slam starts (hit + 40)
  slamDur: 520,
  shake: 740,
  dust: 730,
  stars: 780,
  shine: 1240,
  glide: 1830,
  glideDur: 620,
  ui: 2090,
} as const;

export const EASE = {
  out: Easing.bezier(0.2, 0.8, 0.2, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  back: Easing.bezier(0.34, 1.56, 0.64, 1),
  slam: Easing.bezier(0.5, 0, 0.4, 1),
};

/** A 0 -> 1 progress that starts `delay` ms after `run` turns true (or sits at 1 when `skip`). */
export function useProgress(run: boolean, delay: number, duration: number, easing: EasingFunction | EasingFunctionFactory = EASE.out, skip = false) {
  const p = useSharedValue(skip ? 1 : 0);
  useEffect(() => {
    if (skip) p.value = 1;
    else if (run) p.value = withDelay(delay, withTiming(1, { duration, easing }));
  }, [run, skip, delay, duration, easing, p]);
  return p;
}

/** Respect the phone's reduce-motion setting: the intro is skipped and home shows at once. */
export function useReduceMotion() {
  const [rm, setRm] = useState<boolean | null>(null);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setRm).catch(() => setRm(false));
  }, []);
  return rm; // null while unknown
}

const STAR = 'M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z';

function Saber({ k, rot, colors, glow, p }: { k: number; rot: number; colors: string[]; glow: string; p: SharedValue<number> }) {
  const st = useAnimatedStyle(() => {
    const a = interpolate(p.value, [0, 0.55, 1], [0, 1, 1], 'clamp');
    return {
      opacity: p.value === 0 ? 0 : interpolate(p.value, [0, 0.8, 1], [1, 1, 0], 'clamp'),
      transform: [
        { rotate: `${rot}deg` },
        { translateX: (a - 1) * 520 * k },
        { scaleX: interpolate(p.value, [0, 0.55, 0.8, 1], [0.3, 1, 1, 1.1], 'clamp') },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: -310 * k, top: -7 * k, width: 620 * k, height: 14 * k, borderRadius: 7 * k, boxShadow: `0px 0px ${18 * k}px ${6 * k}px ${glow}` },
        st,
      ]}
    >
      <LinearGradient
        colors={colors as [string, string, ...string[]]}
        locations={[0, 0.3, 0.5, 0.7, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ flex: 1, borderRadius: 7 * k }}
      />
    </Animated.View>
  );
}

function Flash({ k, p }: { k: number; p: SharedValue<number> }) {
  const st = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.25, 1], [0, 1, 0], 'clamp'),
    transform: [{ scale: interpolate(p.value, [0, 0.25, 1], [0.2, 1, 2.6], 'clamp') }],
  }));
  const d = 300 * k;
  return (
    <Animated.View style={[{ position: 'absolute', left: -d / 2, top: -d / 2, width: d, height: d }, st]}>
      <Svg width={d} height={d} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="fl" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFBEF" stopOpacity={1} />
            <Stop offset="0.25" stopColor="#FFE8AA" stopOpacity={0.9} />
            <Stop offset="0.65" stopColor="#FFD68C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#fl)" />
      </Svg>
    </Animated.View>
  );
}

type PuffSpec = { r: number; x0: number; y0: number; x1: number; y1: number; x2: number; y2: number; dur: number };

function Puff({ k, s, run }: { k: number; s: PuffSpec; run: boolean }) {
  const p = useProgress(run, T.dust, s.dur);
  const st = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.3, 1], [0, 1, 0], 'clamp'),
    transform: [
      { translateX: interpolate(p.value, [0, 0.3, 1], [s.x0, s.x1, s.x2]) * k },
      { translateY: interpolate(p.value, [0, 0.3, 1], [s.y0, s.y1, s.y2]) * k },
      { scale: interpolate(p.value, [0, 0.3, 1], [0.3, 1, 1.4]) },
    ],
  }));
  const r = s.r * k;
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: -r, top: -r, width: 2 * r, height: 2 * r, borderRadius: r, backgroundColor: '#F3DFC0', boxShadow: `inset ${-3 * k}px ${-4 * k}px 0px rgba(180,130,80,0.18)` },
        st,
      ]}
    />
  );
}

function Star({ k, x, y, delay, run }: { k: number; x: number; y: number; delay: number; run: boolean }) {
  const p = useProgress(run, delay, 800);
  const st = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.45, 1], [0, 1, 0], 'clamp'),
    transform: [
      { translateX: interpolate(p.value, [0, 0.45, 1], [x * 0.5, x, x * 1.15]) * k },
      { translateY: interpolate(p.value, [0, 0.45, 1], [y * 0.5, y, y * 1.15]) * k },
      { scale: interpolate(p.value, [0, 0.45, 1], [0, 1.1, 0.4]) },
      { rotate: `${interpolate(p.value, [0, 0.45, 1], [0, 90, 160])}deg` },
    ],
  }));
  const d = 22 * k;
  return (
    <Animated.View style={[{ position: 'absolute', left: -d / 2, top: -d / 2, width: d, height: d }, st]}>
      <Svg width={d} height={d} viewBox="0 0 24 24">
        <Path d={STAR} fill="#5A3420" />
      </Svg>
    </Animated.View>
  );
}

const STARS: [number, number][] = [[-150, -120], [150, -110], [-165, 40], [165, 60], [-110, 150], [120, 160]];

/** Sabers, flash, dust and stars, centred on (cx, cy). Drawn only while the intro runs. */
export function IntroFx({ k, cx, cy, run }: { k: number; cx: number; cy: number; run: boolean }) {
  const sa = useProgress(run, T.saberA, T.saberDur);
  const sb = useProgress(run, T.saberB, T.saberDur);
  const fl = useProgress(run, T.hit, 520, Easing.linear);
  // fixed "random" dust so every start looks the same
  const puffs = useMemo<PuffSpec[]>(() => {
    const rnd = mulberry(7);
    return Array.from({ length: 12 }, (_, i) => {
      const ang = Math.PI * (0.05 + (0.9 * i) / 11);
      const dist = 120 + rnd() * 50;
      const x0 = Math.cos(ang) * 100;
      const y0 = Math.sin(ang) * 60 + 70;
      return { r: 10 + rnd() * 12, x0, y0, x1: x0 * 1.3, y1: y0 * 1.15, x2: Math.cos(ang) * dist * 1.4, y2: Math.sin(ang) * dist * 0.6 + 90, dur: 700 + rnd() * 200 };
    });
  }, []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: cx, top: cy, width: 0, height: 0, zIndex: 15 }}>
      <Saber k={k} rot={45} p={sa} glow="rgba(242,120,111,0.55)" colors={['rgba(244,138,126,0)', '#F48A7E', '#FFE9E2', '#F48A7E', 'rgba(244,138,126,0)']} />
      <Saber k={k} rot={-45} p={sb} glow="rgba(246,198,74,0.55)" colors={['rgba(246,198,74,0)', '#F6C64A', '#FFF6D8', '#F6C64A', 'rgba(246,198,74,0)']} />
      <Flash k={k} p={fl} />
      {puffs.map((s, i) => (
        <Puff key={i} k={k} s={s} run={run} />
      ))}
      {STARS.map(([x, y], i) => (
        <Star key={i} k={k} x={x} y={y} delay={T.stars + i * 40} run={run} />
      ))}
    </View>
  );
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
