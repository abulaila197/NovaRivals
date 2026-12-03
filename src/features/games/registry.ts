import { CRYSTAL_RUSH } from '@/features/crystal/game';
import { FUEL_UP } from '@/features/fuel/game';
import { MOON_CAMP } from '@/features/moon/game';
import { METEOR_SLASH } from '@/features/slash/game';
import { SKY_TOWER } from '@/features/sky/game';
import { POWER_GRID } from '@/features/pipe/game';
import { CREW_ROUTE } from '@/features/route/game';
import { STAR_LINKS } from '@/features/star/game';
import { isGameId, type GameId } from './ids';
import type { GameDef } from './types';

/** Every game, in the order the mode pages list them. Adding a game = adding its GameDef here. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAMES: Record<GameId, GameDef<any>> = { 'moon-camp': MOON_CAMP, 'star-links': STAR_LINKS, 'fuel-up': FUEL_UP, 'meteor-slash': METEOR_SLASH, 'crystal-rush': CRYSTAL_RUSH, 'sky-tower': SKY_TOWER, 'power-grid': POWER_GRID, 'crew-route': CREW_ROUTE };
export const GAME_LIST = [MOON_CAMP, STAR_LINKS, FUEL_UP, METEOR_SLASH, CRYSTAL_RUSH, SKY_TOWER, POWER_GRID, CREW_ROUTE] as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const gameOf = (id: unknown): GameDef<any> => (isGameId(id) ? GAMES[id] : MOON_CAMP);
