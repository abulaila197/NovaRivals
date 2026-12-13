import type { CharId } from '@/features/characters/data';
import type { Rule } from './logic';

/**
 * 500 Star Links boards made offline (tools/star-links/): sizes 7x7 to 15x15 in a mixed order (Yazan 2026-11-28).
 * Each one was solved by the rule solver with no guessing, checked by a SAT solver to have exactly one answer, and no
 * board repeats even when turned or flipped. Each entry is "<answer> <order> <H|N>": the answer has one letter per tile
 * (a = trail 0, b = trail 1, ...), row by row; the order has 3 characters per tile, the rule that finds it and the
 * solver step it is found at (base 36), so the app never runs the solver on a level. H = a hard board (Yazan
 * 2026-12-06: too easy): fewer, longer trails that wind round each other (tools/star-links/run_hard.sh + js/build2.ts);
 * levels 1-15 teach, then about 60% are hard.
 */
import { loopOf } from '@/features/games/loop';
const RAW: string[] = require('../../../assets/levels/star-links.json');
export const LEVEL_COUNT = RAW.length;

/**
 * Each character's own trail colour (Yazan 2026-11-28: picked so it never clashes with the face). The inside of the
 * face circle is a light shade of it (INNER).
 */
export const CHAR_COLOR: Record<CharId, string> = {
  argo: '#F2C230', bibo: '#3FA65A', bloop: '#F28DB2', bulwark: '#E5484D', cortex: '#9BCB3C',
  ember: '#4FB3E8', halo: '#3E6FD8', kit: '#1FA59A', linky: '#8E5BD6', nimbus: '#F28A2E',
  pixel: '#9E3B4E', sovereign: '#7ED6C4', sprocket: '#C94FB0', vex: '#A9713D', zenith: '#F5B38A',
};
/** a colour mixed with white (0 = the colour, 1 = white) */
export function lighten(hex: string, a: number) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${v.map((x) => Math.round(x + (255 - x) * a).toString(16).padStart(2, '0')).join('')}`;
}
export const inner = (hex: string) => lighten(hex, 0.55);

const CAST: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];

export type StarLevel = {
  /** 1-based level number the player sees (never resets) */
  number: number;
  n: number;
  /** the answer: trail of each tile (index r * n + c) */
  sol: number[];
  /** each trail's two faces (tile indexes) and its tiles in order from the first face to the second */
  ends: [number, number][];
  paths: number[][];
  /** each trail's character and colour */
  faces: CharId[];
  colors: string[];
  /** a hard board (fewer, longer trails) */
  hard?: boolean;
  /** per tile: the rule solver's step that finds it (0 = a face) and that step's rule; missing on hand-made boards */
  order?: { step: number[]; rule: (Rule | null)[] };
};

const RULE_OF: Record<string, Rule> = { o: 'only', f: 'full', s: 'square', r: 'reach', c: 'cut', t: 'try' };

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
export const nbrs = (n: number, i: number) => {
  const r = Math.floor(i / n);
  const c = i % n;
  const out: number[] = [];
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  return out;
};

/** Turns/flips a tile index: 8 ways (0 = as made). */
function turn(n: number, i: number, t: number) {
  let y = Math.floor(i / n);
  let x = i % n;
  for (let j = 0; j < t % 4; j++) [y, x] = [x, n - 1 - y];
  if (t >= 4) x = n - 1 - x;
  return y * n + x;
}

/** Builds a level from its answer string: trails walked from one face to the other, faces and colours by `seed`. */
export function parseLevel(raw: string, number: number, seed: number, t = 0, firstFaces?: CharId[]): StarLevel {
  const [ans, ord, grade] = raw.split(' ');
  const n = Math.round(Math.sqrt(ans.length));
  const sol = new Array<number>(n * n);
  for (let i = 0; i < ans.length; i++) sol[turn(n, i, t)] = ans.charCodeAt(i) - 97;
  let order: StarLevel['order'];
  if (ord) {
    order = { step: new Array<number>(n * n), rule: new Array<Rule | null>(n * n) };
    for (let i = 0; i < n * n; i++) {
      const at = turn(n, i, t);
      order.rule[at] = RULE_OF[ord[i * 3]] ?? null;
      order.step[at] = parseInt(ord.slice(i * 3 + 1, i * 3 + 3), 36);
    }
  }
  const K = Math.max(...sol) + 1;
  const ends: [number, number][] = [];
  const paths: number[][] = [];
  for (let k = 0; k < K; k++) {
    const cells = sol.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0);
    const tips = cells.filter((i) => nbrs(n, i).filter((j) => sol[j] === k).length === 1);
    const a = Math.min(tips[0], tips[1]);
    const b = Math.max(tips[0], tips[1]);
    const path = [a];
    let prev = -1;
    let cur = a;
    while (cur !== b) {
      const next = nbrs(n, cur).find((j) => sol[j] === k && j !== prev) as number;
      prev = cur;
      cur = next;
      path.push(cur);
    }
    ends.push([a, b]);
    paths.push(path);
  }
  const r = rng(seed);
  const rest = shuffle(CAST.filter((c) => !firstFaces?.includes(c)), r);
  const faces = [...(firstFaces ?? []), ...rest].slice(0, K);
  return { number, n, sol, ends, paths, faces, colors: faces.map((f) => CHAR_COLOR[f]), order, hard: grade === 'H' };
}

/**
 * Level by its 0-based index. Free play never ends: after the 500 boards the list starts again, each round turned or
 * flipped a different way and with new faces (and so new colours), so it never looks the same (Yazan 2026-11-28).
 */
export function getLevel(index: number): StarLevel {
  // past the 500: no teaching boards and no small easy ones (7x7 and under) come round again (games/loop.ts)
  const { i, round } = loopOf('star-links', index, LEVEL_COUNT, (j) => Math.round(Math.sqrt(RAW[j].split(' ')[0].length)) <= 7 && RAW[j].split(' ')[2] !== 'H');
  return parseLevel(RAW[i], index + 1, index * 7919 + 23, round % 8);
}
/** board i as a turned + recoloured copy (round 1..7), for rival games */
const copyOf = (i: number, round: number) => parseLevel(RAW[i], i + LEVEL_COUNT * round + 1, (i + LEVEL_COUNT * round) * 7919 + 23, round % 8);

/** Boards for rival games: picked from the 500 by size (hard or normal: more hard ones in higher leagues), as a turned
 * copy with fresh faces. */
const bySize: Record<number, { hard: number[]; normal: number[] }> = {};
RAW.forEach((g, i) => { const b = (bySize[Math.round(Math.sqrt(g.split(' ')[0].length))] ??= { hard: [], normal: [] }); (g.split(' ')[2] === 'H' ? b.hard : b.normal).push(i); });
export function boardOfSize(n: number, salt: number, hard?: number): StarLevel {
  const b = bySize[n] ?? bySize[7];
  const want = hard === undefined ? null : Math.random() < hard;
  const all = [...b.hard, ...b.normal];
  const list = want === null ? all : (want ? b.hard : b.normal).length ? (want ? b.hard : b.normal) : all;
  const i = list[Math.abs(Math.floor(salt * 7919 + Date.now() / 1000)) % list.length];
  return copyOf(i, 1 + (Math.abs(Math.floor(salt)) % 7));
}
