import type { RivalFormula } from '@/features/rivals/formula';

/**
 * Crystal Rush's own rival numbers (Yazan 2026-11-28: formulas are per game, never shared). The board "size" is the
 * match difficulty 1 to 9 (levels.ts matchSpec: goal sizes and blockers), the steps are the goal units (profile.ts:
 * crystals, ice and crate layers, pods), so the chase compares goal units and who is ahead shows all through the round.
 * Crystal Rush's own guards: cascades bring luck, so one round moves your speed less than in the puzzle games; no
 * rival finishes quicker than 1.25 x a perfect player on the same falling pieces (floor x minS); a rival's visible
 * mistake is a swap that slides back (a short pause); the Hammer / Free swap / Rocket and your power are not your own
 * speed.
 */
export const CRYSTAL_FORMULA: RivalFormula = {
  // a match round stays at difficulty 8 or less; 9 (ice + crates) is Co-op's last game and the crown's last round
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
    // a lucky cascade can finish a goal for you: learn a little slower than the puzzle games
    fastRate: 0.3, fastBoards: 5, rate: 0.12, startSigma: 0.22, sigmaMin: 0.1, sigmaMax: 0.42,
    // difficulty 1 to 9: learn how much harder boards slow you down (x = -1 at 1, +1 at 9)
    sizeSlope: { mid: 5, span: 4, rate: 0.08, max: 0.5 },
    // one odd round moves your speed by at most x2.5 either way
    clampLog: Math.log(2.5),
    // a swap is never a long think: a long gap is a call or a break
    idleCapS: 20,
    // helpers do the work for you
    skipHelpers: ['hammer', 'swap', 'rocket'],
    skipRestart: true,
    // goal units come steadily, so a lost round teaches too
    learnLost: { minProg: 0.3 },
    fullSpread: true,
  },
  // a rival is never quicker than 1.25 x a perfect player on the same falling pieces
  rivalTime: { spread1: 0.2, spreadPerStar: 0.028, round3: 2 / 3, min: 0.5, max: 2.3, floor: 1.25 },
  chase: {
    // a mistake = a swap that slides back and a second look (1.2 to 2.2 s); 1 star about 6%, 5 stars about 1.5%
    err1: 0.06, errPerStar: 0.011, errFrom: 1.2, errExtra: 1.0, jitter: 0.25,
    sprinter: [0.75, 0.5], closer: [1.25, -0.5], streakyFast: 0.7, streakySlow: 1.45,
    hotAfter: 5, hotLen: 5, hotSpeed: 0.92, tiltWithin: 6, tiltLen: 5, tiltSpeed: 1.12,
    band: 0.6, bandMin: -0.15, bandMax: 0.2, bandOff: 0.85,
    // one goal unit: a cascade can land several at once, but never quicker than a crystal's flight to the goal
    stepMinS: 0.15,
  },
  // the bar fills a little with each goal unit (about one effect a round), a slid-back swap drains it
  bar: { baseS: 28, onPlace: 0.014, onMistake: 0.05, late: 0.7, waitS: 5, gapS: 10, endS: 3 },
  // Co-op: the teammate makes one good swap every few seconds and fires its power every 3rd time; the last 4 goal
  // units are yours alone
  coop: { clear: [0.92, 0.88, 0.83, 0.79, 0.75], sizes: [1, 3, 5, 7, 9], helpBase: 7, helpPerStar: 0.6, keepLast: 4, minLimitS: 20, phased: true },
};
