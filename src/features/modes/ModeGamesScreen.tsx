import { ModeIntro } from '@/features/loading/ModeLoading';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { useSparks } from '@/features/game/sparks';
import { GAME_LIST } from '@/features/games/registry';
import type { GameDef } from '@/features/games/types';
import { useI18n } from '@/i18n';
import { cardScale, useFrame } from '@/theme/scale';
import { GameCard, GameGrid } from './GameCard';
import { useModes } from './store';
import { Medal } from './TierBits';
import { TIERS, type ListMode } from './tiers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * League / Tournament / Co-op: pick a game, laid out like Free play (Yazan 2026-11-28). League and Tournament cards
 * show the highest tier open in that game (each game has its own tiers).
 */
export function ModeGamesScreen({ mode }: { mode: ListMode }) {
  const { k } = useFrame();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const top = Math.max(34 * k, insets.top + 6 * k) + 72 * k;
  return (
    <ModeIntro mode={mode === 'coop' ? 'race' : mode}>
      <View style={s.root}>
        <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
        <TopBar k={k} title={t(mode)} band />
        <ScrollView decelerationRate="fast" contentContainerStyle={{ paddingTop: top, paddingBottom: 40 * k, alignItems: 'center', gap: 18 * k }}>
          <GameGrid>{GAME_LIST.map((g) => <ModeGame key={g.id} k={k} mode={mode} game={g} />)}</GameGrid>
        </ScrollView>
      </View>
    </ModeIntro>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ModeGame({ k, mode, game }: { k: number; mode: ListMode; game: GameDef<any> }) {
  const [modes] = useModes(game.id);
  const { W } = useFrame();
  const { pay } = useSparks();
  const at = mode === 'coop' ? null : TIERS[Math.min(TIERS.length, modes.open[mode]) - 1];
  // a Co-op run starts right away, so it is paid here; League and Tournament pay per match (Yazan 2026-12-03)
  const open = () => router.push(`/${mode}/${game.id}`);
  return <GameCard game={game} side={at ? <Medal k={cardScale(k, W)} tier={at} size={40} /> : undefined} onPress={() => (mode === 'coop' ? pay(open) : open())} />;
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
