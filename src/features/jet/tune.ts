/**
 * Jet Hop's GAME formula (game 9, Yazan 2026-12-13: a tap-to-fly jetpack game with our characters). Every number that
 * decides how the character flies, how the course is built and how it gets harder lives here. The rival numbers are
 * separate (formula.ts).
 *
 * Units: the play band (between the header and the helper row) is BAND_H world units tall, y grows DOWN from the top
 * of the band, x grows to the right along the course. The screen shows the band scaled to fit its height (Field.tsx),
 * zoomed out so you see far ahead (Yazan 2026-12-13: "wider view", 0.75 of the first preview's size).
 */
export function clamp(v: number, a: number, b: number) {
  'worklet';
  return Math.max(a, Math.min(b, v));
}
export function lerp(a: number, b: number, t: number) {
  'worklet';
  return a + (b - a) * clamp(t, 0, 1);
}
export function ease(t: number) {
  'worklet';
  const k = clamp(t, 0, 1);
  return 1 - (1 - k) * (1 - k) * (1 - k);
}

/** the play band's height (world units): the wider view shows 832 units where the first preview showed 624 */
export const BAND_H = 832;
/** the character's x on the screen (world units from the left edge) */
export const HERO_X = 112;
/** the character's height (Yazan 2026-12-13: 64 in the first preview's units) and its round hit area */
export const HERO_H = 64;
export const HIT_R = HERO_H * 0.34;

/** flying: gravity, one tap's push up, the fastest fall (units/s, units/s²) */
export const G = 1500;
export const TAP = -470;
export const MAX_FALL = 620;
export const MAX_RISE = -620;

/** the course: a gate every SPACING units, pipes GATE_W wide */
export const SPACING = 260;
export const GATE_W = 70;
/** gap centres stay this far from the band's edges */
export const EDGE = 170;

/**
 * Difficulty D at gate g (0 warm-up .. 1 hard, up to 1.3 on a very long run). Free play: flat to gate 10, hard at 220,
 * the top at 420. A match course starts further in (levels.ts startGate), so higher levels open things sooner.
 */
export function dAt(g: number) {
  'worklet';
  return g < 10 ? 0 : g < 220 ? (g - 10) / 210 : Math.min(1.3, 1 + ((g - 220) / 200) * 0.3);
}
/** the gap (units) and the flying speed (units/s) at difficulty D */
export function gapAt(D: number) {
  'worklet';
  return lerp(205, 160, D) - (D > 1 ? (D - 1) * 25 : 0);
}
export function speedAt(D: number) {
  'worklet';
  return lerp(160, 198, D) + (D > 1 ? (D - 1) * 40 : 0);
}
/** how far the next gap may move up or down from the last one */
export function stepAt(D: number) {
  'worklet';
  return lerp(120, 230, D);
}

/** the gate each kind of obstacle opens at (Yazan 2026-12-13): moving gates 20, spinning bars 40, drones 60, wind 100 */
export const OPENS = { move: 20, bars: 40, drones: 60, wind: 100 } as const;
/** the chance of each obstacle at a gate once open */
export function moveP(D: number) {
  'worklet';
  return lerp(0.28, 0.5, D);
}
export function barP(D: number) {
  'worklet';
  return lerp(0.22, 0.4, D);
}
export function droneP(D: number) {
  'worklet';
  return lerp(0.2, 0.36, D);
}
export function windP(D: number) {
  'worklet';
  return lerp(0.18, 0.3, D);
}
/** a moving gate: how far it slides up and down, and how fast (rad/s) */
export const MOVE_AMP = 45;
export const MOVE_W = 1.7;
/** a spinning bar: half length, thickness, turn speed (rad/s), and how far its middle sits from the line between gaps */
export const BAR_HALF = 58;
export const BAR_T = 9;
export const BAR_W = 1.7;
export const BAR_OFF = 138;
/** a drone (Sky Tower's picture): radius, bob size and speed, how far from the line */
export const DRONE_R = 26;
export const DRONE_BOB = 36;
export const DRONE_OFF = 128;
/** wind: a fan zone between two gates pushes up or down at WIND_K of gravity (Yazan 2026-12-13: it was too strong),
 * fading out at the zone's edges */
export const WIND_K = 0.4;
export const WIND_HALF = 48;

/** a crash in a match: back to the last checkpoint (every CHECK gates), a safe float while you get going again */
export const CHECK = 5;
export const SAFE_S = 1.6;
export const FLOAT_S = 0.7;
/** boost fuel cells: one every RING_EVERY gates, high or low in a gap or out between two gates; taking one = a gold
 * trail boost (Yazan 2026-12-14: stronger, 1.35x for 1.8 s). RING_R = the pickup's reach. */
export const RING_EVERY = 4;
export const RING_R = 20;
export const CELL_OFF = 0.25;
export const BOOST_X = 1.35;
export const BOOST_S = 1.8;

/** a new theme (sky + gate set) every THEME_EVERY gates: Morning, Sunset, Night, Space, Aurora, then round again */
export const THEME_EVERY = 25;

/** helpers: Magnet (pulls you to the next gap's middle and grabs rings), Slow-mo (world at SLOW_X) */
export const MAGNET_S = 6;
export const MAGNET_PULL = 9;
export const SLOW_S = 5;
export const SLOW_X = 0.6;
