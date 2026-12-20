import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { SparksPill } from './SparksPill';
import { usePageExit } from '@/features/menu/layers';

/**
 * Back button, centred title, Sparks pill. Mirrors in Arabic. With `band`, the bar sits on its own solid cream band
 * and the page's list scrolls under it, so cards never run into the title (Yazan 2026-12-02).
 */
export function TopBar({ k, title, band }: { k: number; title: string; band?: boolean }) {
  const { isRTL, t, titleFont, lang } = useI18n();
  const insets = useSafeAreaInsets();
  // a kept menu page (features/menu/layers) leaves by fading out instead of leaving the route
  const exit = usePageExit();
  const top = Math.max(34 * k, insets.top + 6 * k);
  return (
    <>
      {band ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + 56 * k, zIndex: 19, backgroundColor: C.cream, borderBottomLeftRadius: 26 * k, borderBottomRightRadius: 26 * k, borderBottomWidth: 1.5 * k, borderColor: 'rgba(74,42,24,0.10)', boxShadow: `0px ${4 * k}px 0px rgba(58,30,16,0.098)` }}
        />
      ) : null}
      <View style={{ position: 'absolute', top, left: 18 * k, right: 18 * k, height: 44 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', zIndex: 20 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        onPress={() => { play('page'); if (exit) exit(); else if (router.canGoBack()) router.back(); else router.replace('/'); }}
        style={({ pressed }) => ({
          width: 44 * k, height: 44 * k, borderRadius: 14 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center',
          boxShadow: `0px ${2 * k}px 0px ${C.shadow}`, transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <Svg width={22 * k} height={22 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownMid} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}>
          <Path d="M15 5l-7 7 7 7" />
        </Svg>
      </Pressable>
      {/* the title takes the room between the back button and the Sparks pill, so a wider pill (refill clock) never
          runs over it (Yazan 2026-12-06); a long title shrinks to fit */}
      <View pointerEvents="none" style={{ flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 8 * k }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 24 * k, lineHeight: (lang === 'ar' ? 40 : 32) * k, color: C.brownDark, letterSpacing: 0.3 * k, includeFontPadding: false }}>{title}</Text>
      </View>
      <SparksPill k={k * 0.88} />
      </View>
    </>
  );
}
