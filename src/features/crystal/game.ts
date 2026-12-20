import type { GameDef } from '@/features/games/types';
import { CrystalCardArt } from './CardArt';
import { CRYSTAL_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, unitsOf, type CrystalLevel } from './levels';
import { CRYSTAL_HELPERS, CrystalPlayArea } from './PlayArea';
import { crystalProfile } from './profile';
import { CrystalTutorial } from './Tutorial';

/** Crystal Rush as the shell sees it (game 5, Yazan 2026-12-02: a match-3 race, Pixel opens it). */
export const CRYSTAL_RUSH: GameDef<CrystalLevel> = {
  id: 'crystal-rush',
  label: 'crystalRush',
  route: '/crystal-rush',
  helpers: CRYSTAL_HELPERS,
  // move limit + 3 hearts (Yazan 2026-12-02): free moves per board, every move after them costs a heart
  hearts: true,
  firstChar: 'pixel',
  formula: CRYSTAL_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: crystalProfile,
  // a piece = one goal unit (a goal crystal, a layer of ice or crate, a pod freed)
  pieces: unitsOf,
  par: (l) => crystalProfile(l).T0,
  PlayArea: CrystalPlayArea,
  Tutorial: CrystalTutorial,
  doneKey: 'crystalDone',
  CardArt: CrystalCardArt,
  cardArt: require('../../../assets/images/cards/crystal-rush.webp'),
  cardBg: require('../../../assets/images/crystal-rush-card.webp'),
  cardTint: '#8D6F5E',
};
