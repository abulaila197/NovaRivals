import type { BoardProfile, Step } from '@/features/games/types';
import type { SlashLevel } from './levels';
import { Script, type Throw } from './script';
import { AVG, comboBonus, CORE_MS, CRIT, FIRE_S, FRENZY_COUNT, FRENZY_S, PTS, RUSH_X, SWARM_COUNT, SWARM_S } from './tune';

/**
 * Meteor Slash's adapter for the rival system (Yazan 2026-12-02: its own formula). A board's steps are its target
 * points: the rival scores them one by one, and so do you (the chase compares points). The times come from playing
 * the board's own meteors (the same seed you get) with an average player (AVG in tune.ts): it cuts most meteors about
 * 0.75 s after they launch, gets a combo on some waves built for one, finishes most iron, hits the Star Core a few
 * times and never touches a mine. T0 = when that player reaches the target. minS = a perfect player on the same
 * meteors (every cut, every combo, as early as a meteor can be cut): no rival is ever quicker than a person can be.
 */
type Gain = { t: number; pts: number };

function play(lv: SlashLevel, perfect: boolean, until?: number): Gain[] {
  const sc = new Script(lv.seed, lv.free ? { kind: 'free' } : { kind: 'match', n: lv.n, secs: lv.secs });
  // enough meteors for the slowest run: grows until the target is reached (or only up to `until` seconds)
  const gains: Gain[] = [];
  let horizon = until ?? 60;
  let got = 0;
  let done = 0;
  let fireUntil = -1;
  let fireP = 0;
  for (let pass = 0; until !== undefined ? pass < 1 : got < lv.target * 1.05 && horizon < 1200; pass++) {
    const list = sc.upTo(horizon);
    for (; done < list.length && list[done].t <= horizon; done++) {
      const m: Throw = list[done];
      const D = sc.D(m.t);
      const hit = perfect ? 1 : AVG.hit(D);
      const at = m.t + (perfect ? 0.4 : AVG.cutAfter);
      const x2 = at < fireUntil ? 1 + fireP : 1;
      let pts = 0;
      switch (m.kind) {
        case 'rock': case 'mini': pts = hit * (PTS.rock + (perfect ? 1 : AVG.crit) * CRIT.p * CRIT.pts); break;
        case 'gold': pts = hit * PTS.gold; break;
        case 'twin': pts = hit * (PTS.twin + 2 * PTS.mini * (perfect ? 1 : AVG.hit(D))); break;
        case 'iron': pts = (perfect ? 1 : AVG.iron) * PTS.iron; break;
        case 'ice': pts = hit; break;
        case 'fire': pts = hit; fireUntil = at + FIRE_S; fireP = hit; break;
        case 'frenzy': pts = hit; for (let i = 0; i < FRENZY_COUNT; i++) gains.push({ t: at + 0.7 + (i * FRENZY_S) / FRENZY_COUNT, pts: hit * (perfect ? 1 : AVG.frenzy) }); break;
        case 'swarm': pts = hit; for (let i = 0; i < SWARM_COUNT; i++) gains.push({ t: at + 0.6 + (i * SWARM_S) / SWARM_COUNT, pts: hit * (perfect ? 1 : AVG.swarm) }); break;
        case 'core': { const hits = perfect ? 16 : AVG.coreHits; for (let i = 0; i < hits; i++) gains.push({ t: at + (i * CORE_MS) / 1000 / hits, pts: x2 }); pts = PTS.coreBurst; gains.push({ t: at + CORE_MS / 1000, pts: pts * x2 }); pts = 0; break; }
        default: pts = 0;
      }
      if (pts) gains.push({ t: at, pts: pts * x2 });
      got += pts * x2;
    }
    // combos: waves built for one swipe (trio, volley)
    horizon += 60;
  }
  // combo bonus per trio / volley wave
  const waves = new Map<number, { t: number; n: number; D: number }>();
  for (const m of sc.list) if ((m.waveKind === 'trio' || m.waveKind === 'volley') && m.kind !== 'mine') {
    const w = waves.get(m.wave) ?? { t: m.t, n: 0, D: sc.D(m.t) };
    w.n += 1;
    waves.set(m.wave, w);
  }
  for (const w of waves.values()) gains.push({ t: w.t + (perfect ? 0.5 : AVG.cutAfter + 0.3), pts: (perfect ? 1 : AVG.combo(w.D)) * comboBonus(w.n) });
  // the final rush doubles every point
  for (const g of gains) if (g.t >= sc.rushFrom) g.pts *= RUSH_X;
  return gains.sort((a, b) => a.t - b.t).filter((g) => until === undefined || g.t <= until);
}

/** when each point of the target is reached */
function pointTimes(gains: Gain[], target: number) {
  const out: number[] = [];
  let sum = 0;
  for (const g of gains) {
    const before = sum;
    sum += g.pts;
    while (out.length < target && sum >= out.length + 1) {
      // inside one gain, points come evenly
      const need = out.length + 1 - before;
      out.push(g.t + (g.pts > 0 ? 0.01 * (need / g.pts) : 0));
    }
    if (out.length >= target) break;
  }
  while (out.length < target) out.push((out[out.length - 1] ?? 0) + 2);
  return out;
}

/** An average player's points on a timed board (its seed and level) after `secs` seconds: a match round's target. */
export function avgPointsAt(seed: number, n: number, secs: number) {
  const gains = play({ number: n, n, faces: [], seed, target: 1, secs }, false, secs);
  return Math.max(10, Math.round(gains.reduce((a, g) => a + g.pts, 0)));
}

const cache = new Map<string, BoardProfile>();
export function slashProfile(lv: SlashLevel): BoardProfile {
  const id = `${lv.seed}.${lv.n}.${lv.target}.${lv.free ? 1 : 0}.${lv.secs ?? 0}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const avg = pointTimes(play(lv, false), lv.target);
  const best = pointTimes(play(lv, true), lv.target);
  const steps: Step[] = avg.map((t, i) => ({ w: Math.max(0.05, t - (i ? avg[i - 1] : 0)), place: true }));
  const out: BoardProfile = { T0: avg[avg.length - 1], size: lv.n, steps, hardest: Math.max(...steps.map((s) => s.w)), minS: best[best.length - 1] };
  cache.set(id, out);
  return out;
}
/** pieces in the chase: the target points */
export const pointsOf = (lv: SlashLevel) => lv.target;
