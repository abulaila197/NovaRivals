import { router, useNavigation } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { HeartIcon, RoundButton, SettingsSheet } from './ui';

export const HEARTS = 3;
/** A full-screen game's score pill sits on the hearts' line, left of them (Yazan 2026-12-02): its width, the gap,
 * and how far the hearts move over to make room. */
export const HUD_PILL_W = 118;
export const HUD_GAP = 12;
/** the hearts' width on that line (3 small hearts) */
export const HUD_HEARTS_W = 3 * 22 + 2 * 6;
/** the middle of the hearts' line, below the title */
export const hudMidY = (topY: number, k: number) => topY + 53 * k;
const COG =
  'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z';

/**
 * Android back (button or edge swipe) in a game does what the header's Back does: pause + "Quit?" (Yazan 2026-12-21:
 * the system back used to close any game at once, no question). Only while this page is in front; the newest header
 * wins (a How to play opened over the game handles back first).
 */
function useAndroidBack(onBack?: () => void) {
  const nav = useNavigation();
  const ref = useRef(onBack);
  ref.current = onBack;
  const has = !!onBack;
  useEffect(() => {
    if (!has) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!nav.isFocused() || !ref.current) return false;
      ref.current();
      return true;
    });
    return () => sub.remove();
  }, [has, nav]);
}

export function useTopY(k: number) {
  const insets = useSafeAreaInsets();
  return Math.max(34 * k, insets.top + 6 * k);
}

/**
 * Game header: back, title, and one button on the right. In a game that button is pause (`onPause`, Yazan 2026-12-02:
 * the pause sheet holds Continue, Restart, Settings, Quit); elsewhere it is settings (sound + vibration). 3 hearts
 * under the title (`pill`: moved over for a full-screen game's score pill). `right` replaces the button.
 */
export function GameHeader({ k, title, hearts, pill, onBack, right, onSettings, onPause }: { k: number; title: string; hearts?: number; pill?: boolean; onBack?: () => void; right?: ReactNode; onSettings?: (open: boolean) => void; onPause?: () => void }) {
  const { t, titleFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const [settings, setSettings] = useState(false);
  const open = (v: boolean) => { setSettings(v); onSettings?.(v); };
  useAndroidBack(onBack);
  return (
    <>
      <View style={{ position: 'absolute', top: topY, left: 18 * k, right: 18 * k, height: 44 * k, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
        <RoundButton k={k} label={t('back')} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}>
          <Svg width={22 * k} height={22 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownMid} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}>
            <Path d="M15 5l-7 7 7 7" />
          </Svg>
        </RoundButton>
        {right ?? (onPause ? (
          <RoundButton k={k} label={t('paused')} onPress={onPause}>
            <Svg width={22 * k} height={22 * k} viewBox="0 0 24 24">
              <Rect x={6} y={4.5} width={4} height={15} rx={1.6} fill={C.brownMid} />
              <Rect x={14} y={4.5} width={4} height={15} rx={1.6} fill={C.brownMid} />
            </Svg>
          </RoundButton>
        ) : (
          <RoundButton k={k} label={t('settings')} onPress={() => open(true)}>
            <Svg width={24 * k} height={24 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownMid} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx={12} cy={12} r={3} />
              <Path d={COG} />
            </Svg>
          </RoundButton>
        ))}
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', top: topY - 2 * k, left: 70 * k, right: 70 * k, alignItems: 'center', zIndex: 10 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 44 : 40) * k, color: C.brownDark, includeFontPadding: false }}>{title}</Text>
        {hearts === undefined ? null : (
          <View style={{ flexDirection: 'row', gap: (pill ? 6 : 8) * k, marginTop: (lang === 'ar' ? 0 : 4) * k, transform: [{ translateX: pill ? ((isRTL ? -1 : 1) * (HUD_PILL_W + HUD_GAP) * k) / 2 : 0 }] }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={i < hearts} size={pill ? 22 : 28} />)}
          </View>
        )}
      </View>
      {settings ? <SettingsSheet k={k} onClose={() => open(false)} /> : null}
    </>
  );
}
