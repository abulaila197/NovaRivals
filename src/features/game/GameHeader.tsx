import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { HeartIcon, RoundButton, SettingsSheet } from './ui';

export const HEARTS = 3;
const COG =
  'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z';

export function useTopY(k: number) {
  const insets = useSafeAreaInsets();
  return Math.max(34 * k, insets.top + 6 * k);
}

/**
 * Game header: back, title, and one button on the right. In a game that button is pause (`onPause`, Yazan 2026-12-02:
 * the pause sheet holds Continue, Restart, Settings, Quit); elsewhere it is settings (sound + vibration). 3 hearts
 * under the title. `right` replaces the button.
 */
export function GameHeader({ k, title, hearts, onBack, right, onSettings, onPause }: { k: number; title: string; hearts?: number; onBack?: () => void; right?: ReactNode; onSettings?: (open: boolean) => void; onPause?: () => void }) {
  const { t, titleFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const [settings, setSettings] = useState(false);
  const open = (v: boolean) => { setSettings(v); onSettings?.(v); };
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
        <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 44 : 40) * k, color: C.brownDark, includeFontPadding: false }}>{title}</Text>
        {hearts === undefined ? null : (
          <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: (lang === 'ar' ? 0 : 4) * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={i < hearts} size={28} />)}
          </View>
        )}
      </View>
      {settings ? <SettingsSheet k={k} onClose={() => open(false)} /> : null}
    </>
  );
}
