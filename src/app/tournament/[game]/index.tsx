import { useLocalSearchParams } from 'expo-router';
import { TiersScreen } from '@/features/modes/TiersScreen';

export default function Screen() {
  const { game } = useLocalSearchParams<{ game: string }>();
  return <TiersScreen mode="tournament" game={game ?? 'moon-camp'} />;
}
