import type { BaseLevel } from '@/features/games/types';
import { hash } from '@/features/sky/tower';
import { clamp } from './tune';

/**
 * A Jet Hop board: a seed (the course, course.ts) and its level n (1 to 9: how far into the difficulty curve the course
 * starts, and the goal gate). Free play has no boards (an endless flight for your best distance, Yazan 2026-12-13);
 * matches and Co-op race to the goal gate. The same seed gives you and the rival the same course.
 */
export type JetLevel = BaseLevel & { seed: number; start: number; goal: number; free?: boolean };

/** level n: where its course starts on the difficulty curve (so later levels meet moving gates, bars, drones, wind) */
export const startOf = (n: number) => (n - 1) * 15;
/** level n: the goal gate (gates from the course's start) */
export const goalOf = (n: number) => 15 + n * 5;

export const LEVEL_COUNT = 500;
export function getLevel(index: number): JetLevel {
  const n = 1 + (index % 9);
  return { number: index + 1, n, faces: [], seed: hash(index, 13), start: startOf(n), goal: goalOf(n) };
}
/** a course of level n for the rival modes; `salt` makes every round a fresh one */
export function boardOfSize(n: number, salt: number): JetLevel {
  const m = clamp(Math.round(n), 1, 9);
  return { number: m, n: m, faces: [], seed: hash(m * 1000 + 37, salt), start: startOf(m), goal: goalOf(m) };
}

/**
 * A finished Free play flight as a board, so the rival system learns your speed from Free play too: the flight's own
 * course (from gate 0) and the gate you reached (its goal). Level n = the match level whose goal is closest.
 */
export function freeRunLevel(seed: number, gates: number): JetLevel {
  let n = 1;
  for (let i = 1; i <= 9; i++) if (Math.abs(goalOf(i) - gates) < Math.abs(goalOf(n) - gates)) n = i;
  return { number: 0, n, faces: [], seed, start: 0, goal: Math.max(10, Math.round(gates)), free: true };
}
