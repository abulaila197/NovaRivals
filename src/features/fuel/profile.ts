import type { BoardProfile, Step } from '@/features/games/types';
import type { FuelLevel } from './levels';
import { pour, pourAmount, runCount, type Tubes } from './model';

/**
 * Fuel Up's adapter for the rival system (Yazan 2026-12-02: Fuel Up's own formula). The steps are the pours of the
 * board's made solution. Each pour takes hand time (the tap and the pour itself, nobody is quicker) plus think time
 * that grows with how many pours are open at that moment; a pour into an empty capsule is planning ahead and takes
 * longer. A pour that joins a colour onto the same colour is a piece ("place"): progress is colours joined, for you
 * and the rival alike, so the chase sees who is ahead all through the board, not only when capsules fill at the end.
 */
/** the tap and the pour animation: the quickest one pour can be */
export const HAND_S = 1.25;
/** think time per pour that is open right now (counted up to MAX_CHOICES) */
const CHOICE_S = 0.35;
const MAX_CHOICES = 8;
/** a pour into an empty capsule: planning ahead */
const INTO_EMPTY_S = 1.0;
/** a hard board (2026-12-06): every pour also needs a look ahead, or the player walks into a trap and has to undo */
const TRAP_S = 1.2;
/** first look at the board */
const LOOK_S = 3;
const LOOK_PER_COLOUR_S = 0.4;

/** useful pours open on this board (one colour into an empty capsule changes nothing, one empty target is enough) */
function choices(ts: Tubes) {
  let c = 0;
  for (let a = 0; a < ts.length; a++) {
    if (!ts[a].length) continue;
    const top = ts[a][ts[a].length - 1];
    const uniform = ts[a].every((x) => x === top);
    let empty = false;
    for (let b = 0; b < ts.length; b++) {
      if (!pourAmount(ts, a, b)) continue;
      if (!ts[b].length) { if (uniform || empty) continue; empty = true; }
      c++;
    }
  }
  return c;
}

/** colour joins a board needs (its pieces): every colour ends as one run */
export const joinsOf = (lv: FuelLevel) => runCount(lv.tubes) - lv.n;

const cache = new Map<string, BoardProfile>();

export function fuelProfile(lv: FuelLevel): BoardProfile {
  const id = lv.tubes.map((t) => t.join('')).join('.');
  const hit = cache.get(id);
  if (hit) return hit;
  let ts = lv.tubes;
  const steps: Step[] = [];
  let T0 = LOOK_S + LOOK_PER_COLOUR_S * lv.n;
  for (const [a, b] of lv.sol) {
    const s = HAND_S + CHOICE_S * Math.min(choices(ts), MAX_CHOICES) + (ts[b].length ? 0 : INTO_EMPTY_S) + (lv.hard ? TRAP_S : 0);
    T0 += s;
    const was = runCount(ts);
    ts = pour(ts, a, b);
    steps.push({ w: s, place: runCount(ts) < was });
  }
  const out: BoardProfile = { T0, size: lv.n, steps, hardest: HAND_S + CHOICE_S * MAX_CHOICES + INTO_EMPTY_S + TRAP_S, minS: HAND_S * lv.sol.length };
  cache.set(id, out);
  return out;
}
