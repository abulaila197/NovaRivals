import type { RivalFormula } from '@/features/rivals/formula';

/**
 * Meteor Slash's own rival numbers (Yazan 2026-11-28: formulas are per game, never shared; 2026-12-02: "a good
 * formula for rivals"). The board "size" is the board's level n (1 to 9, tune.ts dMatch), the steps are the target
 * points (profile.ts), so the chase compares points: who is ahead shows all through the round.
 * Meteor Slash's own guards: a round lasts about 30 to 50 s for an average player, so the learning trusts each round
 * a little less (one lucky Star Core should not move your speed much); no rival beats a perfect player on the same
 * meteors (floor x minS); a rival's visible mistake is a mine (a short stun); Blast is not your own speed.
 */
export const SLASH_FORMULA: RivalFormula = {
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
    // short rounds with luck in them (a Star Core, a fire comet): learn a little slower than the puzzle games
    fastRate: 0.3, fastBoards: 5, rate: 0.12, startSigma: 0.2, sigmaMin: 0.1, sigmaMax: 0.4,
    // levels 1 to 9: learn how much harder boards slow you down (x = -1 at level 1, +1 at level 9)
    sizeSlope: { mid: 5, span: 4, rate: 0.05, max: 0.5 },
    // one odd round moves your speed by at most x2 either way
    clampLog: Math.log(2),
    // meteors keep flying, so a long gap is a call or a break, never thinking
    idleCapS: 12,
    // Blast cuts everything on screen at once: not your own speed
    skipHelpers: ['blast'],
    skipRestart: true,
    // points come evenly, so a lost round teaches too
    learnLost: { minProg: 0.3 },
    fullSpread: true,
  },
  // a rival is never quicker than 1.08 x a perfect player on the same meteors
  rivalTime: { spread1: 0.2, spreadPerStar: 0.025, round3: 2 / 3, min: 0.55, max: 2.2, floor: 1.08 },
  chase: {
    // a mistake = the rival cuts a mine: a short stun (1.4 to 2.4 s); 1 star about 5%, 5 stars about 1.5% per point
    err1: 0.05, errPerStar: 0.009, errFrom: 1.4, errExtra: 1.0, jitter: 0.25,
    sprinter: [0.75, 0.5], closer: [1.25, -0.5], streakyFast: 0.7, streakySlow: 1.45,
    hotAfter: 6, hotLen: 6, hotSpeed: 0.92, tiltWithin: 8, tiltLen: 6, tiltSpeed: 1.12,
    band: 0.6, bandMin: -0.15, bandMax: 0.2, bandOff: 0.85,
    // a point needs a meteor in the air: never quicker than a combo's pace
    stepMinS: 0.12,
  },
  // the bar fills a little with each point (about one effect a round), a mine drains it
  bar: { baseS: 26, onPlace: 0.012, onMistake: 0.08, late: 0.7, waitS: 5, gapS: 10, endS: 3 },
  // Co-op: the teammate's laser cuts one meteor every few seconds; your last 6 points are yours alone
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [2, 3, 4, 5, 6], helpBase: 4.5, helpPerStar: 0.35, keepLast: 6, minLimitS: 20, phased: true },
};
