import type { BoardProfile, Step } from '@/features/games/types';
import type { FuelLevel } from './levels';
import { isFull, pour } from './model';

/**
 * Fuel Up's adapter for the rival system (rival system doc section 8). The steps are the pours of the board's made
 * solution: a pour onto the same colour is quick, a pour into an empty capsule (planning ahead) weighs more. A pour
 * that fills a capsule with one colour is a piece ("place"): the chase counts full capsules, like Star Links counts
 * finished trails.
 */
/** Seconds one weight-1 pour takes an average player. First guess (2026-12-02): 5 colours about 35 s, 8 colours about
 * 1 min 10 s, 12 colours about 2 min 10 s; to be tuned from real play like the other games. */
export const STEP_S = 2.0;
/** Extra looking-over time per colour above 4. */
export const SIZE_K = 0.05;
const INTO_EMPTY_W = 1.4;

const cache = new Map<string, BoardProfile>();

export function fuelProfile(lv: FuelLevel): BoardProfile {
  const id = lv.tubes.map((t) => t.join('')).join('.');
  const hit = cache.get(id);
  if (hit) return hit;
  let ts = lv.tubes;
  const steps: Step[] = [];
  for (const [a, b] of lv.sol) {
    const w = ts[b].length ? 1 : INTO_EMPTY_W;
    const was = ts.filter(isFull).length;
    ts = pour(ts, a, b);
    steps.push({ w, place: ts.filter(isFull).length > was });
  }
  const sum = steps.reduce((x, s) => x + s.w, 0);
  const T0 = STEP_S * sum * (1 + SIZE_K * (lv.n - 4)) + 4;
  const out = { T0, size: lv.n, steps, hardest: INTO_EMPTY_W };
  cache.set(id, out);
  return out;
}
