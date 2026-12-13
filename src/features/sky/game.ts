import type { GameDef } from '@/features/games/types';
import { SkyCardArt } from './CardArt';
import { SKY_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type SkyLevel } from './levels';
import { SKY_HELPERS, SkyPlayArea } from './PlayArea';
import { floorsOf, skyProfile } from './profile';
import { SkyTutorial } from './Tutorial';

/** Sky Tower as the shell sees it (game 6, Yazan 2026-12-02: our own mix of an auto-bounce jumper and a wall-to-wall
 * tower climber, Nimbus opens it). Free play is its own endless climb (FreeRun.tsx); League, Tournament and Co-op race
 * to the tower's goal floor. */
export const SKY_TOWER: GameDef<SkyLevel> = {
  id: 'sky-tower',
  label: 'skyTower',
  route: '/sky-tower',
  helpers: SKY_HELPERS,
  // no hearts (Yazan 2026-12-06): in a match a fall puts you back 5 floors and you keep climbing
  hearts: false,
  firstChar: 'nimbus',
  formula: SKY_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: skyProfile,
  // a piece = one floor of the goal
  pieces: floorsOf,
  par: (l) => skyProfile(l).T0,
  PlayArea: SkyPlayArea,
  Tutorial: SkyTutorial,
  doneKey: 'skyDone',
  CardArt: SkyCardArt,
  cardArt: require('../../../assets/images/cards/sky-tower.webp'),
  cardBg: require('../../../assets/images/sky-tower-card.webp'),
  cardTint: '#BFA189',
  fullScreen: true,
  freeLabel: 'best',
};
