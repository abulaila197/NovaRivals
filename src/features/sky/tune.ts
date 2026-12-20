/**
 * Sky Tower's GAME formula (game 6, Yazan 2026-12-02: our own mix of the auto-bounce jumper and the wall-to-wall tower
 * climber, steered by holding the left or right half of the screen). Every number that decides how the character
 * moves, how the tower is built and how fast the screen rises lives here. The rival numbers are separate (formula.ts).
 *
 * Units: the tower is 390 design units wide wall to wall outside (WORLD_W), heights are in the same units, y grows
 * UP from floor 0. The screen shows the tower scaled to fit (Field.tsx), so every phone and tablet plays the same tower.
 */
export function clamp(v: number, a: number, b: number) {
  'worklet';
  return Math.max(a, Math.min(b, v));
}
export function lerp(a: number, b: number, t: number) {
  'worklet';
  return a + (b - a) * clamp(t, 0, 1);
}

/** the tower: outside width, wall thickness, the space between floors */
export const WORLD_W = 390;
export const WALL = 26;
export const FL = 74;
export const INNER_L = WALL;
export const INNER_R = WORLD_W - WALL;
/** the character's half width for landing and walls */
/**
 * The character's height on the tower, world units (the tower is 390 wide). Smaller than the first build's 70
 * (Yazan 2026-12-02). Everything around the character scales from it: the wall touch (HALF), the feet that must touch a
 * plank (feet.ts), the power pictures. Screenshot builds can try another size with ?hero=N.
 */
const HERO_TRY = process.env.EXPO_PUBLIC_SHOTS === '1' && typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('hero')) || 0 : 0;
export const HERO_H = HERO_TRY || 56;
/** HERO_H / 70: the first build's numbers times this */
export const HERO_K = HERO_H / 70;
export const HALF = 15 * HERO_K;

/** gravity (units/s²) and the bounce: base speed + a share of your run speed (the faster you run, the higher) */
export const G = 2000;
export const JUMP = 990;
export const JUMP_RUN = 0.62;
/** running: acceleration while you hold a side, slowing when you let go, top speed */
export const ACCEL = 1750;
export const DECEL = 2100;
export const MAX_VX = 480;
/** relative drag: finger distance x this = character distance; the fastest a swipe can run you; how tightly you follow */
/** the feet stay on the plank this long on each bounce, so every landing visibly touches the wood */
export const LAND_HOLD = 0.05;
// Dec 20 (Yazan: slide a bit more): 1.3 -> 1.5, top drag speed raised to match (560 -> 645) so fast swipes aren't cut
export const DRAG_GAIN = 1.5;
export const DRAG_MAX = 645;
export const DRAG_FOLLOW = 22;
/** a wall keeps this share of your speed (Icy-style wall bounce) */
export const WALL_KEEP = 0.94;

/** a spring platform / Spring boots bounce, a drone stomp */
export const SPRING_JUMP = 1720;
export const BOOTS_X = 1.42;
export const BOOTS_BOUNCES = 5;
export const STOMP_JUMP = 1350;

/** combos: a bounce that climbs 2+ floors keeps the combo going; it ends on a short bounce or after COMBO_S */
export const COMBO_MIN = 2;
export const COMBO_S = 3;
/** the power meter fills from floors climbed in combos (about one power every 40 floors of good play) */
export const METER_FULL = 30;

/** the rising screen: starts after RISE_AT s, speed grows with difficulty and time (units/s) */
export const RISE_AT = 3;
// x0.95: each bounce holds the feet on the plank for LAND_HOLD, so the climb is about 5 % slower than before
// Yazan 2026-12-13 (slower pace): the time part grows over about 2 minutes instead of 1
export function rise(D: number, t: number) {
  'worklet';
  return (t < RISE_AT ? 0 : 0.95 * (lerp(34, 150, D) + Math.min(40, (t - RISE_AT) * 0.3)));
}
/** where the camera keeps you: share of the view height above the bottom */
export const FOLLOW = 0.5;
/** a fall: hearts, floors back, safe time after the respawn */
export const FALL_BACK = 5;
export const SAFE_S = 1.2;

/**
 * Difficulty D (0 warm-up .. 1 hard, 1.3 in a very long Free play climb). Free play grows with the floor you reached;
 * a match tower of level n starts at dMatch(n) and grows a little with height.
 */
// Yazan 2026-12-13 (the pace was too quick): flat warm-up to floor 30. Yazan 2026-12-14 (the top was too hard): full
// hard at floor 500, then a slow rise to the top 1.1 at floor 800 (was 1.3 at 700)
export const D_TOP = 1.1;
export function dFree(floor: number) {
  'worklet';
  return (floor < 30 ? 0 : floor < 500 ? (floor - 30) / 470 : Math.min(D_TOP, 1 + ((floor - 500) / 300) * (D_TOP - 1)));
}
export function dMatch(n: number) {
  'worklet';
  return 0.1 + 0.11 * (clamp(n, 1, 9) - 1);
}
export const D_MATCH_CLIMB = 0.002; // per floor

/** match goals: floors to reach for tower levels 1..9 */
export const GOALS = [40, 55, 70, 90, 110, 130, 150, 175, 200];
export function goalOf(n: number) {
  'worklet';
  return GOALS[clamp(Math.round(n), 1, 9) - 1];
}

/** platforms: width by D (units) and each kind's share */
export function platW(D: number) {
  'worklet';
  return lerp(96, 58, D);
}
export const KINDS = {
  /** breaks when you land: you fall through (a decoy, never the only way up) */
  break: { p: (D: number) => { 'worklet'; return lerp(0.1, 0.26, D); } },
  /** Free play since Dec 20 (Yazan: fewer breaking bars, same difficulty; see Opens.soft) */
  breakSoft: { p: (D: number) => { 'worklet'; return lerp(0.06, 0.16, D); } },
  /** one bounce, then it is gone */
  once: { p: (D: number) => { 'worklet'; return lerp(0.06, 0.18, D); } },
  /** slides side to side */
  move: { p: (D: number) => { 'worklet'; return lerp(0.08, 0.3, D); } },
  /** a spring on it */
  spring: { p: () => { 'worklet'; return 0.05; } },
} as const;
/**
 * The floor each new thing opens at. Free play (Yazan 2026-12-13, slower pace): springs 5, breaking 20, one-bounce 40,
 * moving 60, empty floors 80, drones 100. Match towers are short (40 to 200 floors) and start at their level's
 * difficulty, so they keep the earlier floors.
 */
export type Opens = {
  /** Free play's softer tower (Dec 20): fewer breaking decoys (beside planks 6-16% instead of 10-26%, on empty floors
   * 35% instead of 60%), and to keep the same difficulty moving planks and empty floors come 5% more often. Matches
   * keep the old tower, so the rival numbers (formula.ts) stay as simulated. */
  soft: boolean;
  spring: number; break: number; once: number; move: number; gap: number; drone: number; ring: number; laser: number; wind: number; meteor: number };
/**
 * New things (Yazan 2026-12-13, Free play only): boost rings 40, laser gates 120, wind 160, falling meteors 220.
 * Match towers keep the old set, so the rival times (profile.ts, the simulations) stay true.
 */
export const OPENS_FREE: Opens = { soft: true, spring: 5, break: 20, once: 40, move: 60, gap: 80, drone: 100, ring: 40, laser: 120, wind: 160, meteor: 220 };
export const OPENS_MATCH: Opens = { soft: false, spring: 5, break: 10, once: 15, move: 20, gap: 25, drone: 30, ring: Infinity, laser: Infinity, wind: Infinity, meteor: Infinity };
/** a boost ring: you fly through it and it throws you up (about 5 floors); one every few floors once open */
export const RING_R = 17;
export const RING_JUMP = 1850;
// Yazan 2026-12-14: 80 % of the rings there were (0.5 .. 0.3 before)
export function ringP(D: number) {
  'worklet';
  return lerp(0.4, 0.24, D);
}
/**
 * Laser gates (Yazan 2026-12-14): a beam 30 % of the tower wide anywhere across it, on a random floor. Each gate
 * keeps its own clock: on LASER_ON seconds, then off for its own LASER_OFF_MIN..MAX seconds, from a random start.
 */
export const LASER_ON = 0.9;
export const LASER_OFF_MIN = 1.8;
export const LASER_OFF_MAX = 3.2;
export const LASER_W = 0.3;
/** the chance a floor gets a gate once open (about one in 17 floors, one in 9 when hard); never two within 4 floors */
export function laserP(D: number) {
  'worklet';
  return lerp(0.06, 0.11, clamp(D, 0, 1));
}
/**
 * wind: a band of floors where the wind pushes you sideways; one band every WIND_EVERY floors. Stronger since Yazan
 * 2026-12-14: a push on the speed (units/s²) plus a steady carry (units/s) that a dragging finger can't simply cancel,
 * so you have to steer against it. 12-14 later: too strong -> about halfway back (780 + 35).
 */
export const WIND_ACC = 780;
export const WIND_CARRY = 35;
export const WIND_EVERY = 30;
export const WIND_FLOORS = 7;
/** falling meteors: a warning mark first, then the rock drops; one every few seconds once open */
export const METEOR_WARN = 0.9;
export const METEOR_VY = -640;
export const METEOR_R = 18;
export function meteorGap(D: number) {
  'worklet';
  return lerp(5, 3, clamp(D - 0.5, 0, 1));
}
/** empty floors (no plank to stand on, jump over it): the chance, never two in a row */
export function gapP(D: number) {
  'worklet';
  return clamp(0.1 + D * 0.22, 0, 0.34);
}
/** a theme (sky, walls, planks) for every THEME_EVERY floors: Morning, Sunset, Night, Space, Aurora, then round again
 * (Yazan 2026-12-13: every 100 floors) */
export const THEME_EVERY = 100;
/** a bounce that will climb this many floors or more spins with a trail (Icy-style) */
export const BIG_JUMP_FLOORS = 4;
/** every 10th floor is a full number floor (a landmark), narrower from D 0.6 */
export function numberFloorW(D: number) {
  'worklet';
  return (D < 0.6 ? INNER_R - INNER_L - 30 : lerp(INNER_R - INNER_L - 30, 150, (D - 0.6) / 0.6));
}
/** drones: one every so many floors once they open (OPENS) */
export function droneGap(D: number) {
  'worklet';
  return Math.round(lerp(22, 11, D));
}
// Yazan 2026-12-14: 85 % of the size they were (22), picture and hit area
export const DRONE_R = 18.7;

/** rival effects and helpers */
export const JETPACK_FLOORS = 15;
export const JETPACK_S = 2.4;
