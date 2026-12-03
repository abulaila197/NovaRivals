import type { HelperId } from '@/features/game/wallet';
import type { Tier } from '@/features/modes/tiers';

/**
 * Every number the rival system uses, for ONE game (Yazan 2026-11-28: formulas are game specific, never shared).
 * The shared code in brain.ts / chase.ts / rival.ts is only the math; it always reads the numbers of the game being
 * played. Each game keeps its own full copy (src/features/<game>/formula.ts), so tuning one game never moves another.
 */
export type RivalFormula = {
  /** League tiers: your target chance to win a match, the star rank rivals are picked around, the 3 board sizes */
  tiers: Record<Tier, { target: number; stars: number; sizes: [number, number, number] }>;
  /** Tournament: target chance in the quarter-final, semi-final, final */
  tourTargets: [number, number, number];

  // ----- hidden ratings (Formula 1) -----
  rating: {
    start: number;
    floor: number;
    /** points moved per match: k * (result - expected) */
    k: number;
    perStar: number;
    perSkin: number;
    perWeapon: number;
    perTier: number;
    /** the tier's average rival: skin level and weapon level */
    parSkin: number;
    parWeapon: number;
    /** rivals grow with you: share of your gain above start, and its limits */
    growth: number;
    growthMin: number;
    growthMax: number;
    /** how much "this rival vs the tier's average rival" moves your chance */
    vsParWeight: number;
  };
  /** streak help: losses in a row (2, 3, 4+) add, wins in a row (3, 5+) take away */
  streak: { lose2: number; lose3: number; lose4: number; win3: number; win5: number };
  /** new player / first match of a mode */
  fresh: { matches: number; bonus: number };
  chanceMin: number;
  chanceMax: number;
  /** ad replay: + on the replayed round, never above the cap */
  adBoost: number;
  adCap: number;
  /** a game's first character is boosted in rival-vs-rival games of the player's first League / Tournament */
  firstBoost: number;

  // ----- your speed (learned per game) -----
  speed: {
    /** learning rate for the first `fastBoards` boards, then the steady rate */
    fastRate: number;
    fastBoards: number;
    rate: number;
    /** starting spread (log) and the limits of your steadiness */
    startSigma: number;
    sigmaMin: number;
    sigmaMax: number;
    /** optional: also learn how much slower (or quicker) you get on bigger boards. x = (n - mid) / span; the slope
     * moves by `rate` and stays within +-`max` (log). Off = one speed for every size. */
    sizeSlope?: { mid: number; span: number; rate: number; max: number };
    /** optional: one board never moves your speed by more than this (log of time / expected) */
    clampLog?: number;
    /** optional: a pause longer than this many seconds with no move counts as this long */
    idleCapS?: number;
    /** optional: boards where one of these helpers was used do not teach your speed */
    skipHelpers?: HelperId[];
    /** optional: a lost round teaches too: your time so far / your progress, when you got at least minProg of the way */
    learnLost?: {
      minProg: number;
      /** read the progress through the board's steps instead of pieces / all (for pieces that come unevenly) */
      bySteps?: boolean;
    };
    /** optional: the spread is read without the small-sample shrink of the running average (it reads about 8% low) */
    fullSpread?: boolean;
    /** optional: a board started over (the player already knows it) does not teach your speed */
    skipRestart?: boolean;
  };

  // ----- the rival's finish time (Formula 2) -----
  rivalTime: {
    /** round-to-round spread: base at 1 star, minus this per star */
    spread1: number;
    spreadPerStar: number;
    /** round 3 is tighter */
    round3: number;
    /** never quicker than min * T0 nor slower than max * T0 */
    min: number;
    max: number;
    /** optional: never quicker than this times the board's minS (its made solution at full hand speed) */
    floor?: number;
  };

  // ----- the live chase (Formula 3) -----
  chase: {
    /** visible mistake chance per step: base at 1 star, minus this per star */
    err1: number;
    errPerStar: number;
    /** seconds a mistake costs: from + up to extra */
    errFrom: number;
    errExtra: number;
    /** step-time noise (log sd) */
    jitter: number;
    /** play styles: sprinter starts fast (a + b*x), closer starts slow, streaky bursts fast/slow */
    sprinter: [number, number];
    closer: [number, number];
    streakyFast: number;
    streakySlow: number;
    /** hot: this many quick clean steps in a row, lasts `len` steps, speed factor; tilt: 2 mistakes within `within` steps */
    hotAfter: number;
    hotLen: number;
    hotSpeed: number;
    tiltWithin: number;
    tiltLen: number;
    tiltSpeed: number;
    /** rubber band: k * (your progress - its progress), clamped, off after `off` of its plan */
    band: number;
    bandMin: number;
    bandMax: number;
    bandOff: number;
    /** optional: no single step of the rival is quicker than this many seconds (a move takes real time) */
    stepMinS?: number;
  };

  // ----- special-effect bars and casting -----
  bar: {
    /** seconds to fill (skins make it faster) */
    baseS: number;
    /** a piece done fills, a mistake drains */
    onPlace: number;
    onMistake: number;
    /** casts when full and: you are ahead, or past `late` of its plan, or it waited `waitS`; 1-star rivals cast at once */
    late: number;
    waitS: number;
    /** at most one effect every gapS seconds, never in its last endS seconds */
    gapS: number;
    endS: number;
  };

  // ----- Co-op -----
  coop: {
    /** chance to clear each of the 5 games */
    clear: [number, number, number, number, number];
    sizes: [number, number, number, number, number];
    /** the teammate helps every (base - perStar * stars) seconds */
    helpBase: number;
    helpPerStar: number;
    /** pieces the teammate never does (the last ones are yours) */
    keepLast: number;
    minLimitS: number;
    /** optional: time the team in two parts, you and the teammate together until only the last pieces are left, then
     * you alone on those (for games with few pieces, where the plain estimate reads the team too quick) */
    phased?: boolean;
  };
};
