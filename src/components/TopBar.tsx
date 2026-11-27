import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { SparksPill } from './SparksPill';

/** Back button, centred title, Sparks pill. Mirrors in Arabic. */
export function TopBar({ k, title }: { k: number; title: string }) {
  const { isRTL, t, titleFont } = useI18n();
  const insets = useSafeAreaInsets();
  const top = Math.max(34 * k, insets.top + 6 * k);
  return (
    <View style={{ position: 'absolute', top, left: 18 * k, right: 18 * k, height: 44 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 20 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={({ pressed }) => ({
          width: 44 * k, height: 44 * k, borderRadius: 14 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center',
          boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}`, transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <Svg width={22 * k} height={22 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownMid} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}>
          <Path d="M15 5l-7 7 7 7" />
        </Svg>
      </Pressable>
      <View pointerEvents="none" style={{ position: 'absolute', left: 60 * k, right: 60 * k, alignItems: 'center' }}>
        <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 24 * k, lineHeight: 32 * k, color: C.brownDark, letterSpacing: 0.3 * k, includeFontPadding: false }}>{title}</Text>
      </View>
      <SparksPill value={85} max={100} k={k * 0.88} />
    </View>
  );
}
