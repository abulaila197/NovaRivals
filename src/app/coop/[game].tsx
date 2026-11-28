import { Redirect, useLocalSearchParams } from 'expo-router';
import { gameOf } from '@/features/games/registry';
import { isGameId } from '@/features/games/ids';
import { CoopScreen } from '@/features/modes/CoopScreen';

export default function Screen() {
  const { game } = useLocalSearchParams<{ game: string }>();
  if (!isGameId(game)) return <Redirect href={'/coop' as never} />;
  return <CoopScreen key={game} game={gameOf(game)} />;
}
