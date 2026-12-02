import type { HelperId } from '@/features/game/wallet';
import type { RivalFormula } from './formula';

/**
 * Your clean time on one board, for the brain to learn from (Yazan 2026-11-29: timing plan).
 * The screen passes its own clock (`t`, seconds of play). Any pause longer than the game's idleCapS with no move
 * counts as idleCapS, and a board where one of the game's skipHelpers was used teaches nothing.
 * Time in the background never reaches `t` (Free play pauses its clock, rival games tick only while open).
 */
export class SolveTimer {
  private last = 0;
  private lost = 0;
  private skip = false;
  constructor(private speed: RivalFormula['speed']) {}
  reset(t = 0) { this.last = t; this.lost = 0; this.skip = false; }
  /** a move on the board at play time t */
  act(t: number, helper?: HelperId) {
    const cap = this.speed.idleCapS;
    if (cap !== undefined && t - this.last > cap) this.lost += t - this.last - cap;
    this.last = Math.max(this.last, t);
    if (helper && this.speed.skipHelpers?.includes(helper)) this.skip = true;
  }
  /** the board was started over: in games that ask for it, it teaches nothing */
  restarted() { if (this.speed.skipRestart) this.skip = true; }
  /** the time to learn from when the board is solved at t, or null when this board should not teach */
  learnable(t: number): number | null {
    this.act(t);
    return this.skip ? null : t - this.lost;
  }
}
