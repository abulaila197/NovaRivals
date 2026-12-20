import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GAMES } from '@/features/games/registry';
import { ChallengeGame } from '@/features/social/ChallengeGame';
import { challengeQuery, parseChallenge } from '@/features/social/links';

/** novarivals://c?g=...: a friend's challenge. Boards play here; endless runs (Meteor Slash, Sky Tower, Jet Hop) open
 * their own Free play on the friend's run. A broken link goes Home.
 * Dec 20 (challenges lagged more): a link opened while the app already showed pages (another challenge, a game) used
 * to stack the new game on top of them, so older games stayed alive underneath. Now everything above Home is closed
 * first and the challenge opens fresh on Home (`f=1` marks the fresh open). */
export default function Screen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const ch = parseChallenge(params);
  const fresh = params.f === '1' || !router.canDismiss();
  useEffect(() => {
    if (fresh || !ch) return;
    const q = 's' in ch ? `${GAMES[ch.g].route}?${challengeQuery(ch)}` : `/c?${challengeQuery(ch)}&f=1`;
    router.dismissAll();
    router.push(q as never);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ch) return <Redirect href="/" />;
  if (!fresh) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }} />;
  if ('s' in ch) return <Redirect href={`${GAMES[ch.g].route}?${challengeQuery(ch)}` as never} />;
  return <ChallengeGame ch={ch} />;
}
