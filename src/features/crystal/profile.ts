import type { BoardProfile, Step } from '@/features/games/types';
import { playOut } from './bot';
import { type CrystalLevel, unitsOf } from './levels';
import { Board } from './rules';

/**
 * Crystal Rush's adapter for the rival system (Yazan 2026-12-02: its own formula). A board's steps are its goal units
 * (a crystal of a goal colour, a layer of ice or crate, a pod freed): the rival lands them one by one, and so do you.
 * The times come from playing the board itself, with the same falling pieces you get (bot.ts): an average player (sees
 * the goals and the obvious specials, not always the best swap, ~1.3 s think per swap) plays it 3 times and the middle
 * run is T0; a perfect player (always the best swap it can see, no think time) gives minS, so no rival is ever quicker
 * than a person can be. Every swap is timed with the board's own motion, so play, profile and move limits agree.
 */
const cache = new Map<string, BoardProfile>();

export function crystalProfile(lv: CrystalLevel): BoardProfile {
  const id = `${lv.spec.seed}.${lv.n}.${lv.free ? 1 : 0}.${unitsOf(lv)}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const need = unitsOf(lv);
  const start = new Board(lv.spec);
  const runs = [1, 2, 3].map((s) => playOut(start, 'average', s, 150)).sort((a, b) => a.time - b.time);
  const avg = runs[1];
  const best = playOut(start, 'perfect', 1, 150);
  // the unit times, padded if the run stopped short (never on a made board, kept safe)
  const units = avg.units.slice(0, need);
  while (units.length < need) units.push((units[units.length - 1] ?? avg.time) + 2);
  const steps: Step[] = units.map((t, i) => ({ w: Math.max(0.05, t - (i ? units[i - 1] : 0)), place: true }));
  const T0 = Math.max(units[units.length - 1] ?? avg.time, 1);
  const out: BoardProfile = { T0, size: lv.n, steps, hardest: Math.max(...steps.map((s) => s.w)), minS: Math.min(T0, best.units[Math.min(need, best.units.length) - 1] ?? best.time) };
  cache.set(id, out);
  return out;
}
