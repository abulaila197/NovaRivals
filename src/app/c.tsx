import { Redirect, useLocalSearchParams } from 'expo-router';
import { GAMES } from '@/features/games/registry';
import { ChallengeGame } from '@/features/social/ChallengeGame';
import { challengeQuery, parseChallenge } from '@/features/social/links';

/** novarivals://c?g=...: a friend's challenge. Boards play here; endless runs (Meteor Slash, Sky Tower) open their own
 * Free play on the friend's run. A broken link goes Home. */
export default function Screen() {
  const ch = parseChallenge(useLocalSearchParams());
  if (!ch) return <Redirect href="/" />;
  if ('s' in ch) return <Redirect href={`${GAMES[ch.g].route}?${challengeQuery(ch)}` as never} />;
  return <ChallengeGame ch={ch} />;
}
