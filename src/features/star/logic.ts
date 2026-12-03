import { nbrs } from './levels';

/**
 * Star Links rule solver (same rules as tools/star-links/solver.py, which made and checked every level). It finds
 * each tile's trail the way a person would, with no guessing. Used by the Scan helper (the next forced piece and its
 * rule) and by the rival adapter (the steps a person takes, profile.ts).
 *
 * The rules ("a trail never runs beside itself": a face touches exactly 1 tile of its trail, a trail tile exactly 2):
 * - only:   a trail end has one free tile next to it, or a free tile can only be one colour
 * - full:   a tile needs N more same-colour neighbours and has exactly N free ones
 * - square: a trail never folds into a 2x2 block
 * - reach:  only one colour can still reach this tile
 * - cut:    this tile is the only way for a colour to join its two faces
 * - try:    if this tile took that colour, the easier rules would soon break the board, so it can't
 */
export type Rule = 'only' | 'full' | 'square' | 'reach' | 'cut' | 'try';
export type SolveStep = { rule: Rule; cells: [number, number][] };

/** How much thinking each rule takes (1 = an easy forced move). Same as solver.py's W. */
export const RULE_W: Record<Rule, number> = { only: 0.5, full: 0.7, square: 1.2, reach: 1.6, cut: 2.2, try: 3 };

const bit = (k: number) => 1 << k;
const one = (m: number) => m !== 0 && (m & (m - 1)) === 0;
const low = (m: number) => 31 - Math.clz32(m & -m);
class Stuck extends Error {}

const pop = (m: number) => { let c = 0; for (let x = m; x; x &= x - 1) c++; return c; };

/**
 * Solves from `start` (tile -> trail already known). Returns the steps in order and whether every tile was found.
 * `maxSteps` stops early (Scan only needs the first useful ones). `broke` = the board can't be finished from here
 * (used by the "try" rule, which runs the easier rules from a guess and drops the guess if it breaks).
 */
export function solveSteps(
  n: number,
  ends: [number, number][],
  start?: Map<number, number>,
  maxSteps = 100000,
  opt: { dom?: number[]; noTry?: boolean; lite?: boolean } = {},
): { steps: SolveStep[]; done: boolean; grid: number[]; broke: boolean } {
  const N = n * n;
  const K = ends.length;
  const all = (1 << K) - 1;
  const ep = new Map<number, number>();
  ends.forEach(([a, b], k) => { ep.set(a, k); ep.set(b, k); });
  const dom = opt.dom ? opt.dom.slice() : new Array<number>(N).fill(all);
  for (const [i, k] of ep) dom[i] = bit(k);
  if (start) for (const [i, k] of start) if (dom[i] & bit(k)) dom[i] = bit(k);
  const NB = Array.from({ length: N }, (_, i) => nbrs(n, i));
  const need = Array.from({ length: N }, (_, i) => (ep.has(i) ? 1 : 2));
  const steps: SolveStep[] = [];

  const fix = (i: number, k: number, batch: [number, number][]) => {
    if (!(dom[i] & bit(k))) throw new Stuck();
    if (!one(dom[i])) { dom[i] = bit(k); batch.push([i, k]); }
  };
  const remove = (i: number, k: number) => {
    if (dom[i] & bit(k)) {
      dom[i] &= ~bit(k);
      if (!dom[i]) throw new Stuck();
      return true;
    }
    return false;
  };
  const isK = (j: number, k: number) => dom[j] === bit(k);

  const degreePass = () => {
    let changed = false;
    for (let i = 0; i < N; i++) {
      if (!one(dom[i])) continue;
      const k = low(dom[i]);
      const known = NB[i].filter((j) => isK(j, k));
      const maybe = NB[i].filter((j) => !one(dom[j]) && dom[j] & bit(k));
      if (known.length > need[i]) throw new Stuck();
      if (known.length === need[i] && maybe.length) {
        for (const j of maybe) remove(j, k);
        changed = true;
      } else if (maybe.length && known.length + maybe.length === need[i]) {
        const batch: [number, number][] = [];
        for (const j of maybe) fix(j, k, batch);
        steps.push({ rule: maybe.length === 1 && !known.length ? 'only' : 'full', cells: batch });
        return true;
      } else if (known.length + maybe.length < need[i]) throw new Stuck();
    }
    // an open tile: colour k is possible only if 2 neighbours can carry k and none of them is already full
    for (let i = 0; i < N; i++) {
      if (one(dom[i])) continue;
      for (let k = 0; k < K; k++) {
        if (one(dom[i])) break;
        if (!(dom[i] & bit(k))) continue;
        const cnt = NB[i].filter((j) => dom[j] & bit(k)).length;
        const full = NB[i].some((j) => isK(j, k) && NB[j].filter((x) => x !== i && isK(x, k)).length >= need[j]);
        if (cnt < 2 || full) { remove(i, k); changed = true; }
      }
      if (one(dom[i])) { steps.push({ rule: 'only', cells: [[i, low(dom[i])]] }); return true; }
    }
    return changed;
  };

  const squarePass = () => {
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const q = [r * n + c, r * n + c + 1, (r + 1) * n + c, (r + 1) * n + c + 1];
        for (let k = 0; k < K; k++) {
          if (q.filter((i) => isK(i, k)).length !== 3) continue;
          for (const i of q) {
            if (!one(dom[i]) && remove(i, k)) {
              if (one(dom[i])) steps.push({ rule: 'square', cells: [[i, low(dom[i])]] });
              return true;
            }
          }
        }
      }
    }
    return false;
  };

  const comp = (k: number, skip = -1) => {
    const [a] = ends[k];
    const seen = new Uint8Array(N);
    seen[a] = 1;
    const st = [a];
    while (st.length) {
      const i = st.pop() as number;
      for (const j of NB[i]) if (j !== skip && !seen[j] && dom[j] & bit(k)) { seen[j] = 1; st.push(j); }
    }
    return seen;
  };

  const reachPass = () => {
    let changed = false;
    for (let k = 0; k < K; k++) {
      const s = comp(k);
      if (!s[ends[k][1]]) throw new Stuck();
      for (let i = 0; i < N; i++) {
        if (!one(dom[i]) && dom[i] & bit(k) && !s[i]) {
          remove(i, k);
          changed = true;
          if (one(dom[i])) { steps.push({ rule: 'reach', cells: [[i, low(dom[i])]] }); return true; }
        }
      }
    }
    return changed;
  };

  const cutPass = () => {
    for (let k = 0; k < K; k++) {
      for (let i = 0; i < N; i++) {
        if (!one(dom[i]) && dom[i] & bit(k) && !comp(k, i)[ends[k][1]]) {
          const batch: [number, number][] = [];
          fix(i, k, batch);
          steps.push({ rule: 'cut', cells: batch });
          return true;
        }
      }
    }
    return false;
  };

  // a guess that breaks the board (the easier rules only) is ruled out; tiles with the fewest colours are tried first.
  // A guess that held up is not tried again until a few more tiles are known (it would most likely hold up again).
  const tried = new Map<number, number>();
  const tryPass = () => {
    let decided = 0;
    for (let i = 0; i < N; i++) if (one(dom[i])) decided++;
    const open: number[] = [];
    for (let i = 0; i < N; i++) if (!one(dom[i])) open.push(i);
    open.sort((a, b) => pop(dom[a]) - pop(dom[b]));
    for (const i of open) {
      for (let k = 0; k < K; k++) {
        if (!(dom[i] & bit(k))) continue;
        const key = i * 32 + k;
        const at = tried.get(key);
        if (at !== undefined && decided - at < 4) continue;
        tried.set(key, decided);
        const d2 = dom.slice();
        d2[i] = bit(k);
        if (solveSteps(n, ends, undefined, 100000, { dom: d2, noTry: true, lite: true }).broke) {
          remove(i, k);
          if (one(dom[i])) steps.push({ rule: 'try', cells: [[i, low(dom[i])]] });
          return true;
        }
      }
    }
    return false;
  };

  // every tile found is reported once, in the step that found it (a pass that only rules colours out can still pin
  // a tile down: that tile goes into a step of that pass's rule)
  const told = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (one(dom[i])) told[i] = 1;
  const sweep = (rule: Rule, before: number) => {
    const extra: [number, number][] = [];
    for (let i = 0; i < N; i++) if (!told[i] && one(dom[i])) { told[i] = 1; extra.push([i, low(dom[i])]); }
    if (!extra.length) return;
    // tiles the pass already put in its own step are told there
    if (steps.length > before) {
      const last = steps[steps.length - 1];
      const have = new Set(last.cells.map(([i]) => i));
      const more = extra.filter(([i]) => !have.has(i));
      if (more.length) steps.push({ rule, cells: more });
    } else steps.push({ rule, cells: extra });
  };
  // a guess is checked with the quick rules only, and not for long: a break shows up within a few steps or not at all
  const passes: [Rule, () => boolean][] = opt.lite ? [['full', degreePass], ['square', squarePass], ['reach', reachPass]] : [['full', degreePass], ['square', squarePass], ['reach', reachPass], ['cut', cutPass]];
  if (!opt.noTry) passes.push(['try', tryPass]);
  let done = false;
  let broke = false;
  try {
    for (let guard = 0, cap = opt.lite ? 40 : 20000; guard < cap && steps.length < maxSteps; guard++) {
      if (dom.every(one)) { done = true; break; }
      let moved = false;
      for (const [rule, pass] of passes) {
        const before = steps.length;
        if (pass()) {
          // cells a step already holds are marked told before the sweep
          for (let j = before; j < steps.length; j++) for (const [i] of steps[j].cells) told[i] = 1;
          sweep(rule === 'full' ? 'only' : rule, steps.length);
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }
    if (dom.every(one)) done = true;
  } catch (e) {
    if (!(e instanceof Stuck)) throw e;
    broke = true;
  }
  return { steps, done, grid: dom.map((m) => (one(m) ? low(m) : -1)), broke };
}
