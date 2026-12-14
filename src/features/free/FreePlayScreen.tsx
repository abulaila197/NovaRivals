import { tapLog } from '@/lib/tapLog';
import { ModeIntro } from '@/features/loading/ModeLoading';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSparks } from '@/features/game/sparks';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { GameCard, GameGrid } from '@/features/modes/GameCard';
import { useGameProgress } from '@/features/games/progress';
import { GAME_LIST } from '@/features/games/registry';
import type { GameDef } from '@/features/games/types';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { cardScale, useFrame } from '@/theme/scale';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Free play: pick a game. No rivals here (Yazan 2026-11-27). Each game shows only its score beside its name; the
 * rank is the game's own and shows inside the game (Yazan 2026-11-28).
 */
export function FreePlayScreen() {
  const { k } = useFrame();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const top = Math.max(34 * k, insets.top + 6 * k) + 72 * k;
  return (
    <ModeIntro mode="free">
      <View style={s.root}>
        <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
        <TopBar k={k} title={t('modeFree')} band />
        <ScrollView decelerationRate="fast" contentContainerStyle={{ paddingTop: top, paddingBottom: 40 * k, alignItems: 'center', gap: 18 * k }}>
          <GameGrid>{GAME_LIST.map((g) => <FreeCard key={g.id} k={k} game={g} label={t(g.freeLabel ?? 'score')} />)}</GameGrid>
        </ScrollView>
      </View>
    </ModeIntro>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function FreeCard({ k, game, label }: { k: number; game: GameDef<any>; label: string }) {
  const { score } = useGameProgress(game.id);
  const { W } = useFrame();
  const { pay } = useSparks();
  return <GameCard game={game} side={<ScorePill k={cardScale(k, W)} label={label} value={score} />} onPress={() => pay(() => { tapLog(`push ${game.route}`); router.push(game.route as never); })} />;
}

function ScorePill({ k, label, value }: { k: number; label: string; value: number }) {
  const { heavyFont, lang, isRTL } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'baseline', gap: 6 * k, backgroundColor: '#F2E2C6', borderRadius: 14 * k, paddingHorizontal: 12 * k, paddingVertical: 3 * k }}>
      <Text style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: (lang === 'ar' ? 22 : 18) * k, color: C.brownSoft }}>{label}</Text>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, lineHeight: 26 * k, color: C.brownDark }}>{value.toLocaleString('en-US')}</Text>
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
