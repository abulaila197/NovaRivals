import type { GameDef } from '@/features/games/types';
import { SlashCardArt } from './CardArt';
import { SLASH_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type SlashLevel } from './levels';
import { SLASH_HELPERS, SlashPlayArea } from './PlayArea';
import { pointsOf, slashProfile } from './profile';
import { SlashTutorial } from './Tutorial';

/** Meteor Slash as the shell sees it (game 4, Yazan 2026-12-02: a swipe slicer, Ember opens it). Free play is its own
 * endless run (FreeRun.tsx); League, Tournament and Co-op race to a target score on the same meteors. */
export const METEOR_SLASH: GameDef<SlashLevel> = {
  id: 'meteor-slash',
  label: 'meteorSlash',
  route: '/meteor-slash',
  helpers: SLASH_HELPERS,
  // a mine costs a heart; a missed meteor costs nothing (Yazan 2026-12-02)
  hearts: true,
  firstChar: 'ember',
  formula: SLASH_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: slashProfile,
  // a piece = one point of the target
  pieces: pointsOf,
  par: (l) => slashProfile(l).T0,
  PlayArea: SlashPlayArea,
  Tutorial: SlashTutorial,
  doneKey: 'slashDone',
  CardArt: SlashCardArt,
  cardBg: require('../../../assets/images/meteor-slash-card.webp'),
  cardTint: '#C8A1B8',
  fullScreen: true,
  freeLabel: 'best',
};
