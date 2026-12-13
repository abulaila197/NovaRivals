import type { CharId } from '@/features/characters/data';

/**
 * 500 Moon Camp boards made offline (tools/moon-camp/gen3.py + order3.py): sizes 5x5 to 10x10 in a mixed order, each
 * checked by two different solvers to have exactly one solution, every cell in a sector, and no board repeated even
 * when turned or flipped. Each entry is "<n*n sector digits>|<solution column per row>|<grade>": grade 1-3 = the
 * simple rules, 4 = the group rule, 5 = needs trying a tile. 4 and 5 are the hard boards (Yazan 2026-12-06: at least
 * half from level 21 on).
 */
import { loopOf } from '@/features/games/loop';
const RAW: string[] = require('../../../assets/levels/moon-camp.json');
export const LEVEL_COUNT = RAW.length;
/** grade of a board (1-5) by its 0-based index in the list */
export const gradeOf = (i: number) => Number(RAW[((i % LEVEL_COUNT) + LEVEL_COUNT) % LEVEL_COUNT].split('|')[2] ?? 3);
const isHard = (i: number) => gradeOf(i) >= 4;

/** Sector colours (vivid tiles on the white board card). */
export const SECTOR_COLORS = ['#3FBFB8', '#9A72D0', '#6FAE4F', '#F0A030', '#5FA3E0', '#E66E4A', '#A9713D', '#E38CC6', '#D4B52E', '#7F8EA8'];

const CAST: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];

export type Level = {
  /** 1-based level number the player sees (never resets) */
  number: number;
  n: number;
  /** sector of each cell, row by row */
  reg: number[][];
  /** solution column for each row */
  sol: number[];
  /** colour of each sector */
  colors: string[];
  /** character face for each sector */
  faces: CharId[];
  /** Free play's new things (Yazan 2026-12-13): boulder cells (r*n+c, no face can go there, from level 25) */
  boulders?: number[];
  /** fog cells: their colour hides until a face is placed next to them (from level 50) */
  fog?: number[];
};
export const BOULDERS_FROM = 25;
export const FOG_FROM = 50;

/**
 * Boulders and fog for a board (never on a solution tile, so the one solution stays the same). Boulders: about 40% of n,
 * spread out (no two side by side), never the last open tiles of a sector besides its answer. Fog: about half of n.
 */
export function newThingsFor(lv: Level, seed: number, boulders: boolean, fog: boolean) {
  const { n, reg, sol } = lv;
  const r = rng(seed * 31 + 5);
  const isSol = (i: number) => sol[Math.floor(i / n)] === i % n;
  const cells = shuffle(Array.from({ length: n * n }, (_, i) => i).filter((i) => !isSol(i)), r);
  const size = new Array(n).fill(0);
  for (let i = 0; i < n * n; i++) size[reg[Math.floor(i / n)][i % n]]++;
  const b: number[] = [];
  if (boulders) {
    const want = Math.max(2, Math.round(n * 0.4));
    for (const i of cells) {
      if (b.length >= want) break;
      const rr = Math.floor(i / n), cc = i % n, g = reg[rr][cc];
      if (size[g] <= 2) continue;
      if (b.some((j) => Math.abs(Math.floor(j / n) - rr) + Math.abs((j % n) - cc) <= 1)) continue;
      b.push(i);
      size[g]--;
    }
  }
  const f: number[] = [];
  if (fog) {
    const want = Math.max(2, Math.round(n * 0.5));
    for (const i of cells) { if (f.length >= want) break; if (!b.includes(i)) f.push(i); }
  }
  return { boulders: b, fog: f };
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(arr: T[], r: () => number) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Turns/flips a board: 8 ways (0 = as made). */
function transform(n: number, reg: number[][], sol: number[], t: number) {
  const map = (r: number, c: number): [number, number] => {
    let [y, x] = [r, c];
    for (let i = 0; i < t % 4; i++) [y, x] = [x, n - 1 - y];
    if (t >= 4) x = n - 1 - x;
    return [y, x];
  };
  const out = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const outSol = new Array<number>(n).fill(0);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const [y, x] = map(r, c); out[y][x] = reg[r][c]; }
  for (let r = 0; r < n; r++) { const [y, x] = map(r, sol[r]); outSol[y] = x; }
  return { reg: out, sol: outSol };
}

/**
 * Level by its 0-based index. Free play never ends: after the 500 boards the list starts again, each round turned or
 * flipped a different way and with new colours and faces, so it never looks the same (Yazan 2026-11-28).
 */
export function getLevel(index: number): Level {
  // past the 500: no teaching boards and no easy ones (grade 1-2) come round again (games/loop.ts)
  const { i, round } = loopOf('moon-camp', index, LEVEL_COUNT, (j) => gradeOf(j) <= 2);
  const lv = parseLevel(RAW[i], index + 1, index * 7919 + 17, round % 8);
  // Free play only: rival boards keep the plain rules (the rival times were measured on them)
  const number = index + 1;
  if (number < BOULDERS_FROM) return lv;
  return { ...lv, ...newThingsFor(lv, index, true, number >= FOG_FROM) };
}
/** board i as a turned + recoloured copy (round 1..7), for rival games */
const copyOf = (i: number, round: number) => parseLevel(RAW[i], i + LEVEL_COUNT * round + 1, (i + LEVEL_COUNT * round) * 7919 + 17, round % 8);

/** Builds a Level from "<sector digits>|<solution>" with colours and faces picked by `seed`. */
export function parseLevel(raw: string, number: number, seed: number, turn = 0, firstFaces?: CharId[]): Level {
  const [cells, solStr] = raw.split('|');
  const n = solStr.length;
  let reg = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => Number(cells[r * n + c])));
  let sol = solStr.split('').map(Number);
  if (turn > 0) ({ reg, sol } = transform(n, reg, sol, turn));
  const r = rng(seed);
  const colors = shuffle(SECTOR_COLORS, r).slice(0, n);
  const rest = shuffle(CAST.filter((c) => !firstFaces?.includes(c)), r);
  const faces = [...(firstFaces ?? []), ...rest].slice(0, n);
  return { number, n, reg, sol, colors, faces };
}

/** Boards for rival games: picked from the 500 by size (hard or normal), as a turned + recoloured copy (so it does
 * not look like the free-play board). */
const bySize: Record<number, { hard: number[]; normal: number[] }> = {};
for (let i = 0; i < LEVEL_COUNT; i++) {
  const n = getLevel(i).n;
  const b = (bySize[n] ??= { hard: [], normal: [] });
  (isHard(i) ? b.hard : b.normal).push(i);
}
export function boardOfSize(n: number, salt: number, hard?: number): Level {
  const b = bySize[n] ?? bySize[7];
  const want = hard === undefined ? null : Math.random() < hard;
  const list = want === null ? [...b.hard, ...b.normal] : (want ? b.hard : b.normal).length ? (want ? b.hard : b.normal) : [...b.hard, ...b.normal];
  const i = list[Math.abs(Math.floor(salt * 7919 + Date.now() / 1000)) % list.length];
  return copyOf(i, 1 + (Math.abs(Math.floor(salt)) % 7));
}
