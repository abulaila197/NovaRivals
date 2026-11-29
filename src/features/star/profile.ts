import type { BoardProfile, Step } from '@/features/games/types';
import type { StarLevel } from './levels';
import { RULE_W } from './logic';
import { solveOrder } from './order';

/**
 * Star Links' adapter for the rival system (rival system doc section 8; Yazan 2026-11-28: the formula must fit this
 * game). The steps are the rule solver's steps on the empty board, the way a person solves it: each step weighs its
 * rule (easy forced moves are light, "only this colour can reach" and "only way through" are heavy) PLUS the drawing:
 * here every tile is dragged, unlike Moon Camp's taps. A step that completes a trail is a piece ("place"): the chase
 * counts finished trails, like Moon Camp counts faces.
 */
/** Drawing one tile, in weight units. */
export const DRAW_W = 0.25;
/** Seconds one weight-1 step takes an average player. Tuned (boards 7x7 to 15x15, 2026-11-28) so a 7x7 is about 30 s,
 * a 10x10 about 1 min 5 s and a 15x15 about 3 min (to be tuned again from real play). */
export const STEP_S = 0.75;
/** Extra looking-over time per size step above 5x5. */
export const SIZE_K = 0.015;

const cache = new Map<string, BoardProfile>();

export function starProfile(lv: StarLevel): BoardProfile {
  const id = `${lv.n}|${lv.sol.join(',')}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const raw = solveOrder(lv);
  const left = lv.paths.map((p) => p.length - 2); // tiles to find per trail (faces are given)
  const steps: Step[] = [];
  let hardest = 0;
  for (const st of raw) {
    const w = RULE_W[st.rule] + DRAW_W * st.cells.length;
    hardest = Math.max(hardest, RULE_W[st.rule]);
    const done: number[] = [];
    for (const [, k] of st.cells) { left[k] -= 1; if (left[k] === 0) done.push(k); }
    steps.push({ w, place: done.length > 0 });
    for (let i = 1; i < done.length; i++) steps.push({ w: 0.05, place: true });
  }
  // trails with no tiles between their faces (never in made levels, stay safe): one light step each
  left.forEach((x, k) => { if (x === 0 && lv.paths[k].length === 2) steps.push({ w: 0.3, place: true }); });
  const sum = steps.reduce((a, s) => a + s.w, 0);
  // bigger boards also take longer to look over
  const T0 = STEP_S * sum * (1 + SIZE_K * (lv.n - 5)) + 4;
  const out = { T0, size: lv.n, steps, hardest };
  cache.set(id, out);
  return out;
}
