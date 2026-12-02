import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { clamp, gauss } from './brain';
import type { RivalFormula } from './formula';
import type { Rival } from './rival';

/**
 * The live chase (Yazan 2026-11-28, rival system doc Formula 3). The rival's finish time is the plan; here it is cut
 * into the board's steps so the rival looks like a person: hard steps take longer, the play style shapes the pace,
 * there are small mistakes, hot streaks and tilts, and it speeds up a little when you pull away (never in the last
 * 15%). Nothing of this is drawn as a progress bar (Yazan 2026-11-27); it drives the rival's effect bar, when it
 * casts, its face (hot / tilt) and when it crosses the line. All numbers come from the game's own formula.
 */
export type Style = 'steady' | 'sprinter' | 'closer' | 'streaky';
/** Hidden play style, fixed per character. */
export const STYLE: Record<CharId, Style> = {
  bibo: 'streaky', linky: 'sprinter', bloop: 'steady', pixel: 'streaky', sprocket: 'steady', kit: 'sprinter',
  bulwark: 'steady', vex: 'closer', nimbus: 'streaky', ember: 'sprinter', cortex: 'steady', zenith: 'closer',
  argo: 'steady', sovereign: 'closer', halo: 'steady',
};

export type Mood = 'hot' | 'tilt' | null;
export type PlanStep = { dur: number; place: boolean; mistake: boolean; mood: Mood };
export type Plan = { steps: PlanStep[]; total: number };

/** Chance of a visible mistake per step in this game (stronger = fewer). */
export const errChance = (f: RivalFormula, r: Rival) => Math.max(0, f.chase.err1 - f.chase.errPerStar * (CHAR_BY_ID[r.char].stars - 1));

/** Builds the rival's steps for one board so they add up to `total` seconds. */
export function makePlan(f: RivalFormula, r: Rival, steps: { w: number; place: boolean }[], total: number, rand = Math.random): Plan {
  const style = STYLE[r.char];
  const err = errChance(f, r);
  const ch = f.chase;
  const N = steps.length;
  const out: PlanStep[] = [];
  let quick = 0;
  let moodLeft = 0;
  let mood: Mood = null;
  let lastMiss = -99;
  let burst = 0;
  for (let i = 0; i < N; i++) {
    const x = N > 1 ? i / (N - 1) : 0;
    let sf = 1;
    if (style === 'sprinter') sf = ch.sprinter[0] + ch.sprinter[1] * x;
    else if (style === 'closer') sf = ch.closer[0] + ch.closer[1] * x;
    else if (style === 'streaky') {
      if (burst <= 0) burst = (rand() < 0.5 ? -1 : 1) * (2 + Math.floor(rand() * 2));
      sf = burst > 0 ? ch.streakyFast : ch.streakySlow;
      burst += burst > 0 ? -1 : 1;
    }
    const jitter = Math.exp(ch.jitter * gauss(rand));
    let dur = steps[i].w * sf * jitter;
    const mistake = rand() < err;
    if (mistake) dur += ch.errFrom + rand() * ch.errExtra; // a wrong piece, then it takes it back
    if (moodLeft > 0) { dur *= mood === 'hot' ? ch.hotSpeed : ch.tiltSpeed; moodLeft -= 1; if (!moodLeft) mood = null; }
    // quick clean steps in a row = hot; 2 mistakes close together = tilt
    quick = !mistake && jitter < 0.95 ? quick + 1 : 0;
    if (quick >= ch.hotAfter && !mood) { mood = 'hot'; moodLeft = ch.hotLen; quick = 0; }
    if (mistake) { if (i - lastMiss <= ch.tiltWithin && mood !== 'tilt') { mood = 'tilt'; moodLeft = ch.tiltLen; } lastMiss = i; }
    out.push({ dur, place: steps[i].place, mistake, mood });
  }
  const sum = out.reduce((a, s) => a + s.dur, 0) || 1;
  for (const s of out) s.dur *= total / sum;
  // games with a step minimum: short steps are raised to it and the others share the rest, total unchanged
  const lo = ch.stepMinS;
  if (lo && lo * N < total) {
    for (let pass = 0; pass < 6; pass++) {
      const short = out.filter((s) => s.dur < lo);
      if (!short.length) break;
      const need = short.reduce((a, s) => a + (lo - s.dur), 0);
      for (const s of short) s.dur = lo;
      const longSum = out.filter((s) => s.dur > lo).reduce((a, s) => a + s.dur - lo, 0) || 1;
      for (const s of out) if (s.dur > lo) s.dur -= (need * (s.dur - lo)) / longSum;
    }
  }
  return { steps: out, total };
}

/** Rubber band: + speed when you are ahead, - when the rival is far ahead; off near its end. */
export function chaseSpeed(f: RivalFormula, youProg: number, rivalProg: number, rivalPlan: number) {
  if (rivalPlan >= f.chase.bandOff) return 1;
  return 1 + clamp(f.chase.band * (youProg - rivalProg), f.chase.bandMin, f.chase.bandMax);
}

/**
 * Where the rival is on its plan after `t` seconds of its own play: steps done, time progress, and pieces done out of
 * all pieces (faces / trails: the same measure as yours, so the chase compares like with like).
 */
export function planAt(plan: Plan, t: number) {
  let acc = 0;
  let faces = 0;
  const all = plan.steps.filter((s) => s.place).length || 1;
  for (let i = 0; i < plan.steps.length; i++) {
    acc += plan.steps[i].dur;
    if (t < acc) return { i, prog: Math.min(1, t / plan.total), faces: faces / all, mood: plan.steps[i].mood };
    if (plan.steps[i].place) faces += 1;
  }
  return { i: plan.steps.length, prog: 1, faces: 1, mood: null as Mood };
}
