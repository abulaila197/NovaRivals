import type { RivalFormula } from '@/features/rivals/formula';

/**
 * Sky Tower's own rival numbers (Yazan 2026-11-28: formulas are per game, never shared). The board "size" is the
 * tower's level n (1 to 9, tune.ts dMatch + goal floor), the steps are its floors (profile.ts), so the chase compares
 * floors. Sky Tower's own guards: no rival climbs quicker than 1.15 x the autopilot's climb of the same tower (and a
 * person who wall-bounces for combos is quicker than the autopilot); a rival's visible mistake is a fall (back 5 floors,
 * 2.5 to 4 s); a Jetpack or a power is not your own speed.
 */
export const SKY_FORMULA: RivalFormula = {
  // a match round stays at level 8 or less; level 9 is Co-op's last game and the crown's last round
  tiers: {
    bronze: { target: 0.75, stars: 1, sizes: [1, 2, 2] },
    silver: { target: 0.68, stars: 2, sizes: [2, 3, 4] },
    gold: { target: 0.6, stars: 3, sizes: [3, 4, 5] },
    platinum: { target: 0.56, stars: 3.5, sizes: [4, 5, 6] },
    diamond: { target: 0.52, stars: 4.2, sizes: [5, 6, 7] },
    crown: { target: 0.45, stars: 5, sizes: [6, 8, 9] },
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
    // a climb has falls and lucky springs in it: learn a little slower than the puzzle games
    fastRate: 0.3, fastBoards: 5, rate: 0.12, startSigma: 0.2, sigmaMin: 0.1, sigmaMax: 0.4,
    // levels 1 to 9: learn how much longer towers slow you down
    sizeSlope: { mid: 5, span: 4, rate: 0.1, max: 0.5 },
    clampLog: Math.log(2),
    // the screen keeps rising, so a long gap is a call or a break
    idleCapS: 10,
    // a Jetpack flies 15 floors: not your own speed
    skipHelpers: ['jetpack'],
    skipRestart: true,
    // floors come evenly, so a lost round teaches too
    learnLost: { minProg: 0.3 },
    fullSpread: true,
  },
  // never quicker than 1.15 x the autopilot on the same tower
  rivalTime: { spread1: 0.2, spreadPerStar: 0.025, round3: 2 / 3, min: 0.5, max: 2.2, floor: 1.15 },
  chase: {
    // a mistake = the rival falls: 2.5 to 4 s; 1 star about 2.5% per floor, 5 stars about 0.8%
    err1: 0.025, errPerStar: 0.0042, errFrom: 2.5, errExtra: 1.5, jitter: 0.3,
    sprinter: [0.75, 0.5], closer: [1.25, -0.5], streakyFast: 0.7, streakySlow: 1.45,
    hotAfter: 8, hotLen: 8, hotSpeed: 0.9, tiltWithin: 10, tiltLen: 8, tiltSpeed: 1.12,
    band: 0.6, bandMin: -0.15, bandMax: 0.2, bandOff: 0.85,
    // a floor takes a real bounce: never quicker than a perfect combo pace
    stepMinS: 0.16,
  },
  // the bar fills a little with each floor (about one effect a round), a fall drains it
  bar: { baseS: 26, onPlace: 0.01, onMistake: 0.08, late: 0.7, waitS: 5, gapS: 10, endS: 3 },
  // Co-op: the teammate drops a spring under you every few seconds; your last 6 floors are yours alone
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [1, 2, 3, 4, 5], helpBase: 4, helpPerStar: 0.3, keepLast: 6, minLimitS: 25, phased: true },
};
