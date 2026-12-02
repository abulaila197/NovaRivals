import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import type { ModeKey } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

/** Mode loading pages (Yazan 2026-12-02): a full scene per mode for 2 s between Home and the mode. */
export const LOADING_MS = 2000;

const PAGES: Record<ModeKey, { art: number; label: StringKey; route: '/free' | '/league' | '/tournament' | '/coop'; bar: string }> = {
  free: { art: require('../../../assets/images/loading/free-play.webp'), label: 'modeFree', route: '/free', bar: '#F2A65A' },
  league: { art: require('../../../assets/images/loading/league.webp'), label: 'modeLeague', route: '/league', bar: '#F5C542' },
  tournament: { art: require('../../../assets/images/loading/tournament.webp'), label: 'modeTournament', route: '/tournament', bar: '#E45BC8' },
  race: { art: require('../../../assets/images/loading/coop.webp'), label: 'modeRace', route: '/coop', bar: '#6FE0C4' },
};
export const isModeKey = (m: unknown): m is ModeKey => typeof m === 'string' && m in PAGES;

export function ModeLoading({ mode }: { mode: ModeKey }) {
  const page = PAGES[mode];
  const { k } = useFrame();
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, titleFont, lang } = useI18n();
  // the art settles from a slight zoom, the line fills over the 2 s, then the mode fades in over it
  const zoom = useSharedValue(1.06);
  const fill = useSharedValue(0);
  useEffect(() => {
    zoom.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    fill.value = withTiming(1, { duration: LOADING_MS, easing: Easing.linear });
    const id = setTimeout(() => router.replace(page.route), LOADING_MS);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const artSt = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const barSt = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const barW = Math.min(W * 0.62, 320 * k);
  return (
    <View style={{ flex: 1, backgroundColor: '#1B1A2E', overflow: 'hidden' }}>
      <Animated.View entering={FadeIn.duration(400)} style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, artSt]}>
        <Image source={page.art} style={{ width: '100%', height: '100%' }} contentFit="cover" contentPosition="center" />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(200).duration(400)} style={{ position: 'absolute', top: insets.top + 46 * k, left: 16 * k, right: 16 * k, alignItems: 'center' }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ fontFamily: titleFont, fontSize: 46 * k, lineHeight: (lang === 'ar' ? 72 : 56) * k, color: '#FFF8EC', textAlign: 'center', textShadowColor: 'rgba(20,14,30,0.75)', textShadowOffset: { width: 0, height: 3 * k }, textShadowRadius: 8 * k }}
        >
          {t(page.label)}
        </Text>
      </Animated.View>
      <Animated.View entering={FadeIn.delay(200).duration(400)} style={{ position: 'absolute', bottom: insets.bottom + 44 * k, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ width: barW, height: 10 * k, borderRadius: 5 * k, backgroundColor: 'rgba(255,248,236,0.35)', borderWidth: 1.5 * k, borderColor: 'rgba(255,248,236,0.85)', overflow: 'hidden', boxShadow: `0px ${2 * k}px ${8 * k}px rgba(20,14,30,0.45)` }}>
          <Animated.View style={[{ height: '100%', borderRadius: 5 * k, backgroundColor: page.bar }, barSt]} />
        </View>
      </Animated.View>
    </View>
  );
}
