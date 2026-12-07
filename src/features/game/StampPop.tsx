import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, measure, useAnimatedRef, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { sparkle } from '@/features/engine/Sparkles';

/**
 * The face stamp motion (Yazan 2026-12-06, option B + wobble), shared by Moon Camp (board + stamp row), Fuel Up
 * (face over a full rocket + face row) and Star Links. The face pops in with a white flash and a few sparkles, then
 * tilts right and left like a steering wheel and settles, never leaving its place. `ring` adds the gold ring used in
 * the stamp rows.
 *
 * The one exception to the "plain fade only" rule (src/theme/motion.ts), picked by Yazan for stamps. Since 2026-12-07
 * (smooth games) only the face itself is a view here: the flash, ring and sparkles are drawn by the app's one sparkle
 * layer (engine/Sparkles.tsx) at the place this measures on the UI thread, so a new stamp mounts almost nothing.
 */
const POP_MS = 300;
const WOBBLE = [18, -14, 9, -5, 2, 0]; // degrees, each swing WOBBLE_MS
const WOBBLE_MS = 120;

export function StampPop({ size, delay = 0, ring = false, sparks = 6, children }: { size: number; delay?: number; ring?: boolean; sparks?: number; children: ReactNode }) {
  const ref = useAnimatedRef<Animated.View>();
  const pop = useSharedValue(0);
  const turn = useSharedValue(0);
  useEffect(() => {
    pop.value = withDelay(delay, withTiming(1, { duration: POP_MS, easing: Easing.out(Easing.back(1.9)) }));
    turn.value = withDelay(delay + POP_MS * 0.7, withSequence(...WOBBLE.map((d) => withTiming(d, { duration: WOBBLE_MS, easing: Easing.inOut(Easing.sin) }))));
    const id = setTimeout(() => scheduleOnUI(() => {
      'worklet';
      const m = measure(ref);
      if (m) sparkle(m.pageX + m.width / 2, m.pageY + m.height / 2, size, { sparks, ring });
    }), delay + 40);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const faceSt = useAnimatedStyle(() => ({ opacity: pop.value > 0 ? 1 : 0, transform: [{ rotate: `${turn.value}deg` }, { scale: pop.value }] }));
  return (
    <Animated.View ref={ref} pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, faceSt]}>{children}</Animated.View>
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
