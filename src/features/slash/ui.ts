/**
 * What Meteor Slash's rules (engine.ts, app thread) tell the screen (Canvas.tsx, UI thread). Yazan 2026-12-07: the
 * game must be as smooth as the slicing games it is inspired by, so every meteor, half, spark and splat moves on the
 * UI thread's own clock. The rules send each thing ONCE when it is born or changes course (a closed-form flight), and
 * the screen works out where it is on every frame: nothing the app thread does (score, sounds, a re-render) can make a
 * meteor stutter.
 *
 * Two clocks: rt = game time (s), m = motion time (Ice, Slow-mo, the Star Core and a fast rival effect change its
 * speed). `rate` messages carry the whole motion-time schedule from now on, so both sides always agree where things are.
 */

/** motion time from rt: piecewise linear, from the last segment that started at or before rt */
export type RateSeg = { rt: number; m: number; rate: number };

export function motionAt(segs: RateSeg[], rt: number) {
  'worklet';
  let s = segs[0];
  for (let i = 1; i < segs.length; i++) { if (segs[i].rt <= rt) s = segs[i]; else break; }
  return s ? s.m + (rt - s.rt) * s.rate : rt;
}

/** a meteor: where it was at motion time m0 and how it flies from there */
export type UiBody = {
  id: number; spr: string; tint: string | null;
  x0: number; y0: number; vx: number; vy: number; g: number; r0: number; spin: number; m0: number; view: number;
};
/** a cut half: flies in motion time, fades by game time */
export type UiHalf = { spr: string; x0: number; y0: number; vx: number; vy: number; g: number; r0: number; spin: number; m0: number; t0: number; view: number };
export type UiSpark = { x0: number; y0: number; vx: number; vy: number; g: number; m0: number; t0: number; life: number; size: number; c: string };
export type UiSplat = { v: number; tint: string; x: number; y: number; rot: number; scale: number; t0: number };
export type UiBit = { x0: number; y0: number; vx: number; vy: number; r0: number; spin: number; t0: number; life: number; size: number; v: number };

export type SlashMsg =
  | { k: 'reset' }
  | { k: 'rate'; segs: RateSeg[] }
  | { k: 'body'; slot: number; b: UiBody | null }
  | { k: 'half'; h: UiHalf }
  | { k: 'sparks'; items: UiSpark[] }
  | { k: 'splat'; s: UiSplat }
  | { k: 'boom'; x: number; y: number; r: number; t0: number }
  | { k: 'bits'; items: UiBit[] }
  | { k: 'cutfx'; x: number; y: number; rot: number; t0: number }
  | { k: 'laser'; x1: number; y1: number; x2: number; y2: number; t0: number }
  | { k: 'shake'; until: number }
  | { k: 'tint'; slowUntil: number; iceUntil: number; fireUntil: number; core: boolean };
