import type { BaseLevel } from '@/features/games/types';
import type { CharId } from '@/features/characters/data';
import { decode, podsOf, rng, scramble, tapsToSolve, type Grid } from './model';

/**
 * 500 Power Grid boards made offline (tools/power-grid/make.ts), 5x5 to 10x10, each with one answer. Rocks and bridges
 * from level 12, boards that wrap round from level 35 (Yazan 2026-12-02; earlier since 2026-12-06).
 */
import { loopOf } from '@/features/games/loop';
const RAW: string[] = require('../../../assets/levels/power-grid.json');
export const LEVEL_COUNT = RAW.length;

export type PipeLevel = BaseLevel & {
  grid: Grid;
  /** start turns (quarter turns away from solved) */
  start: number[];
  /** the crew pods (dead ends) and each pod's character; faces[] follows pods[] */
  pods: number[];
  /** fewest taps to solve from the start */
  best: number;
  /** taps that cost nothing: the fewest + 25% (Yazan 2026-12-02), at least 3 more */
  free: number;
};

const CAST: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];

export const freeTaps = (best: number) => Math.max(best + 3, Math.ceil(best * 1.25));

/** a level from its text; `turn` > 0 turns the whole board (and re-scrambles) so a board met again looks new */
export function makeLevel(raw: string, number: number, seed: number, turn = 0, firstFaces?: CharId[]): PipeLevel {
  let { g, o } = decode(raw);
  if (turn) {
    g = turnGrid(g, turn % 4);
    o = scramble(g, seed * 13 + turn);
  }
  const pods = podsOf(g);
  const r = rng(seed);
  const rest = [...CAST.filter((c) => !firstFaces?.includes(c))];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const pool = [...(firstFaces ?? []), ...rest];
  const faces = pods.map((_, j) => pool[j % pool.length]);
  let best = 0;
  o.forEach((x, i) => (best += tapsToSolve(g, x, i)));
  return { number, n: g.n, faces, grid: g, start: o, pods, best, free: freeTaps(best) };
}

/** the whole board turned a quarter turn clockwise, k times (masks turn with it) */
function turnGrid(g: Grid, k: number): Grid {
  let cur = g;
  for (let t = 0; t < k; t++) {
    const n = cur.n;
    const sol = new Array(n * n).fill(0);
    const kind = new Array(n * n).fill('pipe');
    let src = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const j = x * n + (n - 1 - y);
      const m = cur.sol[i];
      sol[j] = cur.kind[i] === 'pipe' ? ((m << 1) | (m >> 3)) & 15 : m;
      kind[j] = cur.kind[i];
      if (i === cur.src) src = j;
    }
    cur = { n, wrap: cur.wrap, sol, kind, src };
  }
  return cur;
}

/** Level by its 0-based index. After the 500 the list starts again, turned and re-scrambled, with new faces. */
export function getLevel(index: number): PipeLevel {
  // past the 500: no teaching boards and no small easy ones (6x6) come round again (games/loop.ts)
  const { i, round } = loopOf('power-grid', index, LEVEL_COUNT, (j) => parseInt(RAW[j], 10) <= 6);
  return makeLevel(RAW[i], index + 1, index * 7919 + 31, round);
}

/** Boards for rival games: picked from the 500 by side, turned, re-scrambled, fresh faces. */
const bySize: Record<number, number[]> = {};
RAW.forEach((s, i) => (bySize[parseInt(s, 10)] ??= []).push(i));
export function boardOfSize(n: number, salt: number): PipeLevel {
  const list = bySize[n] ?? bySize[Math.min(10, Math.max(5, n))];
  const i = list[Math.abs(Math.floor(salt * 7919 + Date.now() / 1000)) % list.length];
  const s = Math.abs(Math.floor(salt * 104729 + Date.now() / 7));
  return makeLevel(RAW[i], i + 1, s, 1 + (s % 3));
}
