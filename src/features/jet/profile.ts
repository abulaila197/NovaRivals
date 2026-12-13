import type { BoardProfile, Step } from '@/features/games/types';
import { Engine } from './engine';
import type { JetLevel } from './levels';

/**
 * Jet Hop's adapter for the rival system (its own formula). A board's steps are its gates up to the goal: the rival
 * passes them one by one, and so do you (the chase compares gates).
 * The course moves at its own speed, so a clean flight takes the same time for everyone: minS = the autopilot's clean
 * flight (rings taken on the way make it quicker; a person who takes every ring is quicker still). T0 = an average
 * player: a crash now and then, each one back to the last checkpoint (the gates since it are flown again).
 */
const CRASH_EVERY = 9;

/** the autopilot's time to pass each gate of the course */
export function botTimes(lv: JetLevel): number[] {
  const e = new Engine(lv.seed, { kind: 'match', start: lv.free ? 0 : lv.start, goal: lv.goal });
  e.headless = true;
  e.autopilot = true;
  e.resize(560);
  const at: number[] = [];
  let t = 0;
  while (at.length < lv.goal && t < 900) {
    e.step(1 / 30);
    t += 1 / 30;
    e.drain();
    while (at.length < Math.min(lv.goal, e.best)) at.push(t);
  }
  while (at.length < lv.goal) at.push((at[at.length - 1] ?? 0) + 1.3);
  return at;
}

const cache = new Map<string, BoardProfile>();
export function jetProfile(lv: JetLevel): BoardProfile {
  const id = `${lv.seed}.${lv.start}.${lv.goal}.${lv.free ? 1 : 0}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const best = botTimes(lv);
  const minS = best[best.length - 1];
  // an average player: misses the rings now and then (a bit slower) and crashes about once every CRASH_EVERY gates,
  // which flies on average 2.5 gates again plus the float after it
  const per = minS / lv.goal;
  const steps: Step[] = best.map((t, i) => ({ w: Math.max(0.05, (t - (i ? best[i - 1] : 0)) * 1.06 + ((i + 1) % CRASH_EVERY === 0 ? per * 2.5 + 1.6 : 0)), place: true }));
  const T0 = steps.reduce((a, s) => a + s.w, 0);
  const out: BoardProfile = { T0, size: lv.n, steps, hardest: Math.max(...steps.map((s) => s.w)), minS };
  cache.set(id, out);
  return out;
}
/** pieces in the chase: the gates to the goal */
export const gatesOf = (lv: JetLevel) => lv.goal;
