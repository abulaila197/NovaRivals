/**
 * Levels after the last board (Yazan 2026-12-13): every game has 500 boards. Past them the boards come round again,
 * turned and recoloured, but no longer from board 1: the loop skips the teaching boards (the first LOOP_FROM) and every
 * board the game marks easy, so a level-501 player never gets a level-1 board.
 */
export const LOOP_FROM = 50;

const pools = new Map<string, number[]>();

/**
 * Where level `index` (0-based) comes from: the board `i` in the game's list and the `round` (0 = first time through,
 * 1, 2, ... = later loops; the game turns/recolours by it). `easy(i)` marks boards the loop leaves out.
 */
export function loopOf(game: string, index: number, count: number, easy: (i: number) => boolean = () => false): { i: number; round: number } {
  if (index < count) return { i: index, round: 0 };
  let pool = pools.get(game);
  if (!pool) {
    pool = [];
    for (let i = LOOP_FROM; i < count; i++) if (!easy(i)) pool.push(i);
    if (!pool.length) for (let i = LOOP_FROM; i < count; i++) pool.push(i);
    pools.set(game, pool);
  }
  const k = index - count;
  return { i: pool[k % pool.length], round: 1 + Math.floor(k / pool.length) };
}
