import { Redirect, useLocalSearchParams } from 'expo-router';
import { LeagueScreen } from '@/features/modes/LeagueScreen';
import { isTier } from '@/features/modes/tiers';

export default function Screen() {
  const { game, tier } = useLocalSearchParams<{ game: string; tier: string }>();
  if (!isTier(tier)) return <Redirect href={`/league/${game ?? 'moon-camp'}` as never} />;
  return <LeagueScreen key={tier} tier={tier} />;
}
