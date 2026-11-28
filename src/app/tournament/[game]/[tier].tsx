import { Redirect, useLocalSearchParams } from 'expo-router';
import { gameOf } from '@/features/games/registry';
import { isGameId } from '@/features/games/ids';
import { TournamentScreen } from '@/features/modes/TournamentScreen';
import { isTier } from '@/features/modes/tiers';

export default function Screen() {
  const { game, tier } = useLocalSearchParams<{ game: string; tier: string }>();
  if (!isGameId(game)) return <Redirect href={'/tournament' as never} />;
  if (!isTier(tier)) return <Redirect href={`/tournament/${game}` as never} />;
  return <TournamentScreen key={`${game}-${tier}`} game={gameOf(game)} tier={tier} />;
}
