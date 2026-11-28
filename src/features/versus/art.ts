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

export const nameOf = (side: Rival, lang: 'en' | 'ar') => side.name[lang];

export const fmtTime = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
