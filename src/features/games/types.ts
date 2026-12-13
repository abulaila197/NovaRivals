import type { ComponentType, ReactNode } from 'react';
import type { CharId } from '@/features/characters/data';
import type { BoardEffect } from '@/features/rivals/effects';
import type { RivalFormula } from '@/features/rivals/formula';
import type { HelperId } from '@/features/game/wallet';
import type { StringKey } from '@/i18n/strings';
import type { GameId } from './ids';

/** What every game's level has: the number the player sees, the board size, and the faces on it. */
export type BaseLevel = { number: number; n: number; faces: CharId[] };

/** A board as the rival system sees it (rival system doc section 8): how hard (T0, an average player's seconds) and the
 * steps a person takes to solve it, each with a weight; `place` steps are the pieces counted in the chase. */
export type Step = { w: number; place: boolean };
/** size = board side (n), so a game can learn your speed per board size */
export type BoardProfile = {
  T0: number;
  size: number;
  steps: Step[];
  hardest: number;
  /** optional: the board's made solution at full hand speed (seconds); no rival finishes quicker than the game's
   * rivalTime.floor times this */
  minS?: number;
};

/** Moves a board reports. place / unplace = a piece done or undone (faces in Moon Camp, correct trails in Star Links). */
export type PlayAction = { kind: 'place' | 'unplace' | 'wrong' | 'helper' | 'x' | 'clear' | 'slide' | 'draw' | 'restart'; helper?: HelperId };

/** The board block (piece row, board, helpers) every mode puts on screen. Games without hearts ignore the heart props. */
export type GamePlayProps<L extends BaseLevel> = {
  k: number;
  W: number;
  top: number;
  /** a full-screen game: the middle of the header's hearts line, where its score pill goes */
  hudY?: number;
  height: number;
  level: L;
  hearts: number;
  setHearts: (h: number) => void;
  onOutOfHearts: () => void;
  locked?: boolean;
  /** a rival effect playing on the board (the board draws it, some effects change the board itself) */
  boardFx?: BoardEffect | null;
  /** bonus = extra points for the round's score (Crystal Rush's Free play finale) */
  onSolved: (info: { mistakes: number; bonus?: number }) => void;
  onBusy?: (busy: boolean) => void;
  onAction?: (a: PlayAction) => void;
  /** Co-op: each time this goes up, the teammate does one correct piece */
  assistTick?: number;
  /** the game is paused (a live game stops its world; turn-based games only need `locked`) */
  paused?: boolean;
  /** Co-op: the teammate's character (Crystal Rush: every 3rd help is its power) */
  mate?: CharId;
  /** Free play: no power button (powers are for rival modes only, Yazan 2026-12-03) */
  noPower?: boolean;
  /**
   * a timed match round (GameDef.timed): the match's clock and the rival's points, read when they change (10 times a
   * second) without re-drawing the board (Yazan 2026-12-07: smooth games). The board ends the round at 0 with onTimeUp.
   */
  feed?: MatchFeed;
  /** a timed match round: the clock ran out, with your final points */
  /** `out`: the board ended your round early (Meteor Slash: no hearts left); the rival still plays to the end of its clock */
  onTimeUp?: (score: number, out?: boolean) => void;
};

/**
 * One game, as the shell (Free play, League, Tournament, Co-op, matches) sees it. Everything game specific lives
 * behind this: levels, board, rules, the rival formula and the board profile (Yazan 2026-11-28).
 */
export type GameDef<L extends BaseLevel = BaseLevel> = {
  id: GameId;
  label: StringKey;
  /** free-play route */
  route: string;
  /** the 3 helpers under this game's board (a box earned in this game gives these) */
  helpers: HelperId[];
  /** 3 hearts: Moon Camp (wrong taps), Star Links (moves past one per pair, Yazan 2026-12-02) */
  hearts: boolean;
  /** the character of this game's first level cut-in and of the player's first League / Tournament / Co-op */
  firstChar: CharId;
  formula: RivalFormula;
  levelCount: number;
  getLevel: (index: number) => L;
  /** a board of size n for rival modes, turned/recoloured so it does not look like the free-play one */
  /** a board of size n for rival modes; `hard` (0..1, games with graded boards) = the chance it is one of the hard
   * boards (Yazan 2026-12-06: more hard boards in higher leagues) */
  boardOfSize: (n: number, salt: number, hard?: number) => L;
  profile: (l: L) => BoardProfile;
  /** pieces on a board (faces / trails): what the chase and Co-op count */
  pieces: (l: L) => number;
  /** an average player's time on this board, for score and free-play rank */
  par: (l: L) => number;
  PlayArea: ComponentType<GamePlayProps<L>>;
  /** How to play, shown the first time the game is opened from Free play */
  /** onBack: the header's back arrow (from the pause menu it returns to the menu instead of leaving the game) */
  Tutorial: ComponentType<{ onDone: () => void; onBack?: () => void }>;
  /** title of the free-play win sheet */
  doneKey: StringKey;
  /** the little board drawn on the game's card, and the card's background art */
  /** the little board drawn in code: only the source of `cardArt` (tools/card-art bakes it), never drawn on a page */
  CardArt: ComponentType<{ k: number; size: number }>;
  /** the card's art as one picture (Yazan 2026-12-13: pages open lighter), with room around it for its tilt and
   * shadow: the art itself is the middle 1/1.3 of the picture */
  cardArt: number;
  cardBg: number;
  /** the card picture's average colour, shown for the moment before the picture is drawn (never a dark flash) */
  cardTint: string;
  /** optional: match rounds last this many seconds and the most points wins (Meteor Slash, Yazan 2026-12-06); the
   * match runs the clock (timeLeft), the board ends the round with onTimeUp; the rival's points = the target x its share of its plan */
  timed?: number;
  /** optional: the play area fills the whole screen behind the header and strip (Meteor Slash); modes draw it first */
  fullScreen?: boolean;
  /** optional: the Free play card shows this label beside the saved score (Meteor Slash: best score) */
  freeLabel?: StringKey;
};

/** A match's live numbers for the board: subscribe() calls back on every clock tick. timeLeft() is null when the
 * round is not running. */
export type MatchFeed = { subscribe: (fn: () => void) => () => void; timeLeft: () => number | null; rivalScore: () => number };
