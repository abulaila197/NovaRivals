import { CAP, type Pour, type Tube } from './levels';

/**
 * Fuel Up rules (Yazan 2026-12-02, the colour-pour mechanic): tap a capsule, then another. The top colour (all its
 * layers of that colour in a row) pours onto the same colour or into an empty capsule, as much as fits. A board is
 * done when every capsule is empty or full of one colour.
 */
export type Tubes = Tube[];

export const topOf = (t: Tube): { c: number; k: number } | null => {
  if (!t.length) return null;
  const c = t[t.length - 1];
  let k = 1;
  while (k < t.length && t[t.length - 1 - k] === c) k++;
  return { c, k };
};
export const isFull = (t: Tube) => t.length === CAP && t.every((x) => x === t[0]);
export const isSolved = (ts: Tubes) => ts.every((t) => !t.length || isFull(t));

/** How many layers pour from a to b (0 = this pour is not allowed). */
export function pourAmount(ts: Tubes, a: number, b: number) {
  if (a === b) return 0;
  const from = topOf(ts[a]);
  if (!from || isFull(ts[a])) return 0;
  const to = ts[b];
  if (to.length >= CAP) return 0;
  if (to.length && to[to.length - 1] !== from.c) return 0;
  return Math.min(from.k, CAP - to.length);
}

export function pour(ts: Tubes, a: number, b: number): Tubes {
  const m = pourAmount(ts, a, b);
  if (!m) return ts;
  const next = ts.map((t) => [...t]);
  const moved = next[a].splice(next[a].length - m, m);
  next[b].push(...moved);
  return next;
}

/** colours with a full capsule */
export const fullColours = (ts: Tubes) => ts.filter(isFull).map((t) => t[0]);

/** colour runs on the board (layers of one colour in a row); a solved board has one per colour */
export function runCount(ts: Tubes) {
  let r = 0;
  for (const t of ts) for (let i = 0; i < t.length; i++) if (i === 0 || t[i - 1] !== t[i]) r++;
  return r;
}
/** lower bound of pours left: every colour ends as one run */
const runsLeft = (ts: Tubes, n: number) => runCount(ts) - n;
/** any pour possible at all (a board with none and not solved is stuck) */
export function canPour(ts: Tubes) {
  for (let a = 0; a < ts.length; a++) for (let b = 0; b < ts.length; b++) if (pourAmount(ts, a, b)) return true;
  return false;
}
const keyOf = (ts: Tubes) => ts.map((t) => t.join('')).join('|');

function moves(ts: Tubes): Pour[] {
  const out: Pour[] = [];
  for (let a = 0; a < ts.length; a++) {
    const from = topOf(ts[a]);
    if (!from || isFull(ts[a])) continue;
    const uniform = from.k === ts[a].length;
    let triedEmpty = false;
    for (let b = 0; b < ts.length; b++) {
      if (!pourAmount(ts, a, b)) continue;
      if (!ts[b].length) {
        // one colour into an empty capsule changes nothing; one empty target is enough
        if (uniform || triedEmpty) continue;
        triedEmpty = true;
      }
      out.push([a, b]);
    }
  }
  return out;
}

/**
 * A short way to finish from here (weighted A*, capped so it stays quick on a phone). Used by Reveal and the Co-op
 * teammate when the player has left the made solution. null = no way found (the player has to undo).
 */
export function solveFrom(start: Tubes, n: number, limit = 60000): Pour[] | null {
  for (const w of [1.6, 3]) {
    const g = new Map<string, number>();
    const parent = new Map<string, { from: string; p: Pour } | null>();
    const states = new Map<string, Tubes>();
    const k0 = keyOf(start);
    g.set(k0, 0);
    parent.set(k0, null);
    states.set(k0, start);
    // a small binary heap on f
    const heap: [number, number, string][] = [[w * runsLeft(start, n), 0, k0]];
    const push = (x: [number, number, string]) => {
      heap.push(x);
      let i = heap.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const popMin = () => {
      const top = heap[0];
      const last = heap.pop() as [number, number, string];
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    const closed = new Set<string>();
    let seen = 0;
    while (heap.length) {
      const [, gg, key] = popMin();
      if (closed.has(key)) continue;
      closed.add(key);
      const st = states.get(key) as Tubes;
      if (isSolved(st)) {
        const path: Pour[] = [];
        let kk = key;
        for (let p = parent.get(kk); p; p = parent.get(kk)) { path.push(p.p); kk = p.from; }
        return path.reverse();
      }
      if (++seen > limit) break;
      for (const [a, b] of moves(st)) {
        const ns = pour(st, a, b);
        const nk = keyOf(ns);
        if (gg + 1 < (g.get(nk) ?? Infinity)) {
          g.set(nk, gg + 1);
          parent.set(nk, { from: key, p: [a, b] });
          states.set(nk, ns);
          push([gg + 1 + w * runsLeft(ns, n), gg + 1, nk]);
        }
      }
    }
  }
  return null;
}

/** Free pours on a board (Yazan 2026-12-02): the made solution + 25%, rounded up. Every pour after these costs a heart. */
export const freePours = (best: number) => Math.ceil(best * 1.25);
