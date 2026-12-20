import type { RivalFormula } from '@/features/rivals/formula';

/** Moon Camp's own rival numbers (approved 2026-11-28). Only Moon Camp reads these. */
export const MOON_FORMULA: RivalFormula = {
  tiers: {
    bronze: { target: 0.75, stars: 1, sizes: [5, 5, 6] },
    silver: { target: 0.68, stars: 2, sizes: [5, 6, 7] },
    gold: { target: 0.6, stars: 3, sizes: [6, 7, 8] },
    platinum: { target: 0.56, stars: 3.5, sizes: [7, 8, 8] },
    diamond: { target: 0.52, stars: 4.2, sizes: [8, 9, 9] },
    crown: { target: 0.45, stars: 5, sizes: [9, 10, 10] },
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
    // the safeguards Star Links and Fuel Up already have (2026-12-02, all games alike): one odd board (a phone call,
    // a long think) moves your speed by at most x3, a long pause counts as 45 s, a revealed face is not your speed
    // 5x5 to 10x10: learn your own slow-down on big boards (x = -1 at 5x5, +1 at 10x10), like Star Links and Fuel Up
    sizeSlope: { mid: 7.5, span: 2.5, rate: 0.05, max: 0.6 },
    clampLog: Math.log(3),
    idleCapS: 45,
    skipHelpers: ['reveal'],
    // lost rounds teach too (2026-12-02): without them only your quicker rounds teach and rivals drift too fast.
    // Pieces come unevenly here (few early, many late), so progress is read through the board's own steps.
    // minProg 0.3 -> 0.45 (2026-12-06, new hard boards): on group / try-a-tile boards the faces come very late, and a
    // round lost early read you about 9% too slow; from 45% on it reads within 2%
    learnLost: { minProg: 0.45, bySteps: true },
    fullSpread: true,
  },
  rivalTime: { spread1: 0.22, spreadPerStar: 0.03, round3: 2 / 3, min: 0.45, max: 2.5 },
  chase: {
    err1: 0.06, errPerStar: 0.0125, errFrom: 0.5, errExtra: 0.5, jitter: 0.18,
    sprinter: [0.75, 0.5], closer: [1.25, -0.5], streakyFast: 0.7, streakySlow: 1.45,
    hotAfter: 3, hotLen: 3, hotSpeed: 0.92, tiltWithin: 4, tiltLen: 3, tiltSpeed: 1.12,
    band: 0.6, bandMin: -0.15, bandMax: 0.2, bandOff: 0.85,
  },
  bar: { baseS: 32, onPlace: 0.06, onMistake: 0.04, late: 0.7, waitS: 6, gapS: 12, endS: 3 },
  // helpBase 16 -> 22 (2026-12-06): on the hard boards a teammate's face saves more work, so it comes less often
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [5, 6, 7, 8, 9], helpBase: 22, helpPerStar: 1.5, keepLast: 2, minLimitS: 15,
    // few faces per board: time the team as together, then you alone on the last faces (2026-12-02)
    phased: true },
};
