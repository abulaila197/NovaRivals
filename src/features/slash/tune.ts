/**
 * Meteor Slash's GAME formula (Yazan 2026-12-02: "a good formula for the game itself, the meteors showing and
 * everything"). Every number that decides what flies, when, how fast and what it is worth lives here, in one place.
 * The rival numbers are separate (formula.ts) and only read the boards this makes.
 *
 * Difficulty D: 0 = warm-up, 1 = hard, up to 1.4 in a very long Free play run.
 *  - Free play: a 60 s run (Yazan 2026-12-06, like the big slicing games' arcade mode); D grows from 0 to about 0.95.
 *  - Matches: 45 s rounds, most points wins; a board of level n (1 to 9) starts at dMatch(n) and climbs a little.
 *  - The last 10 s of a run or round are the final rush: waves come quicker and every point counts double.
 * Units: positions and speeds are shares of the field (x of its width, y of its height), so every phone and tablet
 * plays the same board; gravity is a share of the field height per s².
 */

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp(t, 0, 1);

/** Free play difficulty after `t` seconds of play. */
export const dFree = (t: number) => (t < 5 ? 0.04 * (t / 5) : Math.min(1.2, 0.04 + ((t - 5) / 55) * 0.9));
/** A match board of level n: where it starts and how much it climbs per second. */
export const dMatch = (n: number) => 0.12 + 0.11 * (clamp(n, 1, 9) - 1);
export const D_MATCH_CLIMB = 0.004;

/** Clock (Yazan 2026-12-06): Free play runs and match rounds are timed; the most points wins a round. */
export const RUN_S = 60;
export const ROUND_S = 45;
/** the final rush: the last RUSH_S seconds, waves RUSH_GAP x as far apart, points x RUSH_X */
export const RUSH_S = 10;
export const RUSH_GAP = 0.62;
export const RUSH_X = 2;
/** a mine costs points instead of a heart */
export const MINE_PTS = 10;
/** the heart comet in Free play adds seconds to the run */
export const TIME_BONUS_S = 5;
/** a critical cut: a very fast swipe through a meteor sometimes gives this many points */
export const CRIT = { p: 0.07, pts: 10, speed: 1500 } as const;
/** Frenzy comet: meteors pour in from both sides for a few seconds */
export const FRENZY_S = 3.2;
export const FRENZY_COUNT = 14;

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
export type Special = 'gold' | 'twin' | 'iron' | 'ice' | 'fire' | 'swarm' | 'heart' | 'frenzy';
export const SPECIALS: Record<Special, { p: number; from: number; cool: number; freeOnly?: boolean }> = {
  // Yazan 2026-12-06: specials come earlier, so a 45 s round or a 60 s run sees most of them
  gold: { p: 0.1, from: 0, cool: 3 },
  twin: { p: 0.1, from: 0.06, cool: 4 },
  iron: { p: 0.08, from: 0.12, cool: 7 },
  ice: { p: 0.07, from: 0.1, cool: 18 },
  fire: { p: 0.07, from: 0.1, cool: 20 },
  frenzy: { p: 0.06, from: 0.2, cool: 24 },
  swarm: { p: 0.05, from: 0.25, cool: 26 },
  // +5 s on the clock, Free play only, about once a run
  heart: { p: 0.06, from: 0.15, cool: 30, freeOnly: true },
};
/** Star Core bonus about every 45 s (Yazan 2026-12-02, all modes); the first one comes after 22 s in Free play and
 * after 16 s in a match round (so every run and every round gets one). */
export const CORE_EVERY = 45;
export const CORE_FIRST = 22;
export const CORE_FIRST_MATCH = 16;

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
export const comboBonus = (n: number) => (n >= 3 ? n : 0);
/** Blitz: a chain of cuts each within this of the last; at the end, +3 for every 6 cuts in it. */
export const BLITZ_GAP_S = 0.65;
export const blitzBonus = (n: number) => (n >= 6 ? 3 * Math.floor(n / 6) : 0);

/** A swipe cuts only when the finger moves at least this fast (design px / s), so resting a finger does nothing. */
export const MIN_SWIPE_SPEED = 260;

/** Co-op boards: the team's target score of a board of level n (matches are timed rounds, most points wins). */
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
  frenzy: 0.55,
  /** share of their cuts fast enough for a critical cut */
  crit: 0.4,
  /** seconds from a meteor's launch to the usual cut */
  cutAfter: 0.75,
};
