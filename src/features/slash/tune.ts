/**
 * Meteor Slash's GAME formula (Yazan 2026-12-02: "a good formula for the game itself, the meteors showing and
 * everything"). Every number that decides what flies, when, how fast and what it is worth lives here, in one place.
 * The rival numbers are separate (formula.ts) and only read the boards this makes.
 *
 * Difficulty D: 0 = warm-up, 1 = hard, up to 1.4 in a very long Free play run.
 *  - Free play: a 90 s run with 3 hearts (Yazan 2026-12-13); D grows from 0 to about 0.95.
 *  - Matches: 60 s rounds with 3 hearts, most points wins; a board of level n (1 to 9) starts at dMatch(n) and climbs.
 *  - The last 15 s of a run or round are the final rush: waves come quicker and every point counts double.
 * Units: positions and speeds are shares of the field (x of its width, y of its height), so every phone and tablet
 * plays the same board; gravity is a share of the field height per s².
 */

export function clamp(v: number, a: number, b: number) {
  'worklet';
  return Math.max(a, Math.min(b, v));
}
export function lerp(a: number, b: number, t: number) {
  'worklet';
  return a + (b - a) * clamp(t, 0, 1);
}

/** Free play difficulty after `t` seconds of play (a 90 s run ends near D 0.95). */
export function dFree(t: number) {
  'worklet';
  return (t < 5 ? 0.04 * (t / 5) : Math.min(1.2, 0.04 + ((t - 5) / 85) * 0.9));
}
/** A match board of level n: where it starts and how much it climbs per second. */
export function dMatch(n: number) {
  'worklet';
  return 0.12 + 0.11 * (clamp(n, 1, 9) - 1);
}
export const D_MATCH_CLIMB = 0.004;

/** Clock (Yazan 2026-12-13: Free play 90 s, rival rounds 60 s); the most points wins a round. */
export const RUN_S = 90;
export const ROUND_S = 60;
/** the final rush: the last RUSH_S seconds, waves RUSH_GAP x as far apart, points x RUSH_X */
export const RUSH_S = 15;
export const RUSH_GAP = 0.75;
export const RUSH_X = 2;
/** Hearts (Yazan 2026-12-13): Free play and match rounds start with 3; a mine takes one, a missed meteor nothing, the
 * heart comet gives one back (up to 3); none left ends the run (or your round, with the points you have). */
export const HEARTS = 3;
/** Co-op has no hearts: there a mine costs points */
export const MINE_PTS = 10;
/** a critical cut: a very fast swipe through a meteor sometimes gives this many points */
export const CRIT = { p: 0.07, pts: 10, speed: 1500 } as const;
/** Frenzy comet: meteors pour in from both sides for a few seconds */
export const FRENZY_S = 3.2;
export const FRENZY_COUNT = 14;

/** Meteor size: radius in design px (scaled by the screen's k). */
export const RADIUS = 37;
/** Gravity grows with D so meteors fly faster on hard boards (arcs keep their height, they just take less time). */
export function gravity(D: number) {
  'worklet';
  return 1.0 * (1 + 0.5 * clamp(D, 0, 1.4));
}

/**
 * Seconds from the START of one wave to the start of the next (Yazan 2026-12-13: a steady flow, the next group is
 * already flying while the last one is still in the air): 1.5 s in the warm-up down to 1.0 s at D 1 (0.9 s at the
 * top). A long wave (rain, a side stream) keeps at least half its own length before the next starts.
 */
export function waveGap(D: number) {
  'worklet';
  return (D <= 1 ? lerp(1.5, 1.0, D) : lerp(1.0, 0.9, (D - 1) / 0.4));
}

/** Wave types and the D each one opens at. Weights shift towards the busy ones as D grows. */
export type WaveKind = 'single' | 'pair' | 'trio' | 'side' | 'cross' | 'rain' | 'volley' | 'corners' | 'minefield';
export const WAVES: { kind: WaveKind; from: number; w: (D: number) => number }[] = [
  { kind: 'single', from: 0, w: (D) => { 'worklet'; return lerp(5, 0.5, D); } },
  { kind: 'pair', from: 0, w: (D) => { 'worklet'; return lerp(4, 1.5, D); } },
  { kind: 'trio', from: 0.04, w: () => { 'worklet'; return 2.5; } },
  { kind: 'side', from: 0.12, w: () => { 'worklet'; return 2.2; } },
  { kind: 'rain', from: 0.25, w: (D) => { 'worklet'; return lerp(1.2, 2.2, D); } },
  { kind: 'volley', from: 0.3, w: () => { 'worklet'; return 1.4; } },
  { kind: 'cross', from: 0.35, w: (D) => { 'worklet'; return lerp(1.2, 2.2, D); } },
  { kind: 'corners', from: 0.45, w: () => { 'worklet'; return 1.4; } },
  { kind: 'minefield', from: 0.55, w: (D) => { 'worklet'; return lerp(0.6, 1.4, D); } },
];

/** Mines: chance a wave brings one (none in the warm-up), and a second one from D 0.6. Up to about 25% of what flies. */
export function mineChance(D: number) {
  'worklet';
  return (D < 0.12 ? 0 : clamp(0.05 + 0.3 * D, 0, 0.42));
}
export function doubleMineChance(D: number) {
  'worklet';
  return (D < 0.8 ? 0 : clamp((D - 0.8) * 0.5, 0, 0.15));
}

/** Specials: chance one rock in a wave becomes it, the D it opens at, and the least seconds between two of them. */
export type Special = 'gold' | 'twin' | 'iron' | 'ice' | 'fire' | 'swarm' | 'heart' | 'frenzy';
export const SPECIALS: Record<Special, { p: number; from: number; cool: number; hearts?: boolean }> = {
  // Yazan 2026-12-06: specials come earlier, so a 45 s round or a 60 s run sees most of them
  gold: { p: 0.1, from: 0, cool: 3 },
  twin: { p: 0.1, from: 0.06, cool: 4 },
  iron: { p: 0.08, from: 0.12, cool: 7 },
  ice: { p: 0.07, from: 0.1, cool: 18 },
  fire: { p: 0.07, from: 0.1, cool: 20 },
  frenzy: { p: 0.06, from: 0.2, cool: 24 },
  swarm: { p: 0.05, from: 0.25, cool: 26 },
  // +1 heart (up to 3), about once or twice a run or round
  heart: { p: 0.06, from: 0.15, cool: 30, hearts: true },
};
/** Star Core bonus about every 45 s (Yazan 2026-12-02, all modes); the first one comes after 30 s in Free play (a
 * second one at 75 s) and after 25 s in a match round (so every run and every round gets one). */
export const CORE_EVERY = 45;
export const CORE_FIRST = 30;
export const CORE_FIRST_MATCH = 25;

/** Points (Yazan 2026-12-02 design). */
export const PTS = { rock: 1, mini: 1, twin: 1, gold: 3, iron: 5, power: 1, heart: 1, coreHit: 1, coreBurst: 5, frenzy: 1 } as const;
/** iron needs this many hits (each time the blade goes into it counts, back and forth in one swipe too); the Star Core takes hits for this long (real seconds) */
export const IRON_HITS = 3;
export const CORE_MS = 2600;
/** Power comets and helpers (seconds): Ice / Slow-mo slow every meteor, Fire doubles points, Swarm sends minis. */
export const ICE_S = 4;
export const ICE_SLOW = 0.45;
export const FIRE_S = 6;
export const SLOW_S = 6;
export const SLOW_FACTOR = 0.5;
export const CORE_SLOW = 0.3;
export const SWARM_S = 3.5;
export const SWARM_COUNT = 9;

/** Combo (Yazan 2026-12-02): 3+ meteors in one swipe (cuts closer than this apart) = + that many points. */
export const COMBO_GAP_S = 0.32;
export function comboBonus(n: number) {
  'worklet';
  return (n >= 3 ? n : 0);
}
/** Blitz: a chain of cuts each within this of the last; at the end, +3 for every 6 cuts in it. */
export const BLITZ_GAP_S = 0.65;
export function blitzBonus(n: number) {
  'worklet';
  return (n >= 6 ? 3 * Math.floor(n / 6) : 0);
}

/** A swipe cuts only when the finger moves at least this fast (design px / s), so resting a finger does nothing. */
export const MIN_SWIPE_SPEED = 260;

/** Co-op boards: the team's target score of a board of level n (matches are timed rounds, most points wins). */
export function targetOf(n: number) {
  'worklet';
  return 30 + 8 * clamp(n, 1, 9);
}

/**
 * The average player (for the rival system's base time T0): the share of meteors they cut, how often they get a
 * combo on a wave built for one, how many Star Core hits, iron finished. Checked with tools/meteor-slash/sim.ts.
 */
export const AVG = {
  hit: (D: number) => clamp(0.9 - 0.2 * D, 0.62, 0.9),
  combo: (D: number) => clamp(0.45 - 0.15 * D, 0.2, 0.45),
  coreHits: 6,
  iron: 0.6,
  swarm: 0.45,
  frenzy: 0.55,
  /** share of their cuts fast enough for a critical cut */
  crit: 0.4,
  /** seconds from a meteor's launch to the usual cut */
  cutAfter: 0.75,
};
