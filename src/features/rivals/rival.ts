import { CHAR_BY_ID, CHARACTERS, effectTimeBonus, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import { BASE_EFFECT_MS, EFFECT_OF, type EffectId } from './effects';

/** Rival display names: always different from each other in one mode (Yazan 2026-11-27). */
const NAMES: { en: string; ar: string }[] = [
  ['Zizo', 'زيزو'], ['Nova Kid', 'نوفا كيد'], ['Blip', 'بليب'], ['Comet', 'كوميت'], ['Rusty', 'رستي'], ['Spark', 'سبارك'],
  ['Moonpie', 'مون باي'], ['Tango', 'تانجو'], ['Orbit', 'أوربت'], ['Pickle', 'بيكل'], ['Rocket', 'روكيت'], ['Fizz', 'فيز'],
  ['Biscuit', 'بسكويت'], ['Glitch', 'جليتش'], ['Mango', 'مانجا'], ['Pebble', 'بيبل'], ['Turbo', 'توربو'], ['Echo', 'إيكو'],
  ['Doodle', 'دودل'], ['Ziggy', 'زيجي'], ['Sprout', 'سبراوت'], ['Wobble', 'ووبل'], ['Nugget', 'ناجت'], ['Cosmo', 'كوزمو'],
  ['Pepper', 'بيبر'], ['Bolt', 'بولت'], ['Muffin', 'مافن'], ['Jinx', 'جينكس'], ['Dash', 'داش'], ['Kiwi', 'كيوي'],
].map(([en, ar]) => ({ en, ar }));

export type Rival = {
  char: CharId;
  name: { en: string; ar: string };
  /** skin id ('classic' or s1..s4) and weapon id ('none' or w1..w3) */
  skin: string;
  weapon: string;
};

/** The player's side, built from their main character and its saved look. */
export type Side = Rival & { isPlayer?: boolean };

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/**
 * Picks `count` rivals: all different characters (never the player's), all different names, a random look each
 * (no two the same skin). `first` forces a character to be included (the game's first character).
 */
export function makeRivals(count: number, opts: { not?: CharId[]; first?: CharId; usedNames?: string[]; stars?: number } = {}): Rival[] {
  const not = new Set(opts.not ?? []);
  let chars = shuffle(CHARACTERS.map((c) => c.id).filter((id) => !not.has(id) && id !== opts.first));
  // League/Tournament tiers: characters closest to the tier's star rank first (random among equals)
  const target = opts.stars;
  if (target !== undefined) chars = [...chars].sort((a, b) => Math.abs(CHAR_BY_ID[a].stars - target) - Math.abs(CHAR_BY_ID[b].stars - target));
  if (opts.first) chars = [opts.first, ...chars];
  // never reuse a taken name (e.g. the player's own character's name), in either language
  const used = new Set((opts.usedNames ?? []).map((x) => x.trim().toLowerCase()));
  const names = shuffle(NAMES.filter((n) => !used.has(n.en.toLowerCase()) && !used.has(n.ar)));
  return chars.slice(0, count).map((char, i) => {
    const looks = LOOKS[char];
    const skins = ['classic', ...(looks?.skins.map((s) => s.id) ?? [])];
    const weapons = ['none', ...(looks?.weapons.map((w) => w.id) ?? [])];
    return { char, name: names[i % names.length], skin: skins[Math.floor(Math.random() * skins.length)], weapon: weapons[Math.floor(Math.random() * weapons.length)] };
  });
}

const lookBonus = (char: CharId, kind: 'skins' | 'weapons', id: string) => LOOKS[char]?.[kind].find((l) => l.id === id)?.bonus ?? 0;

/** How long this side's effect lasts on the other side (ms): base 3 s, + stars bonus, - the target's weapon defence. */
export function effectMs(caster: Rival, target: Rival) {
  const up = 1 + effectTimeBonus(caster.char) / 100;
  const down = 1 - lookBonus(target.char, 'weapons', target.weapon) / 100;
  return Math.round(BASE_EFFECT_MS * up * down);
}

/** Seconds for the effect bar to fill; skins make it refill faster (+10..+50%). */
export const BAR_BASE_S = 32;
export function barSeconds(side: Rival) {
  return BAR_BASE_S / (1 + lookBonus(side.char, 'skins', side.skin) / 100);
}

export function effectOf(side: Rival): EffectId { return EFFECT_OF[side.char]; }

/**
 * How long a rival takes to solve a board (seconds of play, not counting time frozen by your effect).
 * Grows with the board size; stronger characters (more stars) are quicker. A little random each time.
 */
export function rivalSolveSeconds(n: number, char: CharId, level = 1) {
  const stars = CHAR_BY_ID[char].stars;
  const base = n * n * 1.25 + 8;
  const skill = 1.28 - stars * 0.07 - Math.min(0.15, level * 0.03);
  return base * skill * (0.85 + Math.random() * 0.35);
}

/** Round score: quicker is better, a wrong placement costs points. */
export function roundScore(seconds: number, n: number, mistakes: number, finished: boolean) {
  if (!finished) return 0;
  const par = n * n * 1.6 + 10;
  return Math.max(100, Math.round(1000 * Math.min(1.6, par / Math.max(seconds, 1)) - mistakes * 80));
}

/** Moon Camp's first character (each game has its own; Yazan 2026-11-27). */
export const FIRST_CHAR: CharId = 'vex';

/**
 * The character who greets you at the start of a League or Tournament and talks again in your game against them and at
 * the end (Yazan 2026-11-28). In the player's first one it is the game's first character; otherwise a fixed pick from
 * the rivals, so it stays the same every time the page opens.
 */
export function featuredRival(rivals: Rival[], first: boolean): Rival {
  if (first) { const f = rivals.find((r) => r.char === FIRST_CHAR); if (f) return f; }
  let h = 0;
  for (const r of rivals) for (const ch of r.name.en) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return rivals[h % rivals.length];
}
