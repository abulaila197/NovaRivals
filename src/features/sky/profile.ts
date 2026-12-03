import type { BoardProfile, Step } from '@/features/games/types';
import { Engine } from './engine';
import { startD, type SkyLevel } from './levels';

/**
 * Sky Tower's adapter for the rival system (its own formula, Yazan 2026-11-28). A board's steps are its floors up to
 * the goal: the rival climbs them one by one, and so do you (the chase compares floors).
 * minS = the autopilot climbing the tower's own platforms (it never wall-bounces for combos, so a person who does is
 * quicker still: no rival beats a perfect climb). T0 = an average player, AVG_X times slower with a fall now and then.
 */
export const AVG_X = 2.1;
const FALL_S = 2.6;

/** the autopilot's time to reach each floor of the tower */
export function botTimes(lv: SkyLevel): number[] {
  const e = new Engine(lv.seed, lv.free ? { kind: 'match', n: lv.n, goal: lv.goal } : { kind: 'match', n: lv.n, goal: lv.goal }, startD(lv));
  e.headless = true;
  e.autopilot = true;
  e.resize(760);
  const at: number[] = [];
  let t = 0;
  while (at.length < lv.goal && t < 600) {
    e.step(1 / 30);
    t += 1 / 30;
    e.drain();
    while (at.length < Math.min(lv.goal, e.best)) at.push(t);
  }
  while (at.length < lv.goal) at.push((at[at.length - 1] ?? 0) + 1);
  return at;
}

const cache = new Map<string, BoardProfile>();
export function skyProfile(lv: SkyLevel): BoardProfile {
  const id = `${lv.seed}.${lv.n}.${lv.goal}.${lv.free ? 1 : 0}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const best = botTimes(lv);
  const minS = best[best.length - 1];
  // an average player: slower on every floor, and about one fall per 45 floors
  const steps: Step[] = best.map((t, i) => ({ w: Math.max(0.05, (t - (i ? best[i - 1] : 0)) * AVG_X + ((i + 1) % 45 === 0 ? FALL_S : 0)), place: true }));
  const T0 = steps.reduce((a, s) => a + s.w, 0);
  const out: BoardProfile = { T0, size: lv.n, steps, hardest: Math.max(...steps.map((s) => s.w)), minS };
  cache.set(id, out);
  return out;
}
/** pieces in the chase: the floors to the goal */
export const floorsOf = (lv: SkyLevel) => lv.goal;
