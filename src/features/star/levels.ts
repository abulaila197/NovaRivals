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
  /** Free play's new things (Yazan 2026-12-13). Bridges (from level 25): tiles one trail crosses each way */
  bridges?: number[];
  /** walls (from level 40) between two tiles side by side: no trail goes through */
  walls?: [number, number][];
  /** wrap (from level 70): pairs of edge tiles linked round the board's side */
  wraps?: [number, number][];
};
export const BRIDGES_FROM = 25;
export const WALLS_FROM = 40;
export const WRAP_FROM = 70;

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
export function parseLevel(raw: string, number: number, seed: number, t = 0, firstFaces?: CharId[], bridgesRaw?: number[]): StarLevel {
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
  // bridges (tools/star-links/bridges.py): the two trails whose faces sit across the bridge join over it
  const bridges: number[] = [];
  for (const T0 of bridgesRaw ?? []) {
    const T = turn(n, T0, t);
    const joined = bridgeJoin(n, paths, T);
    if (!joined) continue;
    paths.splice(0, paths.length, ...joined);
    bridges.push(T);
  }
  if (bridges.length) {
    ends.splice(0, ends.length, ...paths.map((p) => [p[0], p[p.length - 1]] as [number, number]));
    paths.forEach((p, k) => { for (const c of p) if (!bridges.includes(c)) sol[c] = k; });
    // a bridge tile's answer is the trail that goes down through it
    for (const T of bridges) sol[T] = paths.findIndex((p) => { const i = p.indexOf(T); return i > 0 && Math.abs(p[i - 1] - T) === n; });
    order = undefined; // the rule solver's order was made for the board without bridges
  }
  const K2 = paths.length;
  const r = rng(seed);
  const rest = shuffle(CAST.filter((c) => !firstFaces?.includes(c)), r);
  const faces = [...(firstFaces ?? []), ...rest].slice(0, K2);
  return { number, n, sol, ends, paths, faces, colors: faces.map((f) => CHAR_COLOR[f]), order, hard: grade === 'H', ...(bridges.length ? { bridges } : {}) };
}

/**
 * A bridge at T: the trail through T goes straight on; the faces on the two tiles across T (the other way) belong to
 * two other trails, which join over the bridge into one. Null when that is not the case.
 */
function bridgeJoin(n: number, paths: number[][], T: number): number[][] | null {
  const A = paths.findIndex((p) => p.includes(T));
  const p = paths[A];
  const i = p?.indexOf(T) ?? -1;
  if (i <= 0 || i >= p.length - 1 || p[i - 1] + p[i + 1] !== 2 * T) return null;
  const down = Math.abs(p[i - 1] - p[i + 1]) === 2 * n;
  const [P, Q] = down ? [T - 1, T + 1] : [T - n, T + n];
  const B = paths.findIndex((q) => q[0] === P || q[q.length - 1] === P);
  const C = paths.findIndex((q) => q[0] === Q || q[q.length - 1] === Q);
  if (B < 0 || C < 0 || B === C || B === A || C === A) return null;
  const pb = paths[B][paths[B].length - 1] === P ? paths[B] : [...paths[B]].reverse();
  const pc = paths[C][0] === Q ? paths[C] : [...paths[C]].reverse();
  const joined = [...pb, T, ...pc];
  const out = paths.filter((_, k) => k !== B && k !== C).map((q) => [...q]);
  out.push(joined);
  // trails are kept in order of their first face, like a parsed board
  out.sort((x, y) => Math.min(x[0], x[x.length - 1]) - Math.min(y[0], y[y.length - 1]));
  return out.map((q) => (q[0] <= q[q.length - 1] ? q : [...q].reverse()));
}

/**
 * Walls and wrap for Free play (Yazan 2026-12-13). Both keep the board's one answer:
 * - a wall only ever goes between two tiles the answer does not step between (it takes ways away, never adds one);
 * - wrap turns the board round sideways (columns moved over by s). The answer's steps across the cut become steps round
 *   the side (wrap), and a wall goes down the whole line where the old left and right edges now meet, so no new way
 *   is added. Only the rows the answer goes round get a wrap (and one more, an old step, as a decoy).
 */
function wrapBoard(lv: StarLevel, r: () => number): StarLevel {
  const { n } = lv;
  const step = new Set<string>();
  lv.paths.forEach((p) => { for (let i = 1; i < p.length; i++) step.add(`${Math.min(p[i - 1], p[i])},${Math.max(p[i - 1], p[i])}`); });
  const across = (s: number) => Array.from({ length: n }, (_, row) => row).filter((row) => step.has(`${row * n + s - 1},${row * n + s}`));
  // the cut with the most answer steps across it (2..n-2 from the left), a random one of the best
  const cuts = Array.from({ length: n - 3 }, (_, j) => j + 2).map((s) => ({ s, rows: across(s) })).filter((x) => x.rows.length);
  if (!cuts.length) return lv;
  const best = Math.max(...cuts.map((x) => x.rows.length));
  const top = cuts.filter((x) => x.rows.length >= Math.max(1, best - 1));
  const { s, rows } = top[Math.floor(r() * top.length)];
  const move = (i: number) => Math.floor(i / n) * n + ((i % n) - s + n) % n;
  const sol = new Array<number>(n * n);
  lv.sol.forEach((v, i) => { sol[move(i)] = v; });
  const order = lv.order ? { step: new Array<number>(n * n), rule: new Array<Rule | null>(n * n) } : undefined;
  if (order && lv.order) lv.order.step.forEach((v, i) => { order.step[move(i)] = v; order.rule[move(i)] = lv.order!.rule[i]; });
  const paths = lv.paths.map((p) => p.map(move));
  const ends = lv.ends.map(([a, b]) => [move(a), move(b)] as [number, number]);
  // the old outer edges (old column n-1 | old column 0) now meet inside: a wall down that whole line
  const seam = n - 1 - s;
  const walls: [number, number][] = Array.from({ length: n }, (_, row) => [row * n + seam, row * n + seam + 1]);
  const others = Array.from({ length: n }, (_, row) => row).filter((row) => !rows.includes(row));
  const decoy = others.length ? [others[Math.floor(r() * others.length)]] : [];
  const wraps = [...rows, ...decoy].sort((a, b) => a - b).map((row) => [row * n + n - 1, row * n] as [number, number]);
  return { ...lv, sol, order, paths, ends, walls, wraps };
}

/** a few walls between tiles the answer never steps between (more on bigger boards) */
function addWalls(lv: StarLevel, r: () => number): StarLevel {
  const { n } = lv;
  const step = new Set<string>();
  lv.paths.forEach((p) => { for (let i = 1; i < p.length; i++) step.add(`${Math.min(p[i - 1], p[i])},${Math.max(p[i - 1], p[i])}`); });
  const have = new Set((lv.walls ?? []).map(([a, b]) => `${a},${b}`));
  const bridge = new Set(lv.bridges ?? []);
  const free: [number, number][] = [];
  for (let i = 0; i < n * n; i++) {
    for (const j of [i + 1, i + n]) {
      if ((j === i + 1 && i % n === n - 1) || j >= n * n) continue;
      const key = `${i},${j}`;
      if (!step.has(key) && !have.has(key) && !bridge.has(i) && !bridge.has(j)) free.push([i, j]);
    }
  }
  const want = Math.round(n * 0.9);
  const walls = [...(lv.walls ?? [])];
  const used = new Set<number>();
  for (const w of shuffle(free, r)) {
    if (walls.length - (lv.walls?.length ?? 0) >= want) break;
    // spread out: no two new walls on the same tile
    if (used.has(w[0]) || used.has(w[1])) continue;
    used.add(w[0]); used.add(w[1]);
    walls.push(w);
  }
  return { ...lv, walls };
}

const BRIDGES: Record<string, number[]> = require('../../../assets/levels/star-links-bridges.json');

/** Tiles each tile links to: up/down/left/right, minus walls, plus wrap. Kept per level. */
const adjCache = new WeakMap<StarLevel, number[][]>();
export function adjOf(lv: StarLevel): number[][] {
  const hit = adjCache.get(lv);
  if (hit) return hit;
  const { n } = lv;
  const wall = new Set((lv.walls ?? []).map(([a, b]) => `${Math.min(a, b)},${Math.max(a, b)}`));
  const adj = Array.from({ length: n * n }, (_, i) => nbrs(n, i).filter((j) => !wall.has(`${Math.min(i, j)},${Math.max(i, j)}`)));
  for (const [a, b] of lv.wraps ?? []) { adj[a].push(b); adj[b].push(a); }
  adjCache.set(lv, adj);
  return adj;
}
/** a step from a to b goes across (left/right, also round the side) */
export const isAcross = (n: number, a: number, b: number) => Math.floor(a / n) === Math.floor(b / n);

/**
 * Level by its 0-based index. Free play never ends: after the 500 boards the list starts again, each round turned or
 * flipped a different way and with new faces (and so new colours), so it never looks the same (Yazan 2026-11-28).
 */
export function getLevel(index: number): StarLevel {
  // past the 500: no teaching boards and no small easy ones (7x7 and under) come round again (games/loop.ts)
  const { i, round } = loopOf('star-links', index, LEVEL_COUNT, (j) => Math.round(Math.sqrt(RAW[j].split(' ')[0].length)) <= 7 && RAW[j].split(' ')[2] !== 'H');
  const number = index + 1;
  // Free play only: rival boards keep the plain rules (the rival times were measured on them)
  let lv = parseLevel(RAW[i], number, index * 7919 + 23, round % 8, undefined, number >= BRIDGES_FROM ? BRIDGES[String(i)] : undefined);
  const r = rng(index * 104729 + 7);
  if (number >= WRAP_FROM && !lv.bridges && r() < 0.45) lv = wrapBoard(lv, r);
  if (number >= WALLS_FROM && r() < 0.55) lv = addWalls(lv, r);
  return lv;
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
