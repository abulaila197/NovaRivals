import type { BaseLevel, GameDef } from '@/features/games/types';

/** The boards of one match: one per round, at the tier's sizes, from the game being played. */
export function matchBoards<L extends BaseLevel>(game: GameDef<L>, sizes: readonly number[], salt: number): L[] {
  return sizes.map((n, i) => game.boardOfSize(n, salt * 10 + i + Math.random() * 1000));
}
