/**
 * Meteor Slash's GAME formula (Yazan 2026-12-02: "a good formula for the game itself, the meteors showing and
 * everything"). Every number that decides what flies, when, how fast and what it is worth lives here, in one place.
 * The rival numbers are separate (formula.ts) and only read the boards this makes.
 *
 * Difficulty D: 0 = warm-up, 1 = hard, up to 1.4 in a very long Free play run.
 *  - Free play: D grows with the run's time (dFree): 0 for the first 15 s, about 0.5 at 1 min, 1 at 2.5 min.
 *  - Matches: a board of level n (1 to 9) starts at dMatch(n) and climbs a little during the round.
 * Units: positions and speeds are shares of the field (x of its width, y of its height), so every phone and tablet
 * plays the same board; gravity is a share of the field height per s².
 */

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp(t, 0, 1);

/** Free play difficulty after `t` seconds of play. */
export const dFree = (t: number) => (t < 15 ? 0.02 * (t / 15) : Math.min(1.4, 0.02 + (t - 15) / 135));
/** A match board of level n: where it starts and how much it climbs per second. */
export const dMatch = (n: number) => 0.12 + 0.11 * (clamp(n, 1, 9) - 1);
export const D_MATCH_CLIMB = 0.004;

/** Meteor size: radius in design px (scaled by the screen's k). */
export const RADIUS = 37;
/** Gravity grows with D so meteors fly faster on hard boards (arcs keep their height, they just take less time). */
export const gravity = (D: number) => 1.0 * (1 + 0.5 * clamp(D, 0, 1.4));

/** Seconds between waves: 2.0 s in the warm-up down to 0.95 s at D 1 (0.8 s at the top). */
export const waveGap = (D: number) => (D <= 1 ? lerp(2.0, 0.95, D) : lerp(0.95, 0.8, (D - 1) / 0.4));

/** Wave types and the D each one opens at. Weights shift towards the busy ones as D grows. */
export type WaveKind = 'single' | 'pair' | 'trio' | 'side' | 'cross' | 'rain' | 'volley' | 'corners' | 'minefield';
export const WAVES: { kind: WaveKind; from: number; w: (D: number) => number }[] = [
  { kind: 'single', from: 0, w: (D) => lerp(5, 0.5, D) },
  { kind: 'pair', from: 0, w: (D) => lerp(4, 1.5, D) },
  { kind: 'trio', from: 0.04, w: () => 2.5 },
  { kind: 'side', from: 0.12, w: () => 2.2 },
  { kind: 'rain', from: 0.25, w: (D) => lerp(1.2, 2.2, D) },
  { kind: 'volley', from: 0.3, w: () => 1.4 },
  { kind: 'cross', from: 0.35, w: (D) => lerp(1.2, 2.2, D) },
  { kind: 'corners', from: 0.45, w: () => 1.4 },
  { kind: 'minefield', from: 0.55, w: (D) => lerp(0.6, 1.4, D) },
];

/** Mines: chance a wave brings one (none in the warm-up), and a second one from D 0.6. Up to about 25% of what flies. */
export const mineChance = (D: number) => (D < 0.08 ? 0 : clamp(0.12 + 0.45 * D, 0, 0.62));
export const doubleMineChance = (D: number) => (D < 0.6 ? 0 : clamp((D - 0.6) * 0.6, 0, 0.3));

/** Specials: chance one rock in a wave becomes it, the D it opens at, and the least seconds between two of them. */
export type Special = 'gold' | 'twin' | 'iron' | 'ice' | 'fire' | 'swarm' | 'heart';
export const SPECIALS: Record<Special, { p: number; from: number; cool: number; freeOnly?: boolean }> = {
  gold: { p: 0.09, from: 0, cool: 3 },
  twin: { p: 0.1, from: 0.15, cool: 4 },
  iron: { p: 0.07, from: 0.3, cool: 8 },
  ice: { p: 0.06, from: 0.2, cool: 22 },
  fire: { p: 0.06, from: 0.2, cool: 26 },
  swarm: { p: 0.05, from: 0.35, cool: 35 },
  // rare: about one every 90 s (Yazan 2026-12-02), Free play only
  heart: { p: 0.05, from: 0.2, cool: 85, freeOnly: true },
};
/** Star Core bonus about every 45 s (Yazan 2026-12-02, all modes); the first one comes after 40 s in Free play and
 * after 16 s in a match round (rounds last about 30 to 50 s, so every round gets one). */
export const CORE_EVERY = 45;
export const CORE_FIRST = 40;
export const CORE_FIRST_MATCH = 16;

/** Points (Yazan 2026-12-02 design). */
export const PTS = { rock: 1, mini: 1, twin: 1, gold: 3, iron: 5, power: 1, heart: 1, coreHit: 1, coreBurst: 5 } as const;
/** iron needs this many hits; the Star Core takes hits for this long (real seconds) */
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
export const comboBonus = (n: number) => (n >= 3 ? n : 0);
/** Blitz: a chain of cuts each within this of the last; at the end, +3 for every 6 cuts in it. */
export const BLITZ_GAP_S = 0.65;
export const blitzBonus = (n: number) => (n >= 6 ? 3 * Math.floor(n / 6) : 0);

/** A swipe cuts only when the finger moves at least this fast (design px / s), so resting a finger does nothing. */
export const MIN_SWIPE_SPEED = 260;

/** Match boards: the target score of a board of level n (Yazan 2026-12-02: a target SCORE, not a meteor count). */
export const targetOf = (n: number) => 30 + 8 * clamp(n, 1, 9);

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
  /** seconds from a meteor's launch to the usual cut */
  cutAfter: 0.75,
};
