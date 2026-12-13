import type { CharId } from '@/features/characters/data';
import type { BaseLevel } from '@/features/games/types';
import { decode, rng, rulesOf, transform, type Route, type Rules } from './model';

/**
 * 500 Crew Route boards made offline (tools/crew-route/make.ts), 5x5 to 10x10, each with one answer. Walls from level
 * 40, one-way cells from level 150 (Yazan 2026-12-03). The characters on a board are picked here: a new order on every
 * board, shown in the face row on top (Yazan card: face row, random order).
 */
import { loopOf } from '@/features/games/loop';
const RAW: string[] = require('../../../assets/levels/crew-route.json');
export const LEVEL_COUNT = RAW.length;

export type RouteLevel = BaseLevel & {
  route: Route;
  rules: Rules;
};

const CAST: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];

/** a level from a route; faces = one character per stop, in a shuffled order (`first` leads, when given) */
export function levelOf(route: Route, number: number, seed: number, first?: CharId): RouteLevel {
  const r = rng(seed);
  const pool = CAST.filter((c) => c !== first);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  if (first) pool.unshift(first);
  const faces = route.stops.map((_, j) => pool[j % pool.length]);
  return { number, n: route.n, faces, route, rules: rulesOf(route) };
}

/** Level by its 0-based index. After the 500 the list starts again, turned or mirrored, with new faces. */
export function getLevel(index: number): RouteLevel {
  // past the 500: no teaching boards and no small easy ones (6x6) come round again (games/loop.ts)
  const { i, round } = loopOf('crew-route', index, LEVEL_COUNT, (j) => parseInt(RAW[j], 10) <= 6);
  const route = decode(RAW[i]);
  // Zenith (this game's featured character) leads the very first board
  return levelOf(round ? transform(route, round % 8) : route, index + 1, index * 7919 + 31, index === 0 ? 'zenith' : undefined);
}

/** Boards for rival games: picked from the 500 by side, turned or mirrored, fresh faces. */
const bySize: Record<number, number[]> = {};
RAW.forEach((s, i) => (bySize[parseInt(s, 10)] ??= []).push(i));
export function boardOfSize(n: number, salt: number): RouteLevel {
  const list = bySize[n] ?? bySize[Math.min(10, Math.max(5, n))];
  const i = list[Math.abs(Math.floor(salt * 7919 + Date.now() / 1000)) % list.length];
  const s = Math.abs(Math.floor(salt * 104729 + Date.now() / 7));
  return levelOf(transform(decode(RAW[i]), 1 + (s % 7)), i + 1, s);
}
