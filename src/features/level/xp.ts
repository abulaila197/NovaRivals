import type { QEvent } from '@/features/quests/data';

/**
 * Player level (Yazan 2026-12-13, plan "Player level system"). One level for the whole app, earned from everything.
 * Level L -> L+1 needs 100 x 1.08^(L-1) XP; the growth stops at level 50, after that every level costs the same.
 */
export const XP_BASE = 100;
export const XP_GROWTH = 1.08;
export const XP_FLAT_FROM = 50;
export const needFor = (L: number) => Math.round(XP_BASE * XP_GROWTH ** (Math.min(L, XP_FLAT_FROM) - 1));

/** level reached with `xp` total, the XP already into that level and what the next one needs */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let left = Math.max(0, Math.floor(xp));
  for (;;) {
    const need = needFor(level);
    if (left < need) return { level, into: left, need };
    left -= need;
    level++;
  }
}
/** total XP at the start of a level */
export function xpAt(level: number) {
  let x = 0;
  for (let L = 1; L < level; L++) x += needFor(L);
  return x;
}

/** each new level: +10 Sparks; every 5th a reward chest, every 10th a big chest (+50 Sparks, 2 helpers) instead */
export const LEVEL_SPARKS = 10;
export const BIG_SPARKS = 50;
export const BIG_HELPERS = 2;
export const chestKind = (level: number): 'big' | 'chest' | null => (level % 10 === 0 ? 'big' : level % 5 === 0 ? 'chest' : null);

/**
 * XP from what the games report. Free play board 10 (+5 with no mistakes) and Sky Tower / Meteor Slash / Jet Hop runs up to 60 (runXp)
 * come in the event itself (xp); rival match won 25, lost 8; League finished 50 (1st place 100); Tournament 50
 * (champion 100); Co-op cleared 30; photo completed 40. Quests (daily 15, mission step / mission 20) come from notices.
 */
export function xpOf(e: QEvent): number {
  switch (e.t) {
    case 'free': return e.xp ?? 10;
    case 'match': return e.win ? 25 : 8;
    case 'league': return e.place === 0 ? 100 : 50;
    case 'tour': return e.result === 'champion' ? 100 : 50;
    case 'coop': return e.clear ? 30 : 0;
    case 'photo': return 40;
    default: return 0;
  }
}
export const XP_DAILY = 15;
export const XP_MISSION = 20;

/**
 * Score games (Dec 20): a run's XP grows with its score, 5 for playing + 1 per `per` points, up to 60 (was 20),
 * so a great run is worth more than a board. RUN_PER = points per XP; GOAL_UNIT = points per reward goal (wallet goalChest).
 */
export const RUN_XP_MAX = 60;
export const RUN_PER = { 'sky-tower': 15, 'meteor-slash': 30, 'jet-hop': 12 } as const;
export const GOAL_UNIT = { 'sky-tower': 150, 'meteor-slash': 300, 'jet-hop': 120 } as const;
export const runXp = (score: number, per: number) => Math.min(RUN_XP_MAX, 5 + Math.floor(score / per));
