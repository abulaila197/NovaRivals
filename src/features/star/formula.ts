import type { RivalFormula } from '@/features/rivals/formula';

/**
 * Star Links' own rival numbers (Yazan 2026-11-28: formulas are per game). They start from the values approved for
 * Moon Camp and are tuned for Star Links on their own; changing them never touches Moon Camp. What already differs is
 * the board profile (profile.ts: drawing time per tile, rule weights) that every number here is applied to.
 */
export const STAR_FORMULA: RivalFormula = {
  // boards are 7x7 to 15x15 (Yazan 2026-11-28); a match round stays at 13x13 or less so a best-of-3 stays short,
  // the biggest boards are Free play only
  tiers: {
    bronze: { target: 0.75, stars: 1, sizes: [7, 7, 8] },
    silver: { target: 0.68, stars: 2, sizes: [7, 8, 9] },
    gold: { target: 0.6, stars: 3, sizes: [8, 9, 10] },
    platinum: { target: 0.56, stars: 3.5, sizes: [9, 10, 11] },
    diamond: { target: 0.52, stars: 4.2, sizes: [10, 11, 12] },
    crown: { target: 0.45, stars: 5, sizes: [11, 12, 13] },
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
    // 7x7 to 15x15 is a wide spread: learn your own slow-down on big boards (x = -1 at 7x7, +1 at 15x15)
    sizeSlope: { mid: 11, span: 4, rate: 0.05, max: 0.6 },
    // one odd board (a phone call, a long think) moves your speed by at most x3 either way
    clampLog: Math.log(3),
    idleCapS: 45,
    // a revealed trail is not your own speed
    skipHelpers: ['reveal'],
    // lost rounds teach too (2026-12-02): without them only your quicker rounds teach and rivals drift too fast.
    // Pieces come unevenly here (few early, many late), so progress is read through the board's own steps.
    learnLost: { minProg: 0.3, bySteps: true },
    fullSpread: true,
  },
  rivalTime: { spread1: 0.22, spreadPerStar: 0.03, round3: 2 / 3, min: 0.45, max: 2.5 },
  chase: {
    // a wrong turn here means backing out and redrawing a few tiles, so it costs more time than a wrong tap
    err1: 0.06, errPerStar: 0.0125, errFrom: 1, errExtra: 1.5, jitter: 0.18,
    sprinter: [0.75, 0.5], closer: [1.25, -0.5], streakyFast: 0.7, streakySlow: 1.45,
    hotAfter: 3, hotLen: 3, hotSpeed: 0.92, tiltWithin: 4, tiltLen: 3, tiltSpeed: 1.12,
    band: 0.6, bandMin: -0.15, bandMax: 0.2, bandOff: 0.85,
  },
  bar: { baseS: 32, onPlace: 0.06, onMistake: 0.04, late: 0.7, waitS: 6, gapS: 12, endS: 3 },
  // 2026-12-06 new boards (hard = fewer, longer trails): phased team like Moon, helpBase 16 -> 22
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [7, 8, 9, 10, 11], helpBase: 22, helpPerStar: 1.5, keepLast: 2, minLimitS: 15, phased: true },
};
