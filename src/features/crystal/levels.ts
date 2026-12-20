import { loopOf } from '@/features/games/loop';
import type { CharId } from '@/features/characters/data';
import type { BaseLevel } from '@/features/games/types';
import type { FrameStyle } from './Board';
import type { BoardSpec, Goal } from './rules';

/**
 * Crystal Rush boards. Free play: 500 levels with goals that grow (Yazan 2026-12-02: goal levels, move limit + 3
 * hearts); pods (rescue goal) from level 11, frozen crystals from 19, crates from 27, space goo from 35, countdown
 * meteors from 50, wormholes from 65, then mixed. Difficulty goes up and down (Yazan 2026-12-06): every board is easy,
 * normal or hard (tierOf), with its goals and its move room to match. Each board is made from its
 * number (same board for everyone); its move limit comes from assets/levels/crystal-rush.json, made by
 * tools/crystal-rush/make-levels.ts (an average player plays every board, the limit gives room over that). Rival
 * modes use boardOfSize(n): n = 1..9, how hard (goal sizes and blockers), fresh pieces every round (salt).
 */
export type CrystalLevel = BaseLevel & { spec: BoardSpec; moves: number; free?: boolean; hard?: boolean };

// eslint-disable-next-line @typescript-eslint/no-require-imports
const DATA: { moves: number[]; match: number[]; matchHard?: number[]; scale?: number[]; reseed?: number[] } = require('../../../assets/levels/crystal-rush.json');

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
  // (gaps one cell wide: a cell under a wider gap could never be filled again)
  ['........', '........', '#......#', '........', '........', '#......#', '........', '........'],
  // new shapes (Yazan 2026-12-06): heart, cross, hourglass, stairs (every cell can still be filled from above or the side)
  ['#..##..#', '........', '........', '........', '#......#', '##....##', '###..###', '###..###'],
  ['##....##', '##....##', '........', '........', '........', '........', '##....##', '##....##'],
  ['........', '#......#', '##....##', '###..###', '###..###', '##....##', '#......#', '........'],
  ['.....###', '......##', '.......#', '........', '........', '#.......', '##......', '###.....'],
];
/** the shape border's style: a new one every 50 levels (Free play), by difficulty in the rival modes */
const FRAMES: FrameStyle[] = ['wood', 'stone', 'ice', 'gold', 'space', 'crystal'];
export const frameOf = (l: CrystalLevel): FrameStyle =>
  l.free ? FRAMES[Math.floor((l.number - 1) / 50) % FRAMES.length] : (['wood', 'wood', 'stone', 'stone', 'ice', 'gold', 'gold', 'space', 'crystal'] as FrameStyle[])[Math.max(0, Math.min(8, l.n - 1))];
/** frozen crystals: always 3 layers (Yazan 2026-12-06: clean, then icicles, then cracked, then free) */
const ICE = [
  ['', '', '', '', '', '', '00333300', '00333300'],
  ['', '', '30000003', '30000003', '30000003', '', '', ''],
  ['', '', '', '00333300', '00333300', '', '', ''],
  ['30000003', '', '', '00033000', '00033000', '', '', '30000003'],
  ['', '', '', '', '33033033', '', '', ''],
  ['', '', '00300300', '00033000', '00033000', '00300300', '', ''],
];
/** space goo (it spreads when a move clears none) */
const GOO = [
  ['', '', '', '', '', '00011000', '00111100', ''],
  ['', '', '', '', '', '', '11000011', '11000011'],
  ['', '', '', '', '', '', '', '01111110'],
  ['', '', '', '', '01000010', '01100110', '', ''],
];
/** wormholes for the shapes with gaps (MASKS index -> [in, out] cells): pieces drop through the gap */
const WORMS: Record<number, [number, number][]> = {
  3: [[19, 43], [20, 44]],
  4: [[1, 17], [6, 22], [41, 57], [46, 62]],
  6: [[8, 24], [15, 31], [32, 48], [39, 55]],
};
const WORM_MASKS = [3, 4, 6];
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
function make(o: { seed: number; colors: number; mask?: string[]; goals: Goal[]; ice?: string[]; crates?: string[]; pods?: number; goo?: string[]; counts?: { total: number; start: number; value: number }; worms?: [number, number][] }): BoardSpec {
  const ice = o.ice ? cut(o.ice, o.mask) : undefined;
  // a crate never sits on ice
  const crates = o.crates ? cut(o.crates, o.mask).map((r, y) => r.split('').map((ch, x) => (Number(ice?.[y]?.[x] ?? 0) ? '0' : ch)).join('')) : undefined;
  const goals: Goal[] = [...o.goals];
  if (ice) goals.push({ kind: 'ice', n: layers(ice) });
  if (crates) goals.push({ kind: 'crate', n: layers(crates) });
  // goo never sits on ice or a crate
  const goo = o.goo ? cut(o.goo, o.mask).map((r, y) => r.split('').map((ch, x) => (ch === '1' && !Number(ice?.[y]?.[x] ?? 0) && !Number(crates?.[y]?.[x] ?? 0) ? '1' : '0')).join('')) : undefined;
  if (goo) goals.push({ kind: 'goo', n: layers(goo) });
  if (o.counts) goals.push({ kind: 'count', n: o.counts.total });
  let pods: BoardSpec['pods'];
  if (o.pods) {
    const off = o.seed % CAST.length;
    pods = { total: o.pods, chars: Array.from({ length: o.pods }, (_, j) => CAST[(off + j * 4) % CAST.length]) };
    goals.push({ kind: 'pod', n: o.pods });
  }
  return { cols: 8, rows: 8, colors: o.colors, mask: o.mask, ice, crates, goals, pods, goo, counts: o.counts, worms: o.worms, seed: o.seed };
}
/** two different colours from a seed */
function twoColours(seed: number, colors: number): [number, number] {
  const a = seed % colors;
  const b = (a + 1 + ((seed >>> 8) % (colors - 1))) % colors;
  return [a, b];
}

export const LEVEL_COUNT = 500;

/**
 * How hard Free play board i is: 0 easy, 1 normal, 2 hard (Yazan 2026-12-06: difficulty goes up and down). The first 10
 * teach; then a few hard ones; from level 21 about half are hard, a fifth easy, the rest normal.
 */
export function tierOf(i: number): 0 | 1 | 2 {
  if (i < 10) return i === 4 || i === 8 ? 0 : 1;
  if (i < 20) return ([1, 0, 1, 2, 1, 1, 0, 1, 2, 1] as const)[i % 10];
  return ([1, 2, 0, 1, 2, 2, 1, 2, 0, 2] as const)[i % 10];
}
/** goal size per tier */
const TIER_GOAL = [0.8, 1, 1.15];

/** Free play level `index` (0-based) */
export function getLevel(index: number): CrystalLevel {
  // past the 500: no teaching boards and no easy ones come round again (games/loop.ts)
  const { i } = loopOf('crystal-rush', index, LEVEL_COUNT, (j) => tierOf(j) === 0);
  // a board the average player found far too long is made again from another seed (make-levels.ts)
  const seed = hash(i, 5 + (DATA.reseed?.[i] ?? 0));
  const colors = i < 12 ? 5 : 6;
  const tier = tierOf(i);
  const wormMask = WORM_MASKS[i % WORM_MASKS.length];
  const mask = i < 10 ? undefined : MASKS[(i * 3) % MASKS.length];
  const grow = Math.min(1, i / 300);
  const [c1, c2] = twoColours(seed, colors);
  const k = (x: number) => Math.round(x * TIER_GOAL[tier]);
  const counts = (n: number) => ({ total: n, start: Math.min(2, n - 1), value: tier === 2 ? 7 : tier === 0 ? 11 : 9 });
  const ice = ICE[i % ICE.length], crates = CRATES[i % CRATES.length], goo = GOO[i % GOO.length];
  let spec: BoardSpec;
  if (i < 10) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(24 + i * 2) }] });
  // new things come early (Yazan 2026-12-06): pods from level 11, frozen crystals 19, crates 27, goo 35, countdown
  // meteors 50, wormholes 65
  else if (i < 18) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(16 + (i - 10) * 0.5) }], pods: 2 });
  else if (i < 26) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(14 + (i - 18) * 0.5) }], ice });
  else if (i < 30) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(16 + (i - 26) * 0.5) }], crates });
  else if (i < 34) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(14 + (i - 10) * 0.45) }, { kind: 'color', c: c2, n: k(12 + (i - 10) * 0.4) }] });
  else if (i < 42) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(14 + (i - 34) * 0.5) }], goo });
  else if (i < 49) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(20 + (i - 40) * 0.3) }], pods: 2 + (tier === 2 ? 1 : 0) });
  else if (i < 57) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(16 + (i - 49) * 0.4) }], counts: counts(3) });
  else if (i < 64) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(20 + (i - 57) * 0.3) }], ...(i % 2 ? { ice } : { crates }) });
  else if (i < 72) spec = make({ seed, colors, mask: MASKS[wormMask], worms: WORMS[wormMask], goals: [{ kind: 'color', c: c1, n: k(20 + (i - 64) * 0.4) }], pods: i % 2 ? 2 : undefined });
  else if (i < 80) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: k(20 + (i - 60) * 0.3) }], ...(i % 2 ? { ice } : { goo }) });
  else {
    const kind = i % 9;
    const n1 = k(26 + grow * 20);
    const n2 = k(22 + grow * 16);
    const wm = MASKS[wormMask], ww = WORMS[wormMask];
    const ice2 = ICE[(i >> 1) % ICE.length], cr2 = CRATES[(i >> 1) % CRATES.length], goo2 = GOO[(i >> 1) % GOO.length];
    if (kind === 0) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n1 }, { kind: 'color', c: c2, n: n2 }] });
    else if (kind === 1) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], ice: ice2 });
    else if (kind === 2) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], crates: cr2 });
    else if (kind === 3) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], pods: 2 + (grow > 0.5 ? 1 : 0) });
    else if (kind === 4) spec = make({ seed, colors, mask, goals: [], ice: ICE[(i >> 2) % ICE.length], crates: CRATES[(i >> 2) % CRATES.length] });
    else if (kind === 5) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], goo: goo2, ...(tier === 2 ? { crates: cr2 } : {}) });
    else if (kind === 6) spec = make({ seed, colors, mask, goals: [{ kind: 'color', c: c1, n: n2 }], counts: counts(tier === 2 ? 5 : 4), ...(tier === 2 ? { ice: ice2 } : {}) });
    else if (kind === 7) spec = make({ seed, colors, mask: wm, worms: ww, goals: [{ kind: 'color', c: c1, n: n2 }], pods: 2, ...(tier === 2 ? { goo: goo2 } : {}) });
    else spec = make({ seed, colors, mask: wm, worms: ww, goals: [{ kind: 'color', c: c1, n: n2 }, { kind: 'color', c: c2, n: n2 }], crates: cr2, counts: tier === 2 ? counts(3) : undefined });
  }
  // a board the average player found too long gets smaller colour goals (make-levels.ts)
  const sc = DATA.scale?.[i] ?? 1;
  if (sc !== 1) spec = { ...spec, goals: spec.goals.map((g) => (g.kind === 'color' ? { ...g, n: Math.max(8, Math.round(g.n * sc)) } : g)) };
  const moves = DATA.moves[i] ?? 25;
  return { number: index + 1, n: Math.min(9, 1 + Math.floor(i / 55)), faces: [], spec, moves, free: true, hard: tier === 2 };
}

/** a board of difficulty n (1..9) for the rival modes; `salt` = fresh pieces each round */
export function boardOfSize(n: number, salt: number, hard = 0): CrystalLevel {
  const m = Math.max(1, Math.min(9, Math.round(n)));
  const seed = hash(m * 1000 + 31, salt);
  // hard (more of them in higher leagues): bigger goals plus goo or wormholes (never countdown meteors in a match)
  const h = (seed % 1000) / 1000 < hard;
  const spec = matchSpec(m, seed, h);
  return { number: m, n: m, faces: [], spec, moves: (h ? DATA.matchHard?.[m] : DATA.match[m]) ?? DATA.match[m] ?? 25, hard: h };
}
/** the recipe of each match difficulty (tools/crystal-rush/make-levels.ts reads it too) */
export function matchSpec(m: number, seed: number, hard = false): BoardSpec {
  const spec = matchBase(m, seed);
  if (!hard) return spec;
  const goals = spec.goals.map((g) => (g.kind === 'color' ? { ...g, n: Math.round(g.n * 1.15) } : g));
  if (seed % 2 && !spec.mask) {
    const goo = GOO[(seed >> 3) % GOO.length];
    const g2 = make({ seed, colors: spec.colors, goals: [], goo, ice: spec.ice, crates: spec.crates });
    return { ...spec, goo: g2.goo, goals: [...goals, ...g2.goals.filter((g) => g.kind === 'goo')] };
  }
  const wm = WORM_MASKS[(seed >> 3) % WORM_MASKS.length];
  const g2 = make({ seed, colors: spec.colors, mask: MASKS[wm], worms: WORMS[wm], goals: goals.filter((g) => g.kind === 'color'), ice: spec.ice, crates: spec.crates, pods: spec.pods?.total });
  return g2;
}
function matchBase(m: number, seed: number): BoardSpec {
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
