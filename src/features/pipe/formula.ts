import type { RivalFormula } from '@/features/rivals/formula';

/**
 * Power Grid's own rival numbers (Yazan 2026-11-28: formulas are per game, never shared). Tuned for Power Grid on its
 * own; changing them never touches another game. The board "size" is the board side (5 to 10) and the profile
 * (profile.ts) counts tiles turned right. Guards: no rival taps quicker than a person (floor, stepMinS), a rival's
 * mistake is a tile turned one too many and back, a restarted board does not teach your speed.
 */
export const PIPE_FORMULA: RivalFormula = {
  // a match round stays at 9x9 or less so a best-of-3 stays short; 10x10 is Free play and the Crown's last round
  tiers: {
    bronze: { target: 0.75, stars: 1, sizes: [5, 5, 6] },
    silver: { target: 0.68, stars: 2, sizes: [5, 6, 6] },
    gold: { target: 0.6, stars: 3, sizes: [6, 6, 7] },
    platinum: { target: 0.56, stars: 3.5, sizes: [6, 7, 8] },
    diamond: { target: 0.52, stars: 4.2, sizes: [7, 8, 8] },
    crown: { target: 0.45, stars: 5, sizes: [8, 9, 9] },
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
    // 5x5 to 10x10 is 4 times the tiles: learn your own slow-down on big boards (x = -1 at 5, +1 at 10)
    sizeSlope: { mid: 7.5, span: 2.5, rate: 0.05, max: 0.6 },
    clampLog: Math.log(3),
    idleCapS: 45,
    // a revealed tile is not your own speed
    skipHelpers: ['reveal'],
    skipRestart: true,
    learnLost: { minProg: 0.3 },
    fullSpread: true,
  },
  rivalTime: { spread1: 0.22, spreadPerStar: 0.03, round3: 2 / 3, min: 0.45, max: 2.5, floor: 1.6 },
  chase: {
    // a mistake = one turn too many and the long way round (about 1.3 to 2 s); 1 star about 7%, 5 stars about 2%
    err1: 0.07, errPerStar: 0.0125, errFrom: 1.3, errExtra: 0.7, jitter: 0.2,
    sprinter: [0.75, 0.5], closer: [1.25, -0.5], streakyFast: 0.7, streakySlow: 1.45,
    hotAfter: 4, hotLen: 4, hotSpeed: 0.92, tiltWithin: 5, tiltLen: 4, tiltSpeed: 1.12,
    band: 0.6, bandMin: -0.15, bandMax: 0.2, bandOff: 0.85,
    // a tile takes at least one tap and a look
    stepMinS: 0.6,
  },
  bar: { baseS: 30, onPlace: 0.012, onMistake: 0.03, late: 0.7, waitS: 6, gapS: 12, endS: 3 },
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [5, 6, 6, 7, 8], helpBase: 14, helpPerStar: 1.5, keepLast: 6, minLimitS: 15 },
};
