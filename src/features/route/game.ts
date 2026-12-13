import type { GameDef } from '@/features/games/types';
import { RouteCardArt } from './CardArt';
import { ROUTE_FORMULA } from './formula';
import { boardOfSize, getLevel, LEVEL_COUNT, type RouteLevel } from './levels';
import { ROUTE_HELPERS, RoutePlayArea } from './PlayArea';
import { piecesOf, routeProfile } from './profile';
import { RouteTutorial } from './Tutorial';

/** Crew Route as the shell sees it (game 8, Yazan 2026-12-03: one line through the crew in order; Zenith opens it). */
export const CREW_ROUTE: GameDef<RouteLevel> = {
  id: 'crew-route',
  label: 'crewRoute',
  route: '/crew-route',
  helpers: ROUTE_HELPERS,
  // 3 hearts (Yazan card 2026-12-03): touching a character out of turn costs a heart; drawing back is free
  hearts: true,
  firstChar: 'zenith',
  formula: ROUTE_FORMULA,
  levelCount: LEVEL_COUNT,
  getLevel,
  boardOfSize,
  profile: routeProfile,
  // a piece = a character reached
  pieces: piecesOf,
  par: (l) => routeProfile(l).T0,
  PlayArea: RoutePlayArea,
  Tutorial: RouteTutorial,
  doneKey: 'rtDone',
  CardArt: RouteCardArt,
  cardArt: require('../../../assets/images/cards/crew-route.webp'),
  cardBg: require('../../../assets/images/crew-route-card.webp'),
  cardTint: '#D9B79C',
};
