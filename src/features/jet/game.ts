import type { GameDef } from '@/features/games/types';
import { JetCardArt } from './CardArt';
import { JET_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type JetLevel } from './levels';
import { JET_HELPERS, JetPlayArea } from './PlayArea';
import { gatesOf, jetProfile } from './profile';
import { JetTutorial } from './Tutorial';

/** Jet Hop as the shell sees it (game 9, Yazan 2026-12-13: our own tap-to-fly jetpack game through gates, Argo opens
 * it). Free play is its own endless flight for your best distance (FreeRun.tsx); League, Tournament and Co-op race to
 * the course's goal gate. */
export const JET_HOP: GameDef<JetLevel> = {
  id: 'jet-hop',
  label: 'jetHop',
  route: '/jet-hop',
  helpers: JET_HELPERS,
  // no hearts: in a match a crash puts you back to the last checkpoint (every 5 gates)
  hearts: false,
  firstChar: 'argo',
  formula: JET_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: jetProfile,
  // a piece = one gate of the goal
  pieces: gatesOf,
  par: (l) => jetProfile(l).T0,
  PlayArea: JetPlayArea,
  Tutorial: JetTutorial,
  doneKey: 'jhDone',
  CardArt: JetCardArt,
  cardArt: require('../../../assets/images/cards/jet-hop.webp'),
  cardBg: require('../../../assets/images/jet-hop-card.webp'),
  cardTint: '#C98F6A',
  fullScreen: true,
  freeLabel: 'best',
};
