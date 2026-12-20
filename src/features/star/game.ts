import { HELPERS } from '@/features/game/wallet';
import type { GameDef } from '@/features/games/types';
import { StarCardArt } from './CardArt';
import { STAR_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type StarLevel } from './levels';
import { StarPlayArea } from './PlayArea';
import { starProfile } from './profile';
import { StarTutorial } from './Tutorial';

/** Star Links as the shell sees it (game 2, Yazan 2026-11-28: no hearts, Linky opens it). */
export const STAR_LINKS: GameDef<StarLevel> = {
  id: 'star-links',
  label: 'starLinks',
  route: '/star-links',
  // moves limit (Yazan 2026-12-02): pairs + 3, the 3 extra moves are the hearts, in every mode
  helpers: HELPERS,
  hearts: true,
  firstChar: 'linky',
  formula: STAR_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: starProfile,
  // a piece = one correct trail
  pieces: (l) => l.ends.length,
  // an average player's time: the rival profile's base time
  par: (l) => starProfile(l).T0,
  PlayArea: StarPlayArea,
  Tutorial: StarTutorial,
  doneKey: 'linksDone',
  CardArt: StarCardArt,
  cardArt: require('../../../assets/images/cards/star-links.webp'),
  cardBg: require('../../../assets/images/star-links-card.webp'),
  cardTint: '#ECAC83',
};
