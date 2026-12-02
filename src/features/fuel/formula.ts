import type { RivalFormula } from '@/features/rivals/formula';

/**
 * Fuel Up's own rival numbers (Yazan 2026-11-28: formulas are per game, never shared). A copy of the approved
 * values, tuned for Fuel Up on its own; changing them never touches Moon Camp or Star Links. The board "size" here is
 * the number of colours (4 to 12), and the board profile (profile.ts) counts pours.
 */
export const FUEL_FORMULA: RivalFormula = {
  // boards have 4 to 12 colours; a match round stays at 11 colours or less so a best-of-3 stays short, 12 colours is
  // Free play only
  tiers: {
    bronze: { target: 0.75, stars: 1, sizes: [4, 5, 5] },
    silver: { target: 0.68, stars: 2, sizes: [5, 6, 7] },
    gold: { target: 0.6, stars: 3, sizes: [6, 7, 8] },
    platinum: { target: 0.56, stars: 3.5, sizes: [7, 8, 9] },
    diamond: { target: 0.52, stars: 4.2, sizes: [8, 9, 10] },
    crown: { target: 0.45, stars: 5, sizes: [9, 10, 11] },
  },
  tourTargets: [0.7, 0.6, 0.5],
  rating: { start: 1000, floor: 800, k: 24, perStar: 150, perSkin: 20, perWeapon: 25, perTier: 40, parSkin: 2, parWeapon: 1.5, growth: 0.3, growthMin: -150, growthMax: 300, vsParWeight: 0.5 },
  streak: { lose2: 0.1, lose3: 0.18, lose4: 0.28, win3: -0.08, win5: -0.12 },
  fresh: { matches: 5, bonus: 0.1 },
  chanceMin: 0.2,
  chanceMax: 0.88,
  adBoost: 0.15,
  adCap: 0.88,
  firstBoost: 250,
  speed: {
    fastRate: 0.35, fastBoards: 5, rate: 0.15, startSigma: 0.25, sigmaMin: 0.12, sigmaMax: 0.45,
    // 4 to 12 colours is a wide spread: learn your own slow-down on big boards (x = -1 at 4 colours, +1 at 12)
    sizeSlope: { mid: 8, span: 4, rate: 0.05, max: 0.6 },
    // one odd board (a phone call, a long think) moves your speed by at most x3 either way
    clampLog: Math.log(3),
    idleCapS: 45,
    // a revealed pour or an extra capsule is not your own speed
    skipHelpers: ['reveal', 'extra'],
  },
  rivalTime: { spread1: 0.22, spreadPerStar: 0.03, round3: 2 / 3, min: 0.45, max: 2.5 },
  chase: {
    // a wasted pour costs a pour back (or an undo)
    err1: 0.06, errPerStar: 0.0125, errFrom: 1, errExtra: 1.5, jitter: 0.18,
    sprinter: [0.75, 0.5], closer: [1.25, -0.5], streakyFast: 0.7, streakySlow: 1.45,
    hotAfter: 3, hotLen: 3, hotSpeed: 0.92, tiltWithin: 4, tiltLen: 3, tiltSpeed: 1.12,
    band: 0.6, bandMin: -0.15, bandMax: 0.2, bandOff: 0.85,
  },
  bar: { baseS: 32, onPlace: 0.06, onMistake: 0.04, late: 0.7, waitS: 6, gapS: 12, endS: 3 },
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [5, 6, 7, 8, 9], helpBase: 16, helpPerStar: 1.5, keepLast: 2, minLimitS: 15 },
};
