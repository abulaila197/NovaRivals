import type { RivalFormula } from '@/features/rivals/formula';

/**
 * Jet Hop's own rival numbers (formulas are per game, never shared). The board "size" is the course's level n (1 to 9:
 * how far into the difficulty curve it starts, and its goal gate, levels.ts), the steps are its gates (profile.ts), so
 * the chase compares gates. Jet Hop's own guards: the course moves at its own speed, so nobody passes the goal much
 * quicker than the autopilot's clean flight with its rings (floor 1.03); a rival's visible mistake is a crash (back to
 * the last checkpoint, 3 to 5 s); Slow-mo slows you down, Magnet and Shield are not your own speed.
 */
export const JET_FORMULA: RivalFormula = {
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
    // a flight is mostly the course's own speed plus crashes: learn slowly, the spread is narrow
    fastRate: 0.3, fastBoards: 5, rate: 0.12, startSigma: 0.15, sigmaMin: 0.08, sigmaMax: 0.3,
    // levels 1 to 9: later courses have more obstacles, so more crashes
    sizeSlope: { mid: 5, span: 4, rate: 0.1, max: 0.5 },
    clampLog: Math.log(2),
    // the course keeps moving, so a long gap is a pause or a break
    idleCapS: 10,
    // Slow-mo slows the world: not your own speed
    skipHelpers: ['slow'],
    skipRestart: true,
    // gates come evenly, so a lost round teaches too
    learnLost: { minProg: 0.3 },
    fullSpread: true,
  },
  // the course sets the pace: never quicker than 1.03 x the autopilot's clean flight with its rings
  rivalTime: { spread1: 0.16, spreadPerStar: 0.02, round3: 2 / 3, min: 0.6, max: 2.0, floor: 1.03 },
  chase: {
    // a mistake = the rival crashes: back to its last checkpoint, 3 to 5 s; 1 star about 6% per gate, 5 stars 1.6%
    err1: 0.06, errPerStar: 0.011, errFrom: 3, errExtra: 2, jitter: 0.2,
    sprinter: [0.85, 0.3], closer: [1.15, -0.3], streakyFast: 0.85, streakySlow: 1.25,
    hotAfter: 8, hotLen: 6, hotSpeed: 0.92, tiltWithin: 8, tiltLen: 6, tiltSpeed: 1.1,
    band: 0.5, bandMin: -0.12, bandMax: 0.18, bandOff: 0.85,
    // a gate at full boost speed (a speed ring) is the quickest it can be passed
    stepMinS: 0.7,
  },
  // the bar fills a little with each gate (about one effect a round), a crash drains it
  bar: { baseS: 24, onPlace: 0.012, onMistake: 0.08, late: 0.7, waitS: 5, gapS: 10, endS: 3 },
  // Co-op: the teammate gives you a shield every few seconds; your last 6 gates are yours alone
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [1, 2, 3, 4, 5], helpBase: 5, helpPerStar: 0.3, keepLast: 6, minLimitS: 25, phased: true },
};
