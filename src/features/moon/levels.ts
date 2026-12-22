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
  /** Free play's timed bombs (Dec 20, from level 25): see bombsFor */
  bombs?: Bomb[];
};
/**
 * A timed bomb (Yazan 2026-12-20, in place of the boulders and the fog): it sits on a normal tile of one sector, never
 * on the sector's camp (answer) tile, and counts down in seconds of play. Placing that sector's camp defuses it; if the
 * time runs out first it goes off and takes a heart. `cell` = r*n+c, `sector` = the sector it belongs to.
 */
export type Bomb = { cell: number; sector: number; secs: number };
export const BOMBS_FROM = 25;

/**
 * Bombs for a Free play board: 1 from level 25, 1 or 2 from 50, 1 to 3 from 100, each in its own sector (one with
 * at least one tile besides its camp). Time: about 7 s per board row plus 8 s for the first; each next bomb gets
 * 4 s per row more, so they go off one after another, not all at once.
 */
export function bombsFor(lv: Level, seed: number): Bomb[] {
  const { n, reg, sol, number } = lv;
  const r = rng(seed * 31 + 5);
  const want = number < 50 ? 1 : number < 100 ? 1 + (r() < 0.5 ? 1 : 0) : 1 + Math.floor(r() * 3);
  const isSol = (i: number) => sol[Math.floor(i / n)] === i % n;
  const out: Bomb[] = [];
  for (const g of shuffle(Array.from({ length: n }, (_, i) => i), r)) {
    if (out.length >= want) break;
    const cells = Array.from({ length: n * n }, (_, i) => i).filter((i) => reg[Math.floor(i / n)][i % n] === g && !isSol(i));
    if (!cells.length) continue;
    const i = out.length;
    out.push({ cell: cells[Math.floor(r() * cells.length)], sector: g, secs: Math.round(n * 7 + 8 + i * n * 4) });
  }
  return out;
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
  if (number < BOMBS_FROM) return lv;
  return { ...lv, bombs: bombsFor(lv, index) };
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
  const n = RAW[i].split('|')[1].length; // the board's side, without building the whole board (this runs at start)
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
