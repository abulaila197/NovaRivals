import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

/** a finger that taps: "TAP" (How to play, and before the first tap of every flight) */
export function TapHint({ k, W, H }: { k: number; W: number; H: number }) {
  const { t, titleFont } = useI18n();
  const ph = useSharedValue(0);
  useEffect(() => { ph.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finger = useAnimatedStyle(() => ({ transform: [{ translateY: -10 * k * ph.value }, { scale: 1 - 0.08 * ph.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: 1 - ph.value, transform: [{ scale: 0.6 + ph.value * 0.8 }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: W * 0.5 - 60 * k, top: H * 0.6, width: 120 * k, alignItems: 'center' }}>
      <Text style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: 42 * k, color: '#FFFFFF', textShadowColor: 'rgba(58,30,16,0.85)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 4 * k }}>{t('jhTap')}</Text>
      <Animated.View style={[{ marginTop: 10 * k, width: 40 * k, height: 40 * k, borderRadius: 20 * k, borderWidth: 3 * k, borderColor: '#FFFFFF' }, ring]} />
      <Animated.View style={[{ marginTop: -30 * k, marginLeft: 18 * k }, finger]}>
        <Svg width={46 * k} height={58 * k} viewBox="0 0 46 58">
          <Path d="M14 6 a5 5 0 0 1 10 0 V26 a5 5 0 0 1 9 -1 a5 5 0 0 1 8 2 V44 c0 8 -6 13 -14 13 h-6 c-7 0 -11 -4 -14 -10 L1 36 a5 5 0 0 1 8 -5 L14 37 Z" fill="#FFFFFF" stroke={C.brownDark} strokeWidth={2.6} strokeLinejoin="round" />
          <Path d="M24 24 V34 M33 26 V35" stroke={C.brownDark} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

