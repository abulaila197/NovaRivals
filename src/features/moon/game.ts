import { HELPERS } from '@/features/game/wallet';
import type { GameDef } from '@/features/games/types';
import { MoonCardArt } from './CardArt';
import { MOON_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type Level } from './levels';
import { PlayArea } from './PlayArea';
import { boardProfile } from './profile';
import { MoonTutorial } from './Tutorial';

/** Moon Camp as the shell sees it. */
export const MOON_CAMP: GameDef<Level> = {
  id: 'moon-camp',
  label: 'moonCamp',
  route: '/moon-camp',
  helpers: HELPERS,
  hearts: true,
  firstChar: 'vex',
  formula: MOON_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: boardProfile,
  pieces: (l) => l.n,
  // an average player's time (the par used for Moon Camp's score and rank since 2026-11-28)
  par: (l) => l.n * l.n * 1.6 + 10,
  PlayArea,
  Tutorial: MoonTutorial,
  doneKey: 'campDone',
  CardArt: MoonCardArt,
  cardArt: require('../../../assets/images/cards/moon-camp.webp'),
  cardBg: require('../../../assets/images/moon-camp-card.webp'),
  cardTint: '#404F63',
};
