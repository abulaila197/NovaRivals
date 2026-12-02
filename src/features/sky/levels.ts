import type { BaseLevel } from '@/features/games/types';
import { hash } from './tower';
import { clamp, dMatch, goalOf } from './tune';

/**
 * A Sky Tower board: a seed (the tower, tower.ts) and its level n (1 to 9: how hard it starts and its goal floor).
 * Free play has no boards (an endless climb for your best floor, Yazan 2026-12-02); matches and Co-op race to the
 * goal floor. The same seed gives you and the rival the same tower.
 */
export type SkyLevel = BaseLevel & { seed: number; goal: number; free?: boolean };

/** made boards for the record (Free play does not use them): 500 towers cycling the 9 levels */
export const LEVEL_COUNT = 500;
export function getLevel(index: number): SkyLevel {
  const n = 1 + (index % 9);
  return { number: index + 1, n, faces: [], seed: hash(index, 11), goal: goalOf(n) };
}
/** a tower of level n for the rival modes; `salt` makes every round a fresh one */
export function boardOfSize(n: number, salt: number): SkyLevel {
  const m = clamp(Math.round(n), 1, 9);
  return { number: m, n: m, faces: [], seed: hash(m * 1000 + 29, salt), goal: goalOf(m) };
}
/** the difficulty a level's tower starts at */
export const startD = (lv: SkyLevel) => (lv.free ? 0 : dMatch(lv.n));

/**
 * A finished Free play climb as a board, so the rival system learns your speed from Free play too: the climb's own
 * tower and the floor you reached (its goal). Level n = the match level whose goal is closest to that floor.
 */
export function freeRunLevel(seed: number, floor: number): SkyLevel {
  let n = 1;
  for (let i = 1; i <= 9; i++) if (Math.abs(goalOf(i) - floor) < Math.abs(goalOf(n) - floor)) n = i;
  return { number: 0, n, faces: [], seed, goal: Math.max(10, Math.round(floor)), free: true };
}
