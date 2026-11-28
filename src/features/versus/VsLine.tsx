import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';

/**
 * Straight VS line (Yazan 2026-11-28: the zigzag is gone) with a little intensity around it: it shoots out from its
 * middle, a soft dark shadow and a pulsing gold glow sit on both sides, a bright streak keeps running along it, and
 * sparks fly off it. Used on the 2-way result screen and the 8-way face-off.
 */
export function VsLine({ k, x, y, len, vertical = true, delay = 0, sparks = 8 }: { k: number; x: number; y: number; len: number; vertical?: boolean; delay?: number; sparks?: number }) {
  const th = 6 * k;
  const grow = useSharedValue(0);
  const glow = useSharedValue(0);
  const run = useSharedValue(0);
  useEffect(() => {
    grow.value = withDelay(delay, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
    glow.value = withDelay(delay, withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true));
    run.value = withDelay(delay + 300, withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.in(Easing.quad) }), withTiming(1, { duration: 700 })), -1, false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const growSt = useAnimatedStyle(() => ({ transform: [vertical ? { scaleY: grow.value } : { scaleX: grow.value }] }));
  const glowSt = useAnimatedStyle(() => ({ opacity: 0.45 + glow.value * 0.55 }));
  const streak = 110 * k;
  const runSt = useAnimatedStyle(() => {
    const p = -streak + run.value * (len + streak);
    return { opacity: run.value < 1 ? 1 : 0, transform: [vertical ? { translateY: p } : { translateX: p }] };
  });
  const box = vertical ? { left: x - th / 2, top: y, width: th, height: len } : { left: x, top: y - th / 2, width: len, height: th };
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <Animated.View style={[{ position: 'absolute', ...box }, growSt]}>
        {/* soft dark shadow on both sides */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, boxShadow: `0px 0px ${14 * k}px ${4 * k}px rgba(30,12,4,0.55)` }} />
        {/* gold glow, pulsing */}
        <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: th, boxShadow: `0px 0px ${12 * k}px ${3 * k}px rgba(255,200,60,0.95)` }, glowSt]} />
        {/* the line: gold edge, cream core */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#F6D470' }} />
        <View style={{ position: 'absolute', top: vertical ? 0 : th * 0.25, bottom: vertical ? 0 : th * 0.25, left: vertical ? th * 0.25 : 0, right: vertical ? th * 0.25 : 0, backgroundColor: '#FFF8EC' }} />
        {/* bright streak running along it */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
          <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: vertical ? th : streak, height: vertical ? streak : th }, runSt]}>
            <LinearGradient colors={['rgba(255,255,255,0)', '#FFFFFF', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={vertical ? { x: 0, y: 1 } : { x: 1, y: 0 }} style={{ flex: 1 }} />
          </Animated.View>
        </View>
      </Animated.View>
      {Array.from({ length: sparks }, (_, i) => <Spark key={i} k={k} i={i} x={x} y={y} len={len} vertical={vertical} delay={delay + 350} />)}
    </View>
  );
}

/** One spark that keeps flying off the line at its own spot and angle. */
function Spark({ k, i, x, y, len, vertical, delay }: { k: number; i: number; x: number; y: number; len: number; vertical: boolean; delay: number }) {
  const seed = useMemo(() => {
    const r = (n: number) => { const v = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    return { at: 0.06 + r(1) * 0.88, side: r(2) > 0.5 ? 1 : -1, dist: (26 + r(3) * 34) * k, drift: (r(4) - 0.5) * 30 * k, dur: 650 + r(5) * 500, wait: r(6) * 1400, size: (3 + r(7) * 3) * k };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay + seed.wait, withRepeat(withSequence(withTiming(1, { duration: seed.dur, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 }), withTiming(0, { duration: 500 + seed.wait * 0.4 })), -1, false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useSparkStyle(p, seed, vertical);
  const cx = vertical ? x : x + seed.at * len;
  const cy = vertical ? y + seed.at * len : y;
  return <Animated.View style={[{ position: 'absolute', left: cx - seed.size / 2, top: cy - seed.size / 2, width: seed.size, height: seed.size, borderRadius: seed.size, backgroundColor: '#FFE9A6', boxShadow: `0px 0px ${6 * k}px rgba(255,210,80,1)` }, st]} />;
}

function useSparkStyle(p: SharedValue<number>, s: { side: number; dist: number; drift: number }, vertical: boolean) {
  return useAnimatedStyle(() => {
    const out = s.side * s.dist * p.value;
    const along = s.drift * p.value;
    return {
      opacity: p.value === 0 ? 0 : 1 - p.value,
      transform: [{ translateX: vertical ? out : along }, { translateY: vertical ? along : out }, { scale: 1 - p.value * 0.5 }],
    };
  });
}
