import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { clamp, gauss } from './brain';
import type { Rival } from './rival';

/**
 * The live chase (Yazan 2026-11-28, rival system doc Formula 3). The rival's finish time is the plan; here it is cut
 * into the board's steps so the rival looks like a person: hard steps take longer, the play style shapes the pace,
 * there are small mistakes, hot streaks and tilts, and it speeds up a little when you pull away (never in the last
 * 15%). Nothing of this is drawn as a progress bar (Yazan 2026-11-27); it drives the rival's effect bar, when it
 * casts, its face (hot / tilt) and when it crosses the line.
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

/** Chance of a visible mistake per step: 6% at 1 star down to 1% at 5 stars. */
export const errChance = (r: Rival) => 0.06 - 0.0125 * (CHAR_BY_ID[r.char].stars - 1);

/** Builds the rival's steps for one board so they add up to `total` seconds. */
export function makePlan(r: Rival, steps: { w: number; place: boolean }[], total: number, rand = Math.random): Plan {
  const style = STYLE[r.char];
  const err = errChance(r);
  const N = steps.length;
  const out: PlanStep[] = [];
  let quick = 0;
  let moodLeft = 0;
  let mood: Mood = null;
  let lastMiss = -99;
  let burst = 0;
  for (let i = 0; i < N; i++) {
    const x = N > 1 ? i / (N - 1) : 0;
    let f = 1;
    if (style === 'sprinter') f = 0.75 + 0.5 * x;
    else if (style === 'closer') f = 1.25 - 0.5 * x;
    else if (style === 'streaky') {
      if (burst <= 0) burst = (rand() < 0.5 ? -1 : 1) * (2 + Math.floor(rand() * 2));
      f = burst > 0 ? 0.7 : 1.45;
      burst += burst > 0 ? -1 : 1;
    }
    const jitter = Math.exp(0.18 * gauss(rand));
    let dur = steps[i].w * f * jitter;
    const mistake = rand() < err;
    if (mistake) dur += 0.5 + rand() * 0.5; // a wrong piece, then it takes it back
    if (moodLeft > 0) { dur *= mood === 'hot' ? 0.92 : 1.12; moodLeft -= 1; if (!moodLeft) mood = null; }
    // 3 quick clean steps in a row = hot; 2 mistakes close together = tilt
    quick = !mistake && jitter < 0.95 ? quick + 1 : 0;
    if (quick >= 3 && !mood) { mood = 'hot'; moodLeft = 3; quick = 0; }
    if (mistake) { if (i - lastMiss <= 4 && mood !== 'tilt') { mood = 'tilt'; moodLeft = 3; } lastMiss = i; }
    out.push({ dur, place: steps[i].place, mistake, mood });
  }
  const sum = out.reduce((a, s) => a + s.dur, 0) || 1;
  for (const s of out) s.dur *= total / sum;
  return { steps: out, total };
}

/** Rubber band: + speed when you are ahead, - when the rival is far ahead; off in the last 15%. */
export function chaseSpeed(youFaces: number, rivalFaces: number, rivalProg: number) {
  if (rivalProg >= 0.85) return 1;
  return 1 + clamp(0.6 * (youFaces - rivalFaces), -0.15, 0.2);
}

/**
 * Where the rival is on its plan after `t` seconds of its own play: steps done, time progress, and faces placed out
 * of all faces (the same measure as yours, so the chase compares like with like).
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
