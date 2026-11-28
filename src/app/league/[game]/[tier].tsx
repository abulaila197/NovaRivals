import { Redirect, useLocalSearchParams } from 'expo-router';
import { gameOf } from '@/features/games/registry';
import { isGameId } from '@/features/games/ids';
import { LeagueScreen } from '@/features/modes/LeagueScreen';
import { isTier } from '@/features/modes/tiers';

export default function Screen() {
  const { game, tier } = useLocalSearchParams<{ game: string; tier: string }>();
  if (!isGameId(game)) return <Redirect href={'/league' as never} />;
  if (!isTier(tier)) return <Redirect href={`/league/${game}` as never} />;
  return <LeagueScreen key={`${game}-${tier}`} game={gameOf(game)} tier={tier} />;
}
