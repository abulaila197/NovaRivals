import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

/**
 * The face stamp motion (Yazan 2026-12-06, option B + wobble), shared by Moon Camp (board + stamp row) and Fuel Up
 * (face over a full rocket + face row). The face pops in with a white flash and a few sparkles, then tilts right and
 * left like a steering wheel and settles, never leaving its place. `ring` adds the gold ring used in the stamp rows.
 *
 * The one exception to the "plain fade only" rule (src/theme/motion.ts), picked by Yazan for stamps. Light on purpose:
 * one view scales/rotates, one flash, `sparks` small stars, all on the UI thread, about 1 s, only on the new stamp.
 */
const POP_MS = 300;
const SPARK_MS = 600;
const WOBBLE = [18, -14, 9, -5, 2, 0]; // degrees, each swing WOBBLE_MS
const WOBBLE_MS = 120;

export function StampPop({ size, delay = 0, ring = false, sparks = 6, children }: { size: number; delay?: number; ring?: boolean; sparks?: number; children: ReactNode }) {
  const pop = useSharedValue(0);
  const fx = useSharedValue(0);
  const turn = useSharedValue(0);
  useEffect(() => {
    pop.value = withDelay(delay, withTiming(1, { duration: POP_MS, easing: Easing.out(Easing.back(1.9)) }));
    fx.value = withDelay(delay + 40, withTiming(1, { duration: SPARK_MS, easing: Easing.out(Easing.cubic) }));
    turn.value = withDelay(delay + POP_MS * 0.7, withSequence(...WOBBLE.map((d) => withTiming(d, { duration: WOBBLE_MS, easing: Easing.inOut(Easing.sin) }))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const faceSt = useAnimatedStyle(() => ({ opacity: pop.value > 0 ? 1 : 0, transform: [{ rotate: `${turn.value}deg` }, { scale: pop.value }] }));
  const flashSt = useAnimatedStyle(() => ({ opacity: fx.value > 0 && fx.value < 1 ? (1 - fx.value) * 0.7 : 0, transform: [{ scale: 0.6 + 0.6 * fx.value }] }));
  const ringSt = useAnimatedStyle(() => ({ opacity: fx.value > 0 && fx.value < 1 ? 1 - fx.value : 0 }));
  return (
    <View pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: size * 1.1, height: size * 1.1, borderRadius: size, backgroundColor: '#FFFFFF' }, flashSt]} />
      {ring ? <Animated.View style={[{ position: 'absolute', width: size * 1.12, height: size * 1.12, borderRadius: size, borderWidth: Math.max(2, size * 0.08), borderColor: '#F5C542', boxShadow: `0px 0px ${size * 0.35}px rgba(245,197,66,0.95)` }, ringSt]} /> : null}
      <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, faceSt]}>{children}</Animated.View>
      {Array.from({ length: sparks }, (_, i) => <Spark key={i} t={fx} size={size} angle={(i * Math.PI * 2) / sparks + 0.3} />)}
    </View>
  );
}

function Spark({ t, size, angle }: { t: SharedValue<number>; size: number; angle: number }) {
  const s = size * 0.24;
  const st = useAnimatedStyle(() => {
    const d = size * (0.45 + 0.45 * t.value);
    const on = t.value > 0 && t.value < 1;
    return { opacity: on ? 1 - t.value : 0, transform: [{ translateX: Math.cos(angle) * d }, { translateY: Math.sin(angle) * d }, { scale: 1 - 0.7 * t.value }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', width: s, height: s }, st]}>
      <Svg width={s} height={s} viewBox="-10 -10 20 20">
        <Path d="M0 -10 Q0 0 10 0 Q0 0 0 10 Q0 0 -10 0 Q0 0 0 -10Z" fill="#FFFFFF" stroke="rgba(245,197,66,0.9)" strokeWidth={1.2} />
      </Svg>
    </Animated.View>
  );
}

/** A soft gold glow around a stamp row once every stamp is in (one pulse). */
export function RowGlow({ radius, delay = 0 }: { radius: number; delay?: number }) {
  const g = useSharedValue(0);
  useEffect(() => { g.value = withDelay(delay, withSequence(withTiming(1, { duration: 320 }), withTiming(0, { duration: 420 }))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: g.value }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -4, top: -4, right: -4, bottom: -4, borderRadius: radius + 4, borderWidth: 3, borderColor: '#F5C542', boxShadow: '0px 0px 16px rgba(245,197,66,0.9)' }, st]} />;
}
