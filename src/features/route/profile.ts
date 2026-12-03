import type { BoardProfile, Step } from '@/features/games/types';
import type { RouteLevel } from './levels';

/**
 * Crew Route's adapter for the rival system (its own numbers, Yazan 2026-11-28: formulas are per game). The steps are
 * the legs of the answer, from one character to the next: a leg is a piece ("place") when your line reaches that
 * character, for you and the rival alike. A leg takes hand time (its cells, drawn) and think time: a longer leg and a
 * bigger board take longer to read, walls and one-way cells a little more.
 */
/** one cell drawn: the quickest a finger moves */
export const CELL_S = 0.09;
const LOOK_S = 2;
const LOOK_PER_CELL_S = 0.02;
const LEG_S = 1.1;
const PER_CELL_S = 0.34;
const PER_SIDE_S = 0.012;
const SPECIAL_S = 0.5;

const cache = new WeakMap<RouteLevel, BoardProfile>();

/** cells per leg (the first leg starts after the first character) */
export function legsOf(lv: RouteLevel) {
  const s = lv.route.stops;
  return s.slice(1).map((p, j) => p - s[j]);
}
export const piecesOf = (lv: RouteLevel) => lv.route.stops.length - 1;

export function routeProfile(lv: RouteLevel): BoardProfile {
  const hit = cache.get(lv);
  if (hit) return hit;
  const { n, stops, walls, oneway } = lv.route;
  const steps: Step[] = [];
  let T0 = LOOK_S + LOOK_PER_CELL_S * n * n;
  let minS = 0;
  legsOf(lv).forEach((len, j) => {
    // walls and one-way cells along this leg's part of the board make it slower to read
    const a = stops[j], b = stops[j + 1];
    const ow = oneway.filter((p) => p >= a && p < b).length;
    const near = Math.min(3, Math.round((walls.length * len) / (n * n)));
    const s = LEG_S + len * (PER_CELL_S + PER_SIDE_S * n) + (ow + near) * SPECIAL_S;
    T0 += s;
    minS += len * CELL_S;
    steps.push({ w: s, place: true });
  });
  const out: BoardProfile = { T0, size: n, steps, hardest: LEG_S + 14 * (PER_CELL_S + PER_SIDE_S * 10) + 3 * SPECIAL_S, minS };
  cache.set(lv, out);
  return out;
}
