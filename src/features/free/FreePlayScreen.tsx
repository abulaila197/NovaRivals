import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import type { CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { SECTOR_COLORS } from '@/features/moon/levels';
import { useMoonProgress } from '@/features/moon/progress';
import { RankPill } from '@/features/moon/RankPill';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/** A tiny Moon Camp board drawn as the game's card art. */
const ART: { reg: number[][]; faces: [number, number, CharId][]; x: [number, number][] } = {
  reg: [
    [0, 0, 1, 1, 1],
    [0, 2, 2, 1, 3],
    [0, 2, 4, 3, 3],
    [4, 4, 4, 3, 3],
    [4, 4, 4, 4, 3],
  ],
  faces: [[0, 1, 'bibo'], [2, 3, 'kit'], [4, 0, 'ember']],
  x: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [3, 0], [3, 1], [4, 1], [1, 1], [0, 3]],
};

/** Free play: pick a game. No rivals here (Yazan 2026-11-27). Moon Camp is the first game. */
export function FreePlayScreen() {
  const { k, W } = useFrame();
  const { t, titleFont, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const { rank } = useMoonProgress();
  const top = Math.max(34 * k, insets.top + 6 * k) + 64 * k;
  const cardW = Math.min(W - 36 * k, 520);
  const artW = cardW - 28 * k;
  const tile = (Math.min(artW, 190 * k) - 4 * 5 * k) / 5;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <TopBar k={k} title={t('modeFree')} />
      <ScrollView contentContainerStyle={{ paddingTop: top, paddingBottom: 40 * k, alignItems: 'center', gap: 18 * k }}>
        <RankPill k={k} rank={rank} size={1.1} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('moonCamp')} onPress={() => router.push('/moon-camp')} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <View style={{ width: cardW, borderRadius: 26 * k, backgroundColor: C.cream, padding: 14 * k, gap: 10 * k, boxShadow: `0px ${4 * k}px 0px #D9C3A0, 0px ${10 * k}px ${20 * k}px rgba(90,52,32,0.14)` }}>
            <View style={{ height: 210 * k, borderRadius: 18 * k, backgroundColor: '#2E3B6B', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {/* moon + stars behind the little board */}
              <View style={{ position: 'absolute', top: 18 * k, right: 26 * k, width: 46 * k, height: 46 * k, borderRadius: 23 * k, backgroundColor: '#F6E7B8', boxShadow: `0px 0px ${24 * k}px rgba(246,231,184,0.7)` }} />
              {[[30, 26], [70, 60], [250, 150], [40, 170], [300, 40], [200, 22]].map(([x, y], i) => (
                <View key={i} style={{ position: 'absolute', left: x * k, top: y * k, width: 4 * k, height: 4 * k, borderRadius: 2 * k, backgroundColor: '#FFF6D8', opacity: 0.8 }} />
              ))}
              <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, gap: 4 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
                {ART.reg.map((row, r) => (
                  <View key={r} style={{ flexDirection: 'row', gap: 4 * k }}>
                    {row.map((g, c) => {
                      const f = ART.faces.find(([fr, fc]) => fr === r && fc === c);
                      const x = ART.x.some(([xr, xc]) => xr === r && xc === c);
                      return (
                        <View key={c} style={{ width: tile, height: tile, borderRadius: tile * 0.18, backgroundColor: SECTOR_COLORS[g], alignItems: 'center', justifyContent: 'center', boxShadow: `inset 0px ${-2 * k}px 0px rgba(0,0,0,0.13)` }}>
                          {f ? <Image source={FACES[f[2]]} style={{ width: tile * 1.04, height: tile * 1.04 }} contentFit="contain" /> : null}
                          {x ? <Text style={{ color: '#fff', fontFamily: 'Baloo2_800ExtraBold', fontSize: tile * 0.5, lineHeight: tile * 0.62 }}>✕</Text> : null}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
            <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 26 * k, lineHeight: (lang === 'ar' ? 40 : 32) * k, color: C.brownDark, textAlign: 'center', includeFontPadding: false }}>{t('moonCamp')}</Text>
          </View>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
