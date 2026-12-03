import { Redirect, useLocalSearchParams } from 'expo-router';
import { gameOf } from '@/features/games/registry';
import { isGameId } from '@/features/games/ids';
import { TiersScreen } from '@/features/modes/TiersScreen';

export default function Screen() {
  const { game } = useLocalSearchParams<{ game: string }>();
  if (!isGameId(game)) return <Redirect href={'/tournament' as never} />;
  return <TiersScreen key={game} mode="tournament" game={gameOf(game)} />;
}
