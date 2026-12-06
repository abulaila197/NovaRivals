import type { CharId } from '@/features/characters/data';
import type { BaseLevel } from '@/features/games/types';
import type { BoardSpec, Goal } from './rules';

/**
 * Crystal Rush boards. Free play: 500 levels with goals that grow (Yazan 2026-12-02: goal levels, move limit + 3
 * hearts); pods (rescue goal) from level 11, ice from 19, crates from 27, then mixed. Each board is made from its
 * number (same board for everyone); its move limit comes from assets/levels/crystal-rush.json, made by
 * tools/crystal-rush/make-levels.ts (an average player plays every board, the limit gives room over that). Rival
 * modes use boardOfSize(n): n = 1..9, how hard (goal sizes and blockers), fresh pieces every round (salt).
 */
export type CrystalLevel = BaseLevel & { spec: BoardSpec; moves: number; free?: boolean; hard?: boolean };

// eslint-disable-next-line @typescript-eslint/no-require-imports
const DATA: { moves: number[]; match: number[]; scale?: number[]; reseed?: number[] } = require('../../../assets/levels/crystal-rush.json');

export function hash(a: number, b: number) {
  let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  return (x ^ (x >>> 15)) >>> 0;
}

/** board shapes ('#' = no cell); full 8x8 first */
const MASKS: (string[] | undefined)[] = [
  undefined,
  ['#......#', '........', '........', '........', '........', '........', '........', '#......#'],
  ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'],
  ['........', '........', '........', '...##...', '...##...', '........', '........', '........'],
  ['........', '.##..##.', '........', '........', '........', '........', '.##..##.', '........'],
  ['###..###', '##....##', '#......#', '........', '........', '#......#', '##....##', '###..###'],
  ['........', '........', '##....##', '........', '........', '##....##', '........', '........'],
];
const ICE = [
  ['', '', '', '', '', '', '11111111', '11111111'],
  ['', '', '11000011', '11000011', '11000011', '11000011', '', ''],
  ['', '', '', '00111100', '00111100', '', '', ''],
  ['10000001', '01000010', '00100100', '00011000', '00011000', '00100100', '01000010', '10000001'],
  ['', '', '', '', '22222222', '', '', ''],
  ['', '', '00222200', '00211200', '00211200', '00222200', '', ''],
];
const CRATES = [
  ['', '', '', '01100110', '', '', '', ''],
  ['', '', '00011000', '00011000', '', '', '', ''],
  ['', '', '', '', '20000002', '20000002', '', ''],
  ['', '', '00100100', '', '', '00100100', '', ''],
  ['', '', '', '', '', '03333330', '', ''],
];
/** the pods' characters: the whole cast, a few per board */
const CAST: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];

/** layers in a pattern (only on cells that exist) */
function layers(rows: string[], mask?: string[]) {
  let n = 0;
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (mask?.[y]?.[x] !== '#') n += Number(r[x]) || 0; });
  return n;
}
/** a pattern with the holes taken out */
function cut(rows: string[], mask?: string[]) {
  return rows.map((r, y) => r.split('').map((ch, x) => (mask?.[y]?.[x] === '#' ? '0' : ch)).join(''));
}

/** a board from its recipe */
function make(o: { seed: number; colors: number; mask?: string[]; goals: Goal[]; ice?: string[]; crates?: string[]; pods?: number }): BoardSpec {
  const ice = o.ice ? cut(o.ice, o.mask) : undefined;
  // a crate never sits on ice
  const crates = o.crates ? cut(o.crates, o.mask).map((r, y) => r.split('').map((ch, x) => (Number(ice?.[y]?.[x] ?? 0) ? '0' : ch)).join('')) : undefined;
  const goals: Goal[] = [...o.goals];
  if (ice) goals.push({ kind: 'ice', n: layers(ice) });
  if (crates) goals.push({ kind: 'crate', n: layers(crates) });
  let pods: BoardSpec['pods'];
  if (o.pods) {
    const off = o.seed % CAST.length;
    pods = { total: o.pods, chars: Array.from({ length: o.pods }, (_, j) => CAST[(off + j * 4) % CAST.length]) };
    goals.push({ kind: 'pod', n: o.pods });
  }
  return { cols: 8, rows: 8, colors: o.colors, mask: o.mask, ice, crates, goals, pods, seed: o.seed };
}
/** two different colours from a seed */
function twoColours(seed: number, colors: number): [number, number] {
  const a = seed % colors;
  const b = (a + 1 + ((seed >>> 8) % (colors - 1))) % colors;
  return [a, b];
}

export const LEVEL_COUNT = 500;

/** Free play level `index` (0-based) */
export function getLevel(index: number): CrystalLevel {
  const i = index % LEVEL_COUNT;
  // a board the average player found far too long is made again from another seed (make-levels.ts)
  const seed = hash(i, 5 + (DATA.reseed?.[i] ?? 0));
  const colors = i < 12 ? 5 : 6;
  const mask = i < 10 ? undefined : MASKS[(i * 3) % MASKS.length];
  const grow = Math.min(1, i / 300);
  const [c1, c2] = twoColours(seed, colors);
  const k = Math.round;
  let spec: BoardSpec;
  if (i < 10) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 24 + k(i * 2) }] });
  // new things come early (Yazan 2026-12-06; were pods 40, ice 60, crates 80): pods from level 11, ice 19, crates 27
  else if (i < 18) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 16 + k((i - 10) * 0.5) }], pods: 2 });
  else if (i < 26) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 16 + k((i - 18) * 0.5) }], ice: ICE[i % ICE.length] });
  else if (i < 30) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 16 + k((i - 26) * 0.5) }], crates: CRATES[i % CRATES.length] });
  else if (i < 40) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 14 + k((i - 10) * 0.45) }, { kind: 'color', c: c2, n: 12 + k((i - 10) * 0.4) }] });
  else if (i < 60) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 22 + k((i - 40) * 0.3) }], pods: 2 + (i % 3 === 0 ? 1 : 0) });
  else if (i < 80) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 20 + k((i - 60) * 0.3) }], ...(i % 2 ? { ice: ICE[i % ICE.length] } : { crates: CRATES[i % CRATES.length] }) });
  else {
    const kind = i % 6;
    const n1 = 26 + k(grow * 20);
    const n2 = 22 + k(grow * 16);
    if (kind === 0) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n1 }, { kind: 'color', c: c2, n: n2 }] });
    else if (kind === 1) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], ice: ICE[(i >> 1) % ICE.length] });
    else if (kind === 2) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], crates: CRATES[(i >> 1) % CRATES.length] });
    else if (kind === 3) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], pods: 2 + (grow > 0.5 ? 1 : 0) });
    else if (kind === 4) spec = make({ seed, colors, mask, goals: [], ice: ICE[(i >> 2) % ICE.length], crates: CRATES[(i >> 2) % CRATES.length] });
    else spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }, { kind: 'color', c: c2, n: n2 }], crates: CRATES[(i >> 3) % CRATES.length], pods: grow > 0.4 ? 2 : undefined });
  }
  // a board the average player found too long gets smaller colour goals (make-levels.ts)
  const sc = DATA.scale?.[i] ?? 1;
  if (sc !== 1) spec = { ...spec, goals: spec.goals.map((g) => (g.kind === 'color' ? { ...g, n: Math.max(8, Math.round(g.n * sc)) } : g)) };
  const moves = DATA.moves[i] ?? 25;
  return { number: index + 1, n: Math.min(9, 1 + Math.floor(i / 55)), faces: [], spec, moves, free: true, hard: i >= 29 && i % 10 === 9 };
}

/** a board of difficulty n (1..9) for the rival modes; `salt` = fresh pieces each round */
export function boardOfSize(n: number, salt: number): CrystalLevel {
  const m = Math.max(1, Math.min(9, Math.round(n)));
  const spec = matchSpec(m, hash(m * 1000 + 31, salt));
  return { number: m, n: m, faces: [], spec, moves: DATA.match[m] ?? 25 };
}
/** the recipe of each match difficulty (tools/crystal-rush/make-levels.ts reads it too) */
export function matchSpec(m: number, seed: number): BoardSpec {
  const colors = 6;
  const [c1, c2] = twoColours(seed, colors);
  const mask = m >= 5 ? MASKS[1 + (seed % (MASKS.length - 1))] : undefined;
  switch (m) {
    case 1: return make({ seed, colors, goals: [{ kind: 'color', c: c1, n: 20 }] });
    case 2: return make({ seed, colors, goals: [{ kind: 'color', c: c1, n: 20 }, { kind: 'color', c: c2, n: 16 }] });
    case 3: return make({ seed, colors, goals: [{ kind: 'color', c: c1, n: 22 }, { kind: 'color', c: c2, n: 20 }] });
    case 4: return make({ seed, colors, goals: [{ kind: 'color', c: c1, n: 24 }], ice: ICE[seed % 3] });
    case 5: return make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 26 }, { kind: 'color', c: c2, n: 22 }] });
    case 6: return make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 26 }], crates: CRATES[seed % CRATES.length] });
    case 7: return make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 22 }], pods: 2 });
    case 8: return make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 28 }, { kind: 'color', c: c2, n: 24 }], ice: ICE[3 + (seed % 3)] });
    default: return make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: 30 }], ice: ICE[seed % ICE.length], crates: CRATES[seed % CRATES.length] });
  }
}

/** goal units on a board: what the chase and Co-op count */
export const unitsOf = (l: CrystalLevel) => l.spec.goals.reduce((a, g) => a + g.n, 0);
