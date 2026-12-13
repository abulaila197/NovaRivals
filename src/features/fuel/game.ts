import type { GameDef } from '@/features/games/types';
import { FuelCardArt } from './CardArt';
import { FUEL_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type FuelLevel } from './levels';
import { FUEL_HELPERS, FuelPlayArea } from './PlayArea';
import { fuelProfile, joinsOf } from './profile';
import { FuelTutorial } from './Tutorial';

/** Fuel Up as the shell sees it (game 3, Yazan 2026-12-02: colour pour, Bloop opens it). */
export const FUEL_UP: GameDef<FuelLevel> = {
  id: 'fuel-up',
  label: 'fuelUp',
  route: '/fuel-up',
  helpers: FUEL_HELPERS,
  // move limit (Yazan 2026-12-02): the made solution + 25% pours are free, every extra pour costs one of 3 hearts
  hearts: true,
  firstChar: 'bloop',
  formula: FUEL_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: fuelProfile,
  // a piece = one colour joined onto the same colour (the chase and Co-op count joins, Yazan 2026-12-02)
  pieces: joinsOf,
  // an average player's time: the rival profile's base time
  par: (l) => fuelProfile(l).T0,
  PlayArea: FuelPlayArea,
  Tutorial: FuelTutorial,
  doneKey: 'fuelDone',
  CardArt: FuelCardArt,
  cardArt: require('../../../assets/images/cards/fuel-up.webp'),
  cardBg: require('../../../assets/images/fuel-up-card.webp'),
  cardTint: '#B2D2AF',
};
