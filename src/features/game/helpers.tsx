import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { HELPER_ART, RED } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { C } from '@/theme/colors';

/** Pieces every game's board block uses: helper buttons and the tutorial's glowing hints. */

/** Pulsing ring around the tile the tutorial wants tapped. */
export function HintRing({ k, x, y, size }: { k: number; x: number; y: number; size: number }) {
  // pulses in the game's yellow so it reads on white tiles too
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 0.08 }], opacity: 0.75 + p.value * 0.25 }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 5, left: x - 5 * k, top: y - 5 * k, width: size + 10 * k, height: size + 10 * k, borderRadius: size * 0.28, borderWidth: 4 * k, borderColor: '#FFB400', boxShadow: `0px 0px ${12 * k}px rgba(255,180,0,0.9)` }, st]} />
  );
}

export function HelperButton({ k, h, count, label, isRTL, onPress, pulse, dim }: { k: number; h: HelperId; count: number; label: string; isRTL: boolean; onPress: () => void; pulse?: boolean; dim?: boolean }) {
  const size = 53 * k;
  // tutorial: the taught helper pulses with a yellow ring; the others fade back
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = pulse ? withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true) : withTiming(0, { duration: 150 });
  }, [pulse]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 0.08 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: p.value }));
  const tutorial = pulse || dim;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tutorial ? label : `${label} ${count}`} onPress={onPress} style={({ pressed }) => ({ opacity: dim ? 0.4 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Animated.View style={st}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -5 * k, top: -5 * k, width: size + 10 * k, height: size + 10 * k, borderRadius: 21 * k, borderWidth: 3.5 * k, borderColor: '#FFB400', boxShadow: `0px 0px ${12 * k}px rgba(255,180,0,0.9)` }, ring]} />
        <View style={{ width: size, height: size, borderRadius: 17 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
          <Image source={HELPER_ART[h]} style={{ width: size * 0.8, height: size * 0.8 }} contentFit="contain" transition={0} />
        </View>
      </Animated.View>
      {tutorial ? null : (
        <View style={{ position: 'absolute', top: -6 * k, [isRTL ? 'left' : 'right']: -6 * k, minWidth: 22 * k, height: 22 * k, borderRadius: 11 * k, paddingHorizontal: 4 * k, backgroundColor: count > 0 ? RED : C.brownMid, borderWidth: 2 * k, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          {count > 0 ? (
            <Text style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: 12 * k, lineHeight: 16 * k, color: '#FFFFFF', includeFontPadding: false }}>{count}</Text>
          ) : (
            <Svg width={9 * k} height={9 * k} viewBox="0 0 12 12"><Path d="M3 1.5v9l7.5-4.5z" fill="#FFFFFF" /></Svg>
          )}
        </View>
      )}
    </Pressable>
  );
}

/** Tutorial: a tile the player should mark X now. */
export function GuideGlow({ k, x, y, size }: { k: number; x: number; y: number; size: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.55 + p.value * 0.45 }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 4, left: x, top: y, width: size, height: size, borderRadius: size * 0.22, borderWidth: 3 * k, borderColor: '#FFB400', backgroundColor: 'rgba(255,255,255,0.3)' }, st]} />;
}
