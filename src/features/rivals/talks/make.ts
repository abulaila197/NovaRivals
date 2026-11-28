import type { Talk, Voice, VoiceLang } from '../chats';

/** A follow-up: [your line, its answer]. */
type RawMore = [string, string];
/** A reply: [your line, its answer, follow-up A, follow-up B]. */
type RawReply = [string, string, RawMore, RawMore];
/** A talk: [its opener, 3 replies made for that opener]. */
export type RawTalk = [string, [RawReply, RawReply, RawReply]];
type RawLang = Omit<VoiceLang, 'talks'> & { talks: RawTalk[] };

const tree = (raw: RawTalk[]): Talk[] =>
  raw.map(([hello, rs]) => ({
    hello,
    replies: rs.map(([you, them, a, b]) => ({ you, them, more: [{ you: a[0], them: a[1] }, { you: b[0], them: b[1] }] })) as Talk['replies'],
  }));

/**
 * One character's voice. English and Arabic are written SEPARATELY (Yazan 2026-11-28): each language has its own
 * lines and its own chats, and the Arabic is natural Egyptian Arabic made for the moment, never a translation of the
 * English. The two lists do not line up and do not need the same length.
 */
export function voice(v: { en: RawLang; ar: RawLang }): Voice {
  return { en: { ...v.en, talks: tree(v.en.talks) }, ar: { ...v.ar, talks: tree(v.ar.talks) } };
}
