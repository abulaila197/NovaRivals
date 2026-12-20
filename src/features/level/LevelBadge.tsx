import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { useAlbums, type Drop } from '@/features/albums/store';
import { BigButton, BoxSheet, Sheet, SheetTitle } from '@/features/game/ui';
import { ALL_HELPERS, useWallet, type BoxPrize, type HelperId } from '@/features/game/wallet';
import { GAMES } from '@/features/games/registry';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useLevel } from './store';
import { BIG_SPARKS, chestKind, LEVEL_SPARKS } from './xp';

/**
 * Home: the player level (Yazan 2026-12-13). A round badge with the level number and a thin ring that fills with the
 * XP to the next level; a small gold dot when a chest is waiting. Tap: the level sheet (drawn by the page, over all).
 */
export function LevelBadge({ k, onPress }: { k: number; onPress: () => void }) {
  const { level, into, need, chests } = useLevel();
  const { t } = useI18n();
  const size = 44 * k;
  const r = 19;
  const len = 2 * Math.PI * r;
  const v = Math.min(1, into / Math.max(1, need));
  return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('playerLevel')} ${level}`} onPress={() => { play('tap'); onPress(); }}
        style={({ pressed }) => ({ width: size, height: size, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
        <View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: C.cream, boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }} />
        <Svg width={size} height={size} viewBox="0 0 44 44" style={{ position: 'absolute' }}>
          <Circle cx={22} cy={22} r={r} stroke="#E2CDB0" strokeWidth={3} fill="none" />
          <Circle cx={22} cy={22} r={r} stroke="#76B761" strokeWidth={3} fill="none" strokeLinecap="round" strokeDasharray={`${len * v} ${len}`} transform="rotate(-90 22 22)" />
        </Svg>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text numberOfLines={1} style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: (level >= 100 ? 14 : 17) * k, lineHeight: 20 * k, color: C.brown, includeFontPadding: false }}>{level}</Text>
        </View>
        {chests.length ? <View style={{ position: 'absolute', top: -2 * k, right: -2 * k, width: 13 * k, height: 13 * k, borderRadius: 7 * k, backgroundColor: '#ECBE47', borderWidth: 2 * k, borderColor: '#FFFFFF' }} /> : null}
      </Pressable>
  );
}

/** XP bar, the next level's reward, and the chests to open. */
export function LevelSheet({ k, onClose }: { k: number; onClose: () => void }) {
  const { level, into, need, chests, openChest, topGames } = useLevel();
  const { claimBox } = useWallet();
  const { grant } = useAlbums();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const [box, setBox] = useState<{ prize: BoxPrize; drops: Drop[] } | null>(null);
  // level chests hold the helpers of the 3 games you play most (all helpers before any game was played)
  const set = [...new Set(topGames(3).flatMap((g) => GAMES[g].helpers as HelperId[]))];
  if (box) {
    return <BoxSheet k={k} prize={box.prize} drops={box.drops} more={set.length ? set : ALL_HELPERS} onCollect={() => { claimBox(box.prize); setBox(null); }} />;
  }
  const next = level + 1;
  const kind = chestKind(next);
  const reward = kind === 'big' ? t('lvRewardBig').replace('{s}', String(LEVEL_SPARKS + BIG_SPARKS)) : kind === 'chest' ? t('lvRewardChest').replace('{s}', String(LEVEL_SPARKS)) : t('lvReward').replace('{s}', String(LEVEL_SPARKS));
  const w = 250 * k;
  const v = Math.min(1, into / Math.max(1, need));
  return (
    <Sheet k={k} onClose={onClose}>
      <SheetTitle k={k}>{`${t('playerLevel')} ${level}`}</SheetTitle>
      <View style={{ alignItems: 'center', gap: 6 * k }}>
        <View style={{ width: w, height: 14 * k, borderRadius: 7 * k, backgroundColor: '#E2CDB0', overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
          <View style={{ width: `${Math.round(v * 100)}%`, height: '100%', backgroundColor: '#76B761', borderRadius: 7 * k }} />
        </View>
        <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: C.brownSoft }}>{t('lvXp').replace('{a}', String(into)).replace('{b}', String(need)).replace('{n}', String(next))}</Text>
      </View>
      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 8 * k, backgroundColor: '#FFF8EC', borderRadius: 16 * k, paddingVertical: 10 * k, paddingHorizontal: 14 * k }}>
        <Svg width={14 * k} height={16 * k} viewBox="0 0 16 18"><Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} stroke={C.brownMid} strokeWidth={1.2} strokeLinejoin="round" /></Svg>
        <Text numberOfLines={2} style={{ flexShrink: 1, fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownDark, textAlign: 'center' }}>{reward}</Text>
      </View>
      <Text numberOfLines={2} style={{ fontSize: 13 * k, lineHeight: (lang === 'ar' ? 22 : 18) * k, color: C.brownSoft, textAlign: 'center' }}>{t('lvHow')}</Text>
      {chests.length ? (
        <BigButton k={k} tone="yellow" label={`${t(chests[0] === 'big' ? 'lvOpenBig' : 'lvOpenChest')}${chests.length > 1 ? ` (${chests.length})` : ''}`}
          onPress={() => { const prize = openChest(set); if (prize) setBox({ prize, drops: grant(prize.pieces) }); }} />
      ) : null}
      <BigButton k={k} tone="cream" label={t('close')} onPress={onClose} />
    </Sheet>
  );
}
