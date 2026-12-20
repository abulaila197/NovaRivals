import type { GameDef } from '@/features/games/types';
import { PipeCardArt } from './CardArt';
import { PIPE_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type PipeLevel } from './levels';
import { PIPE_HELPERS, PipePlayArea } from './PlayArea';
import { piecesOf, pipeProfile } from './profile';
import { PipeTutorial } from './Tutorial';

/** Power Grid as the shell sees it (game 7, Yazan 2026-12-02: turn the pipes, power the crew; Cortex opens it). */
export const POWER_GRID: GameDef<PipeLevel> = {
  id: 'power-grid',
  label: 'powerGrid',
  route: '/power-grid',
  helpers: PIPE_HELPERS,
  // tap limit + 3 hearts (Yazan 2026-12-02): the fewest taps + 25% are free, every tap after them costs a heart
  hearts: true,
  firstChar: 'cortex',
  formula: PIPE_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: pipeProfile,
  // a piece = a tile that starts wrong, turned right
  pieces: piecesOf,
  par: (l) => pipeProfile(l).T0,
  PlayArea: PipePlayArea,
  Tutorial: PipeTutorial,
  doneKey: 'pgDone',
  CardArt: PipeCardArt,
  cardArt: require('../../../assets/images/cards/power-grid.webp'),
  cardBg: require('../../../assets/images/power-grid-card.webp'),
  cardTint: '#B4A16A',
};
