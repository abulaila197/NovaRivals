import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { TopBar } from '@/components/TopBar';
import type { GameDef } from '@/features/games/types';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame, listWidth } from '@/theme/scale';
import { useModes } from './store';
import { Medal } from './TierBits';
import { TIERS, tierTitle, type ModeId, type Tier } from './tiers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * A game's League or Tournament page (Yazan 2026-11-28): Bronze to Crown, in order. A tier is locked until the one
 * before it is won. Won tiers show a tick; a tier in progress shows how far you are.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function TiersScreen({ mode, game }: { mode: ModeId; game: GameDef<any> }) {
  const { k, W } = useFrame();
  const { t, lang, isRTL, heavyFont } = useI18n();
  const insets = useSafeAreaInsets();
  const [modes, ok] = useModes(game.id);
  const top = Math.max(34 * k, insets.top + 6 * k) + 72 * k;
  const rowW = listWidth(k, W);
  const open = modes.open[mode];
  const progress = (tier: Tier) => {
    if (mode === 'league') {
      const L = modes.leagues[tier];
      return L && !L.done ? `${L.day}/7` : null;
    }
    const T = modes.tours[tier];
    return T && !T.out && T.stages[T.stage].length > 1 ? [t('quarterFinal'), t('semiFinal'), t('final')][T.stage] : null;
  };
  if (!ok) return <View style={s.root} />;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <TopBar k={k} title={t(mode)} band />
      <ScrollView contentContainerStyle={{ paddingTop: top, paddingBottom: 40 * k, alignItems: 'center', gap: 12 * k }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 18 * k, lineHeight: (lang === 'ar' ? 30 : 24) * k, color: C.brownSoft, marginBottom: 2 * k }}>{t(game.label)}</Text>
        {TIERS.map((tier, i) => {
          const locked = i >= open;
          const won = i < open - 1;
          const prog = progress(tier);
          return (
            <Animated.View key={tier} entering={appear()}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tierTitle(mode, tier, lang)}
                accessibilityState={{ disabled: locked }}
                onPress={() => {
                  if (locked) { play('wrong'); buzz('light'); return; }
                  play('tap');
                  router.push(`/${mode}/${game.id}/${tier}`);
                }}
                style={({ pressed }) => ({ width: rowW, height: 76 * k, borderRadius: 20 * k, backgroundColor: locked ? '#EADBC3' : C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 14 * k, gap: 14 * k, boxShadow: locked ? 'none' : `0px ${4 * k}px 0px #D9C3A0, 0px ${8 * k}px ${16 * k}px rgba(90,52,32,0.12)`, transform: [{ scale: pressed && !locked ? 0.98 : 1 }] })}
              >
                <Medal k={k} tier={tier} size={52} dim={locked} />
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontFamily: heavyFont, fontSize: 20 * k, lineHeight: (lang === 'ar' ? 32 : 26) * k, color: locked ? C.brownSoft : C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{tierTitle(mode, tier, lang)}</Text>
                {locked ? <Lock k={k} /> : won ? <Tick k={k} /> : prog ? (
                  <View style={{ backgroundColor: '#F2E2C6', borderRadius: 12 * k, paddingHorizontal: 10 * k, paddingVertical: 2 * k }}>
                    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: C.brownMid }}>{prog}</Text>
                  </View>
                ) : null}
              </Pressable>
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Lock({ k }: { k: number }) {
  return (
    <Svg width={24 * k} height={24 * k} viewBox="0 0 24 24">
      <Path d="M7 10V7a5 5 0 0 1 10 0v3" stroke={C.brownSoft} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Rect x={4.5} y={10} width={15} height={11} rx={3} fill={C.brownSoft} />
    </Svg>
  );
}

function Tick({ k }: { k: number }) {
  return (
    <View style={{ width: 30 * k, height: 30 * k, borderRadius: 15 * k, backgroundColor: '#76B761', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={18 * k} height={18 * k} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
