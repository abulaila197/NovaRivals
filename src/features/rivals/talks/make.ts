import type { Line, Talk, TalkReply } from '../chats';

/** A follow-up: [your line en, ar, its answer en, ar]. */
type RawMore = [string, string, string, string];
/** A reply: [your line en, ar, its answer en, ar, follow-up A, follow-up B]. */
type RawReply = [string, string, string, string, RawMore, RawMore];
/** A talk: [its opener en, ar, 3 replies]. */
export type RawTalk = [string, string, [RawReply, RawReply, RawReply]];

const L = (en: string, ar: string): Line => ({ en, ar });

/** Turns the compact talk lists in this folder into chat trees. Arabic lines are written on their own in Egyptian
 * Arabic, never translated word for word. */
export function talks(raw: RawTalk[]): Talk[] {
  return raw.map(([he, ha, rs]) => ({
    hello: L(he, ha),
    replies: rs.map(([ye, ya, te, ta, a, b]): TalkReply => ({
      you: L(ye, ya),
      them: L(te, ta),
      more: [a, b].map(([y2e, y2a, t2e, t2a]) => ({ you: L(y2e, y2a), them: L(t2e, t2a) })) as TalkReply['more'],
    })) as Talk['replies'],
  }));
}
