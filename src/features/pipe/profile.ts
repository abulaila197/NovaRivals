import type { BoardProfile, Step } from '@/features/games/types';
import type { PipeLevel } from './levels';
import { bits, nb, tapsToSolve } from './model';

/**
 * Power Grid's adapter for the rival system (its own numbers, Yazan 2026-11-28: formulas are per game). The steps are
 * the tiles that start wrong, in the order power reaches them from the core (that is how a person works the board).
 * Each takes hand time (its taps, nobody taps quicker) and think time: a tile with more pipe ends (a T or a corner)
 * and a bigger board take longer to read; a tile on a bridge, beside a rock or on a wrapping board a little more.
 * A tile turned right is a piece ("place"): progress is tiles right, for you and the rival alike.
 */
/** one tap and its turn: the quickest a tap can be */
export const TAP_S = 0.32;
const THINK_S = 0.8;
const PER_SIDE_S = 0.06;
const PER_END_S = 0.22;
const SPECIAL_S = 0.35;
const LOOK_S = 2.5;
const LOOK_PER_TILE_S = 0.04;

const cache = new Map<string, BoardProfile>();

/** wrong tiles in the order power reaches them (a walk from the core over the solved board) */
export function wrongOrder(lv: PipeLevel) {
  const g = lv.grid;
  const seen = new Uint8Array(g.n * g.n);
  const order: number[] = [];
  const q = [g.src];
  seen[g.src] = 1;
  while (q.length) {
    const c = q.shift()!;
    if (g.kind[c] === 'pipe' && tapsToSolve(g, lv.start[c], c) > 0) order.push(c);
    for (let d = 0; d < 4; d++) {
      if (!(g.sol[c] & (1 << d))) continue;
      const j = nb(g, c, d);
      if (j < 0 || seen[j]) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  return order;
}

export const piecesOf = (lv: PipeLevel) => wrongOrder(lv).length;

export function pipeProfile(lv: PipeLevel): BoardProfile {
  const id = `${lv.grid.sol.join(',')}|${lv.start.join('')}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const g = lv.grid;
  const steps: Step[] = [];
  let T0 = LOOK_S + LOOK_PER_TILE_S * g.n * g.n;
  let minS = 0;
  for (const i of wrongOrder(lv)) {
    const taps = tapsToSolve(g, lv.start[i], i);
    const near = [0, 1, 2, 3].some((d) => { const j = nb(g, i, d); return j >= 0 && g.kind[j] !== 'pipe'; });
    const s = taps * TAP_S + THINK_S + PER_SIDE_S * g.n + PER_END_S * bits(g.sol[i]) + (near || g.wrap ? SPECIAL_S : 0);
    T0 += s;
    minS += taps * TAP_S;
    steps.push({ w: s, place: true });
  }
  const out: BoardProfile = { T0, size: g.n, steps, hardest: 3 * TAP_S + THINK_S + PER_SIDE_S * 10 + PER_END_S * 3 + SPECIAL_S, minS };
  cache.set(id, out);
  return out;
}
