import type { CharId } from '@/features/characters/data';
import { CRYSTAL_PICTURES } from '@/features/crystal/Canvas';
import { ROCKET } from '@/features/fuel/Board';
import { jetPictures } from '@/features/jet/Canvas';
import { skyPictures } from '@/features/sky/Canvas';
import { bladeOf } from '@/features/slash/blades';
import { slashPictures } from '@/features/slash/Canvas';

/**
 * Tier 3 of the Dec 20 loading plan: the drawing pictures a game needs before its first frame, for your character.
 * The game loading page (loading/GameLoad) reads exactly these; the game's own Field then finds them in memory.
 * Games drawn with plain views (Moon Camp, Star Links, Power Grid, Crew Route) have none: they open straight away.
 */
export function gamePictures(game: string, char: CharId): number[] {
  switch (game) {
    case 'sky-tower': return Object.values(skyPictures(char));
    case 'jet-hop': return Object.values(jetPictures(char));
    case 'meteor-slash': return Object.values(slashPictures(bladeOf(char)));
    case 'crystal-rush': return Object.values(CRYSTAL_PICTURES);
    case 'fuel-up': return [ROCKET];
    default: return [];
  }
}
