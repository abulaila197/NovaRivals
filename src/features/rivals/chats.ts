import type { CharId } from '@/features/characters/data';
import type { GameId } from '@/features/games/ids';
import { brain, setBrain } from './brain';
import { VOICES } from './talks';

/**
 * What each character says, in its own style (Yazan 2026-11-27/28). Every character has an English voice and an
 * Arabic voice, written separately (Yazan 2026-11-28): the Arabic is its own Egyptian Arabic, never a translation.
 * - taunt: said in the 1.5 s cut-in before its special effect. Pure trash talk: never about the effect, never its name.
 * - talks: chats before a match / League / Tournament (its opener, 3 replies, its answers, 2 follow-ups each).
 * - win / lose: its ending line when it beats you / loses to you.
 * - team / teamEnd: as your teammate in Co-op, at the start and at the end.
 * - cutin: what it says when it breaks into a free-play level (see cutInLine).
 */
export type Lang = 'en' | 'ar';
export type TalkReply = { you: string; them: string; more: [{ you: string; them: string }, { you: string; them: string }] };
export type Talk = { hello: string; replies: [TalkReply, TalkReply, TalkReply] };
export type Situation = 'first' | 'revenge' | 'tease' | 'long' | 'milestone';
export type LineKind = 'taunt' | 'win' | 'lose' | 'team' | 'teamEnd';
export type VoiceLang = Record<LineKind, string[]> & { cutin: Record<Situation, string[]>; talks: Talk[] };
export type Voice = Record<Lang, VoiceLang>;

export function pick<T>(arr: readonly T[]) { return arr[Math.floor(Math.random() * arr.length)]; }

/** A line as said by this character: "{n}" becomes its own given name (rivals get random names, so lines never hard-code one). */
export function fill(text: string, lang: Lang, who: { name: Record<Lang, string> }) {
  return text.replace(/\{n\}/g, who.name[lang]);
}

/** One line of this kind, in this language, from that language's own list. */
export function say(who: { char: CharId; name: Record<Lang, string> }, kind: LineKind, lang: Lang) {
  return fill(pick(VOICES[who.char][lang][kind]), lang, who);
}
/** One chat before a game, in this language. */
export function pickTalk(char: CharId, lang: Lang): Talk {
  return pick(VOICES[char][lang].talks);
}

/**
 * Free-play cut-in line (Yazan 2026-11-28): picked by what happened before with this character (first meeting, you
 * beat it last time, it beat you, a long time since you met, a level milestone). A line is never said again until
 * that character's list for that situation and language is used up. Levels are counted in the game being played.
 */
export function cutInLine(game: GameId, who: { char: CharId; name: Record<Lang, string> }, lang: Lang, level: number) {
  const b = brain();
  const meet = b.book[who.char];
  const atHere = meet?.at?.[game];
  // the last free-play level of this game any character broke into: passing a 500-level mark since then is a milestone
  const ats = Object.values(b.book).map((m) => m?.at?.[game]).filter((x): x is number => x !== undefined);
  const lastAny = ats.length ? Math.max(...ats) : undefined;
  let sit: Situation = 'first';
  if (lastAny !== undefined && Math.floor((level + 1) / 500) > Math.floor((lastAny + 1) / 500)) sit = 'milestone';
  else if (atHere !== undefined && level - atHere > 300) sit = 'long';
  else if (meet?.last === 'you') sit = 'revenge';
  else if (meet?.last === 'it') sit = 'tease';
  else if (meet && (meet.met > 0 || Object.keys(meet.at ?? {}).length > 0)) sit = 'long';
  const list = VOICES[who.char][lang].cutin[sit];
  const key = `${who.char}.${sit}.${lang}`;
  const used = b.said[key] ?? [];
  const free = list.map((_, i) => i).filter((i) => !used.includes(i));
  const i = pick(free.length ? free : list.map((_, j) => j));
  setBrain((s) => ({
    ...s,
    said: { ...s.said, [key]: free.length ? [...used, i] : [i] },
    book: { ...s.book, [who.char]: { ...(s.book[who.char] ?? { met: 0 }), at: { ...(s.book[who.char]?.at ?? {}), [game]: level } } },
  }));
  return fill(list[i], lang, who);
}
