import type { CharId } from '@/features/characters/data';
import type { SoundName } from './index';

/** each character's effect has its own sound when it lands on your board (Yazan 2026-12-14, newapp/sounds/new-v3) */
export function effectSound(c: CharId): SoundName {
  return `fx${c[0].toUpperCase()}${c.slice(1)}` as SoundName;
}
