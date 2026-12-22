import { bootMark } from './bootLog';

/**
 * Every game's code, run ahead under the Sovereign loading page (Dec 22, Yazan's step 2: it used to run before NOVA
 * could draw). One game at a time with a pause between, so the bar keeps moving; opening a game later finds its code
 * ready, as before. Written as functions: a plain import would run them all at once.
 */
const CODE: (() => unknown)[] = [
  () => require('@/features/moon/game'),
  () => require('@/features/star/game'),
  () => require('@/features/fuel/game'),
  () => require('@/features/crystal/game'),
  () => require('@/features/pipe/game'),
  () => require('@/features/route/game'),
  () => require('@/features/slash/FreeRun'),
  () => require('@/features/sky/FreeRun'),
  () => require('@/features/jet/FreeRun'),
  // the pages that open games
  () => require('@/features/games/FreePlayGame'),
  () => require('@/features/modes/ModeGamesScreen'),
  () => require('@/features/modes/CoopScreen'),
  () => require('@/features/social/ChallengeGame'),
];

let ready: Promise<void> | null = null;
/** resolves once all of it ran (at once on a restart in a new language: it ran already) */
export function warmGames(): Promise<void> {
  return (ready ??= (async () => {
    for (const run of CODE) {
      // a file that fails here shows its error where it is opened, in the game's own crash guard
      try { run(); } catch { /* see above */ }
      await new Promise<void>((r) => setTimeout(r, 0));
    }
    bootMark('game code ready');
  })());
}
