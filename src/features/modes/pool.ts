import type { BaseLevel, GameDef } from '@/features/games/types';

/** Share of hard boards per tier, Bronze to Crown (Yazan 2026-12-06: mostly normal in Bronze, most hard at the top). */
export const HARD_BY_TIER = [0.15, 0.3, 0.45, 0.6, 0.7, 0.8] as const;
/** Share of hard boards per Co-op game, first to last. */
export const HARD_BY_COOP_GAME = [0.1, 0.25, 0.4, 0.55, 0.7] as const;

/** The boards of one match: one per round, at the tier's sizes, from the game being played. */
export function matchBoards<L extends BaseLevel>(game: GameDef<L>, sizes: readonly number[], salt: number, tierIdx: number): L[] {
  const hard = HARD_BY_TIER[Math.max(0, Math.min(HARD_BY_TIER.length - 1, tierIdx))];
  return sizes.map((n, i) => game.boardOfSize(n, salt * 10 + i + Math.random() * 1000, hard));
}
