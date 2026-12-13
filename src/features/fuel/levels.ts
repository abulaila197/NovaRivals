import type { CharId } from '@/features/characters/data';

/**
 * 500 Fuel Up boards made offline (tools/fuel-up/make2.py): 4 to 12 colours in a mixed order, 4 layers per capsule,
 * 1 or 2 empty capsules. Each entry is "<capsules> <best> <pours> <H|N>": capsules bottom to top, one letter per layer
 * (a = colour 0), joined by '.'; best = pours in the solution the maker found; pours = 2 base-36 characters each
 * (from, to); H = a hard board (a player who pours without planning gets stuck at least 75% of the time; Yazan
 * 2026-12-06: at least half from level 16 on). The app never searches for a solution while a level loads.
 */
import { loopOf } from '@/features/games/loop';
const RAW: string[] = require('../../../assets/levels/fuel-up.json');
export const LEVEL_COUNT = RAW.length;

/** layers a capsule holds */
export const CAP = 4;

/**
 * Fuel Up's own colours (Yazan 2026-12-02: clearly different from each other). Twelve characters, one colour each;
 * Star Links keeps its own colours.
 */
export const FUEL_COLOR: Partial<Record<CharId, string>> = {
  bulwark: '#D63C3C', nimbus: '#EE8A2A', argo: '#F2C94C', cortex: '#A3CF3E', bibo: '#2E9A4E', ember: '#35B6D6',
  halo: '#3460D0', linky: '#7B4FCF', sprocket: '#C2449F', bloop: '#F4A3C0', vex: '#8A5A2E', kit: '#9AA0A8',
};
const CAST = Object.keys(FUEL_COLOR) as CharId[];

/** a colour mixed with white (a > 0) or black (to = 0) */
export function mix(hex: string, a: number, to = 255) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${v.map((x) => Math.round(x + (to - x) * a).toString(16).padStart(2, '0')).join('')}`;
}

/** A capsule: colour indexes, bottom to top. */
export type Tube = number[];
export type Pour = [number, number];

export type FuelLevel = {
  /** 1-based level number the player sees (never resets) */
  number: number;
  /** colours on the board (the "size" the rival system and the tiers use) */
  n: number;
  tubes: Tube[];
  /** pours in the maker's solution, and the pours themselves */
  best: number;
  sol: Pour[];
  /** a hard board (traps that only planning avoids, often one empty capsule) */
  hard: boolean;
  /** each colour's character and colour */
  faces: CharId[];
  colors: string[];
  /** Free play's new things (Yazan 2026-12-13): lower layers hidden until they come to the top (from level 25) */
  hidden?: boolean;
  /** a frozen capsule: no pour from or into it while no capsule is full (from level 40); -1 = none */
  frozen?: number;
};
/** the levels the new things open at (Free play) */
export const HIDDEN_FROM = 25;
export const FROZEN_FROM = 40;

/**
 * The capsule to freeze on a board: one with fuel that the made solution does not touch before its first full capsule,
 * so the made solution still works (and so the board stays solvable). -1 when there is none.
 */
export function frozenFor(tubes: Tube[], sol: Pour[], seed: number) {
  const ts = tubes.map((t) => [...t]);
  const used = new Set<number>();
  const full = (t: Tube) => t.length === CAP && t.every((x) => x === t[0]);
  for (const [a, b] of sol) {
    if (ts.some(full)) break;
    used.add(a);
    used.add(b);
    const top = ts[a][ts[a].length - 1];
    while (ts[a].length && ts[a][ts[a].length - 1] === top && ts[b].length < CAP) ts[b].push(ts[a].pop() as number);
  }
  if (!ts.some(full)) return -1;
  const free = tubes.map((t, i) => i).filter((i) => tubes[i].length && !used.has(i) && !full(tubes[i]));
  return free.length ? free[seed % free.length] : -1;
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

/**
 * Builds a level from its string. `mixUp` > 0 shuffles the capsule order (the pours are moved with them) so a board
 * that comes back later does not look the same; faces (and so colours) are picked by `seed`.
 */
export function parseLevel(raw: string, number: number, seed: number, mixUp = 0, firstFaces?: CharId[]): FuelLevel {
  const [enc, best, pours, grade] = raw.split(' ');
  let tubes = enc.split('.').map((t) => [...t].map((ch) => ch.charCodeAt(0) - 97));
  let sol: Pour[] = [];
  for (let i = 0; i + 1 < (pours ?? '').length; i += 2) sol.push([parseInt(pours[i], 36), parseInt(pours[i + 1], 36)]);
  if (mixUp) {
    // the filled capsules change places (the empty ones stay last), the pours follow them
    const r = rng(mixUp * 104729 + 7);
    const full = tubes.map((_, i) => i).filter((i) => tubes[i].length);
    const order = [...shuffle(full, r), ...tubes.map((_, i) => i).filter((i) => !tubes[i].length)];
    const at = new Map(order.map((old, i) => [old, i]));
    tubes = order.map((old) => tubes[old]);
    sol = sol.map(([a, b]) => [at.get(a) as number, at.get(b) as number]);
  }
  const n = Math.max(...tubes.flat()) + 1;
  const r = rng(seed);
  const rest = shuffle(CAST.filter((c) => !firstFaces?.includes(c)), r);
  const faces = [...(firstFaces ?? []), ...rest].slice(0, n);
  return { number, n, tubes, best: Number(best) || sol.length, sol, hard: grade === 'H', faces, colors: faces.map((f) => FUEL_COLOR[f] as string) };
}

/**
 * Level by its 0-based index. Free play never ends: after the 500 boards the list starts again, each round with the
 * capsules in another order and new faces (and so new colours), so it never looks the same.
 */
/** colours on board j (the distinct letters of its tubes) */
const coloursOf = (j: number) => new Set(RAW[j].split(' ')[0].replace(/\./g, '')).size;
export function getLevel(index: number): FuelLevel {
  // past the 500: no teaching boards and no easy ones (5 colours or fewer, not hard) come round again (games/loop.ts)
  const { i, round } = loopOf('fuel-up', index, LEVEL_COUNT, (j) => coloursOf(j) <= 5 && RAW[j].split(' ')[3] !== 'H');
  const lv = parseLevel(RAW[i], index + 1, index * 7919 + 31, round);
  // Free play only: rival boards keep the plain rules (the rival times were measured on them)
  const number = index + 1;
  return { ...lv, hidden: number >= HIDDEN_FROM, frozen: number >= FROZEN_FROM ? frozenFor(lv.tubes, lv.sol, index) : -1 };
}
/** board i with its capsules mixed again (round 1..7), for rival games */
const copyOf = (i: number, round: number) => parseLevel(RAW[i], i + LEVEL_COUNT * round + 1, (i + LEVEL_COUNT * round) * 7919 + 31, round);

/** Boards for rival games: picked from the 500 by colour count (hard or normal), capsules mixed and fresh faces. */
const byColours: Record<number, { hard: number[]; normal: number[] }> = {};
RAW.forEach((g, i) => {
  const n = Math.max(...[...g.split(' ')[0].replace(/\./g, '')].map((ch) => ch.charCodeAt(0) - 96));
  const b = (byColours[n] ??= { hard: [], normal: [] });
  (g.split(' ')[3] === 'H' ? b.hard : b.normal).push(i);
});
export function boardOfSize(n: number, salt: number, hard?: number): FuelLevel {
  const b = byColours[n] ?? byColours[Math.min(12, Math.max(4, n))] ?? byColours[5];
  const want = hard === undefined ? null : Math.random() < hard;
  const list = want === null ? [...b.hard, ...b.normal] : (want ? b.hard : b.normal).length ? (want ? b.hard : b.normal) : [...b.hard, ...b.normal];
  const i = list[Math.abs(Math.floor(salt * 7919 + Date.now() / 1000)) % list.length];
  return copyOf(i, 1 + (Math.abs(Math.floor(salt)) % 7));
}
