import type { BaseLevel } from '@/features/games/types';
import { clamp, dFree, targetOf } from './tune';

/**
 * A Meteor Slash board: a seed (the meteors that fly, script.ts) and its level n (1 to 9, how hard: dMatch in tune.ts).
 * Free play has no boards (an endless score run, Yazan 2026-12-02); matches and Co-op race to the board's target
 * score (Yazan 2026-12-02: a target SCORE, not a meteor count). The same seed gives you and the rival the same meteors.
 */
export type SlashLevel = BaseLevel & { seed: number; target: number; free?: boolean };

function hash(a: number, b: number) {
  let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  return (x ^ (x >>> 15)) >>> 0;
}

/** made boards for the record (free play does not use them): 500 boards cycling the 9 levels */
export const LEVEL_COUNT = 500;
export function getLevel(index: number): SlashLevel {
  const n = 1 + (index % 9);
  return { number: index + 1, n, faces: [], seed: hash(index, 7), target: targetOf(n) };
}
/** a board of level n for the rival modes; `salt` makes every round a fresh one */
export function boardOfSize(n: number, salt: number): SlashLevel {
  const m = Math.max(1, Math.min(9, Math.round(n)));
  return { number: m, n: m, faces: [], seed: hash(m * 1000 + 13, salt), target: targetOf(m) };
}

/**
 * A finished Free play run as a board, so the rival system learns your speed from Free play too: the run's own meteors
 * (its seed, Free play difficulty) and the score you reached. Its level n is the match level whose difficulty matches
 * the middle of the run.
 */
export function freeRunLevel(seed: number, score: number, seconds: number): SlashLevel {
  const n = clamp(Math.round(1 + (dFree(seconds / 2) - 0.12) / 0.11), 1, 9);
  return { number: 0, n, faces: [], seed, target: Math.max(1, Math.round(score)), free: true };
}
