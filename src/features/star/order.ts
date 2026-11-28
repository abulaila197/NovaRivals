import type { StarLevel } from './levels';
import { solveSteps, type SolveStep } from './logic';

const cache = new WeakMap<StarLevel, SolveStep[]>();

/**
 * The rule solver's steps on the empty board, in order. Made levels carry them (worked out offline, so big boards cost
 * nothing here); a hand-made board (How to play) is solved once on the spot.
 */
export function solveOrder(lv: StarLevel): SolveStep[] {
  const hit = cache.get(lv);
  if (hit) return hit;
  let steps: SolveStep[];
  if (lv.order) {
    const by = new Map<number, SolveStep>();
    lv.order.step.forEach((s, i) => {
      const rule = lv.order?.rule[i];
      if (!s || !rule) return;
      const st = by.get(s) ?? { rule, cells: [] };
      st.cells.push([i, lv.sol[i]]);
      by.set(s, st);
    });
    steps = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, st]) => st);
  } else steps = solveSteps(lv.n, lv.ends).steps;
  cache.set(lv, steps);
  return steps;
}
