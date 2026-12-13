import type { GameDef } from '@/features/games/types';
import { SlashCardArt } from './CardArt';
import { SLASH_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type SlashLevel } from './levels';
import { SLASH_HELPERS, SlashPlayArea } from './PlayArea';
import { pointsOf, slashProfile } from './profile';
import { ROUND_S } from './tune';
import { SlashTutorial } from './Tutorial';

/** Meteor Slash as the shell sees it (game 4, Yazan 2026-12-02: a swipe slicer, Ember opens it). Free play is its own
 * 60 s run (FreeRun.tsx); League and Tournament play 45 s rounds on the same meteors, most points wins; Co-op races
 * to a target score together. */
export const METEOR_SLASH: GameDef<SlashLevel> = {
  id: 'meteor-slash',
  label: 'meteorSlash',
  route: '/meteor-slash',
  helpers: SLASH_HELPERS,
  // no hearts (Yazan 2026-12-06): a mine costs 10 points, a missed meteor nothing; match rounds are timed
  hearts: false,
  timed: ROUND_S,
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
  cardArt: require('../../../assets/images/cards/meteor-slash.webp'),
  cardBg: require('../../../assets/images/meteor-slash-card.webp'),
  cardTint: '#C8A1B8',
  fullScreen: true,
  freeLabel: 'best',
};
