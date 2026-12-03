import type { ImageSource } from 'expo-image';
import { CHAR_BY_ID } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import type { Rival } from '@/features/rivals/rival';

/** Full picture of a side in its skin (Classic = the main photo); weapons are never shown in games. */
export function artOf(side: Rival): { src: ImageSource | number; w: number; h: number } {
  const c = CHAR_BY_ID[side.char];
  const skin = side.skin !== 'classic' ? LOOKS[side.char]?.skins.find((s) => s.id === side.skin) : undefined;
  if (skin) return { src: skin.src, w: skin.w, h: skin.h };
  return { src: c.full, w: c.w, h: c.h };
}

/** Each character's size next to the others (cast-sheet tweaks: Sprocket and Kit smaller, Bulwark and Vex bigger). */
export const sizeOf = (side: Rival) => CHAR_BY_ID[side.char].mult;

/**
 * Height for each picture so every character stands at the same height (times its own size), on every screen.
 * Pictures are never squeezed to fit a width (that made wide characters shorter: Yazan 2026-11-28); instead one shared
 * height is picked that lets the widest of them fit `maxW`.
 */
export function fitArts(sides: Rival[], maxH: number, maxW = Infinity): { src: ImageSource | number; w: number; h: number }[] {
  const arts = sides.map((sd) => ({ ...artOf(sd), m: sizeOf(sd) }));
  let base = maxH / Math.max(...arts.map((a) => a.m));
  for (const a of arts) base = Math.min(base, maxW / ((a.w / a.h) * a.m));
  return arts.map((a) => ({ src: a.src, h: base * a.m, w: (a.w / a.h) * base * a.m }));
}

export const nameOf = (side: Rival, lang: 'en' | 'ar') => side.name[lang];

export const fmtTime = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
