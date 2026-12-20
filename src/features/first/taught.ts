import { router } from 'expo-router';
import { useCallback } from 'react';
import { usePlayer } from '@/features/characters/store';

/**
 * The end of a game's first How to play, finished or skipped (Yazan 2026-12-20). The first one in ANY game counts as
 * the first game: right after it the "New character" page shows Bibo and asks for a name, then goes back to the same
 * game. Before, Bibo came only from solving Moon Camp level 1, so a player who started anywhere else never got him.
 * All four places that show a game's first How to play (board games, Sky Tower, Meteor Slash, Jet Hop) end here.
 */
export function useTaughtDone(setTaught: () => void) {
  const { player, ready } = usePlayer();
  return useCallback(() => {
    setTaught();
    if (ready && !player.firstGame) router.push('/first');
  }, [setTaught, ready, player.firstGame]);
}
