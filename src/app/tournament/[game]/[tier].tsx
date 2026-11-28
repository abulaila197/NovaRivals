import { Redirect, useLocalSearchParams } from 'expo-router';
import { TournamentScreen } from '@/features/modes/TournamentScreen';
import { isTier } from '@/features/modes/tiers';

export default function Screen() {
  const { game, tier } = useLocalSearchParams<{ game: string; tier: string }>();
  if (!isTier(tier)) return <Redirect href={`/tournament/${game ?? 'moon-camp'}` as never} />;
  return <TournamentScreen key={tier} tier={tier} />;
}
