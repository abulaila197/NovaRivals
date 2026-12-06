/**
 * Power Grid's rules (game 7, Yazan 2026-12-02: the pipe turn puzzle). A square board of tiles; each tile carries
 * pipe ends on some of its 4 sides (bits N=1, E=2, S=4, W=8). A tap turns a tile 90 degrees clockwise. The Nova core
 * sends power along joined pipes; a dead-end tile is a crew pod. The board is done when every tile has power and no
 * pipe end points at nothing. Special tiles (from level 12): a rock (no pipes, never turns), a bridge (one line N-S and
 * one line W-E that cross without joining, never turns). From level 35 some boards wrap: a pipe leaving one edge comes
 * back in on the other side. Shared by the app and the level maker (tools/pipe-turn), so no React here.
 */
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const opp = (d: number) => (d + 2) % 4;

/** a mask turned k quarter turns clockwise */
export const rot = (m: number, k: number) => {
  k = ((k % 4) + 4) % 4;
  return ((m << k) | (m >> (4 - k))) & 15;
};
/** quarter turns that change the look of a mask before it repeats (a straight repeats after 2, a cross after 1) */
export const period = (m: number) => (rot(m, 1) === m ? 1 : rot(m, 2) === m ? 2 : 4);
export const bits = (m: number) => ((m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1));

export type Kind = 'pipe' | 'rock' | 'bridge';
export type Grid = {
  n: number;
  wrap: boolean;
  /** solved masks (rock 0, bridge 15) */
  sol: number[];
  kind: Kind[];
  src: number;
};

/** the neighbour of cell i in direction d, or -1 (off the board without wrap) */
export function nb(g: { n: number; wrap: boolean }, i: number, d: number) {
  const n = g.n;
  let x = (i % n) + DX[d];
  let y = Math.floor(i / n) + DY[d];
  if (g.wrap) { x = (x + n) % n; y = (y + n) % n; } else if (x < 0 || y < 0 || x >= n || y >= n) return -1;
  return y * n + x;
}

/** the mask a tile shows now: its solved mask turned by its turns (o = 0 is solved) */
export const maskNow = (g: Grid, o: number[], i: number) => (g.kind[i] === 'pipe' ? rot(g.sol[i], o[i]) : g.sol[i]);
/** is tile i in its solved look (straights and crosses look solved at more than one turn) */
export const isRight = (g: Grid, o: number[], i: number) => g.kind[i] !== 'pipe' || rot(g.sol[i], o[i]) === g.sol[i];

/**
 * Power from the core. Returns which tiles have power; a bridge has two lines: `bridgeV` / `bridgeH` say which of
 * them has power (a bridge counts as powered when both do).
 */
export function powerOf(g: Grid, o: number[]) {
  const N = g.n * g.n;
  const on = new Uint8Array(N);
  const bv = new Uint8Array(N);
  const bh = new Uint8Array(N);
  const q: [number, number][] = [];
  on[g.src] = 1;
  q.push([g.src, -1]);
  while (q.length) {
    const [c, from] = q.shift()!;
    let out: number;
    if (g.kind[c] === 'bridge') out = from === 0 || from === 2 ? 5 : 10;
    else out = maskNow(g, o, c);
    for (let d = 0; d < 4; d++) {
      if (!(out & (1 << d))) continue;
      const j = nb(g, c, d);
      if (j < 0 || g.kind[j] === 'rock') continue;
      const back = opp(d);
      if (g.kind[j] === 'bridge') {
        const vert = back === 0 || back === 2;
        if (vert ? bv[j] : bh[j]) continue;
        if (vert) bv[j] = 1; else bh[j] = 1;
        on[j] = bv[j] && bh[j] ? 1 : on[j];
        q.push([j, back]);
        continue;
      }
      if (on[j]) continue;
      if (!(maskNow(g, o, j) & (1 << back))) continue;
      on[j] = 1;
      q.push([j, back]);
    }
  }
  return { on, bv, bh };
}

/**
 * Solved (Yazan 2026-12-06): every crew pod has power and no powered pipe end points at nothing. Tiles the power never
 * reaches may stay as they are (a board can be finished without using every spare tile).
 */
export function isSolved(g: Grid, o: number[]) {
  const { on } = powerOf(g, o);
  for (const p of podsOf(g)) if (!on[p]) return false;
  for (let i = 0; i < g.n * g.n; i++) {
    if (g.kind[i] !== 'pipe' || !on[i]) continue;
    const m = maskNow(g, o, i);
    for (let d = 0; d < 4; d++) {
      if (!(m & (1 << d))) continue;
      const j = nb(g, i, d);
      if (j < 0 || g.kind[j] === 'rock') return false;
      if (g.kind[j] === 'bridge') continue;
      if (!(maskNow(g, o, j) & (1 << opp(d)))) return false;
    }
  }
  return true;
}

/** crew pods: dead-end tiles (one pipe end), never the core */
export const podsOf = (g: Grid) => g.sol.map((m, i) => (g.kind[i] === 'pipe' && i !== g.src && bits(m) === 1 ? i : -1)).filter((i) => i >= 0);

/** the fewest clockwise taps that bring tile i from turn o to a solved look */
export function tapsToSolve(g: Grid, o: number, i: number) {
  if (g.kind[i] !== 'pipe') return 0;
  for (let k = 0; k < 4; k++) if (rot(g.sol[i], o + k) === g.sol[i]) return k;
  return 0;
}

// ---------- seeded random ----------
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- level text ----------
/**
 * One level as text: "<n><w|s> <src> <tiles> <turns>". tiles: one char per cell, '0'..'f' = solved mask (hex), 'r' =
 * rock, 'x' = bridge. turns: one digit per cell, the scramble (quarter turns from solved).
 */
export function encode(g: Grid, o: number[]) {
  const tiles = g.sol.map((m, i) => (g.kind[i] === 'rock' ? 'r' : g.kind[i] === 'bridge' ? 'x' : m.toString(16))).join('');
  return `${g.n}${g.wrap ? 'w' : 's'} ${g.src} ${tiles} ${o.join('')}`;
}
export function decode(s: string): { g: Grid; o: number[] } {
  const [head, src, tiles, turns] = s.split(' ');
  const n = parseInt(head, 10);
  const wrap = head.endsWith('w');
  const kind: Kind[] = [];
  const sol: number[] = [];
  for (const ch of tiles) {
    if (ch === 'r') { kind.push('rock'); sol.push(0); } else if (ch === 'x') { kind.push('bridge'); sol.push(15); } else { kind.push('pipe'); sol.push(parseInt(ch, 16)); }
  }
  return { g: { n, wrap, sol, kind, src: Number(src) }, o: [...turns].map((c) => Number(c)) };
}

// ---------- the solver (the maker uses it to keep only boards with one answer; Reveal never needs it) ----------
/**
 * Counts answers up to `limit`. Each pipe tile can take its distinct looks; joined sides must agree, no side may
 * point off the board or at a rock, the pipes must make one tree (no loop, nothing cut off).
 */
export function countAnswers(g: Grid, limit = 2, budget = 200000) {
  const N = g.n * g.n;
  const looks: number[][] = [];
  for (let i = 0; i < N; i++) {
    if (g.kind[i] !== 'pipe') { looks.push([g.sol[i]]); continue; }
    const set = new Set<number>();
    for (let k = 0; k < 4; k++) set.add(rot(g.sol[i], k));
    looks.push([...set]);
  }
  // nodes for the tree check: every pipe tile; a bridge joins its two sides straight through
  const pipes: number[] = [];
  for (let i = 0; i < N; i++) if (g.kind[i] === 'pipe') pipes.push(i);
  let found = 0;
  let steps = 0;
  const cand = looks.map((l) => [...l]);

  const fits = (c: number[][], i: number, m: number) => {
    for (let d = 0; d < 4; d++) {
      const has = !!(m & (1 << d));
      const j = nb(g, i, d);
      if (j < 0 || g.kind[j] === 'rock') { if (has) return false; continue; }
      if (g.kind[j] === 'bridge') { if (!has) return false; continue; }
      // the neighbour must still have a look that agrees
      const want = opp(d);
      if (!c[j].some((mm) => !!(mm & (1 << want)) === has)) return false;
    }
    return true;
  };
  const propagate = (c: number[][]) => {
    let changed = true;
    while (changed) {
      changed = false;
      for (const i of pipes) {
        const keep = c[i].filter((m) => fits(c, i, m));
        if (!keep.length) return false;
        if (keep.length < c[i].length) { c[i] = keep; changed = true; }
      }
    }
    return true;
  };
  /** loops and cut-off parts among the tiles already fixed */
  const treeOk = (c: number[][], full: boolean) => {
    const par = new Map<number, number>();
    const find = (x: number): number => { while (par.has(x) && par.get(x) !== x) x = par.get(x)!; return x; };
    for (const i of pipes) par.set(i, i);
    const sure = (i: number, d: number) => c[i].length === 1 && !!(c[i][0] & (1 << d));
    let edges = 0;
    for (const i of pipes) {
      for (const d of [1, 2]) {
        if (!sure(i, d)) continue;
        let j = nb(g, i, d);
        if (j < 0) continue;
        if (g.kind[j] === 'bridge') { j = nb(g, j, d); if (j < 0) continue; }
        if (g.kind[j] !== 'pipe' || !sure(j, opp(d))) continue;
        const a = find(i), b = find(j);
        if (a === b) return false; // a loop
        par.set(a, b);
        edges++;
      }
    }
    if (!full) {
      // a closed group (every tile fixed, no open side) that is not the whole board is cut off
      const open = new Map<number, boolean>();
      for (const i of pipes) {
        const r = find(i);
        if (c[i].length > 1) open.set(r, true);
        else if (!open.has(r)) open.set(r, false);
      }
      let groups = 0;
      for (const v of open.values()) { groups++; void v; }
      if (groups > 1) for (const v of open.values()) if (!v) return false;
      return true;
    }
    return edges === pipes.length - 1;
  };
  const rec = (c: number[][]) => {
    if (found >= limit || ++steps > budget) return;
    if (!propagate(c)) return;
    let best = -1;
    for (const i of pipes) if (c[i].length > 1 && (best < 0 || c[i].length < c[best].length)) best = i;
    if (best < 0) { if (treeOk(c, true)) found++; return; }
    if (!treeOk(c, false)) return;
    for (const m of c[best]) {
      const next = c.map((x) => x);
      next[best] = [m];
      rec(next);
      if (found >= limit) return;
    }
  };
  rec(cand);
  return { answers: found, complete: steps <= budget };
}

// ---------- the board maker ----------
export type MakeOpts = { n: number; wrap: boolean; rocks: number; bridges: number; minPods: number; maxPods: number; straight: number };

/**
 * A random board: rocks and bridges first, then a pipe tree grown from the core (it prefers to keep going from the
 * newest tile, which makes long winding lines and few dead ends). Returns null when this seed did not work out.
 */
export function makeGrid(seed: number, op: MakeOpts): Grid | null {
  const r = rng(seed);
  const { n, wrap } = op;
  const N = n * n;
  const kind: Kind[] = new Array(N).fill('pipe');
  const src = Math.floor(n / 2) * n + Math.floor((n - 1) / 2);
  const pick = (ok: (i: number) => boolean) => {
    for (let t = 0; t < 200; t++) { const i = Math.floor(r() * N); if (ok(i)) return i; }
    return -1;
  };
  const geo = { n, wrap };
  const near = (i: number, k: Kind) => [0, 1, 2, 3].some((d) => { const j = nb(geo, i, d); return j >= 0 && kind[j] === k; });
  for (let b = 0; b < op.bridges; b++) {
    const i = pick((i) => i !== src && kind[i] === 'pipe' && !near(i, 'bridge') && !near(i, 'rock') && [0, 1, 2, 3].every((d) => { const j = nb(geo, i, d); return j >= 0 && j !== src; }));
    if (i < 0) return null;
    kind[i] = 'bridge';
  }
  for (let k = 0; k < op.rocks; k++) {
    const i = pick((i) => i !== src && kind[i] === 'pipe' && !near(i, 'bridge') && !near(i, 'rock'));
    if (i < 0) return null;
    kind[i] = 'rock';
  }
  // the graph: pipe tiles, joined side by side; across a bridge, two tiles join straight through it
  const link = (i: number, d: number) => {
    let j = nb(geo, i, d);
    if (j < 0 || kind[j] === 'rock') return -1;
    if (kind[j] === 'bridge') { j = nb(geo, j, d); if (j < 0 || kind[j] !== 'pipe') return -1; }
    return j;
  };
  const mask = new Array(N).fill(0);
  const inT = new Uint8Array(N);
  inT[src] = 1;
  const list = [src];
  let count = 1;
  const total = kind.filter((k) => k === 'pipe').length;
  while (list.length) {
    const at = r() < 0.82 ? list.length - 1 : Math.floor(r() * list.length);
    const c = list[at];
    const opts: number[] = [];
    let viaBridge = -1;
    for (let d = 0; d < 4; d++) {
      const j = link(c, d);
      if (j < 0 || inT[j]) continue;
      opts.push(d);
      const nj = nb(geo, c, d);
      if (kind[nj] === 'bridge') viaBridge = d;
    }
    if (!opts.length) { list.splice(at, 1); continue; }
    // a straight-on step is liked (op.straight), and the way through a bridge is always taken when open
    let d = opts[Math.floor(r() * opts.length)];
    if (viaBridge >= 0) d = viaBridge;
    else {
      const m = mask[c];
      const ahead = opts.find((dd) => m & (1 << opp(dd)));
      if (ahead !== undefined && r() < op.straight) d = ahead;
    }
    const j = link(c, d);
    mask[c] |= 1 << d;
    mask[j] |= 1 << opp(d);
    inT[j] = 1;
    count++;
    list.push(j);
  }
  if (count < total) return null;
  // both lines of every bridge must be used
  for (let i = 0; i < N; i++) {
    if (kind[i] !== 'bridge') continue;
    for (let d = 0; d < 4; d++) { const j = nb(geo, i, d); if (!(mask[j] & (1 << opp(d)))) return null; }
  }
  const sol = mask.map((m, i) => (kind[i] === 'rock' ? 0 : kind[i] === 'bridge' ? 15 : m));
  const g: Grid = { n, wrap, sol, kind, src };
  const pods = podsOf(g).length;
  if (pods < op.minPods || pods > op.maxPods) return null;
  return g;
}

/** the start turns: most tiles turned away from solved (a few may start right, like the real thing) */
export function scramble(g: Grid, seed: number, keepRight = 0.12) {
  const r = rng(seed);
  return g.sol.map((m, i) => {
    if (g.kind[i] !== 'pipe') return 0;
    const p = period(m);
    if (p === 1) return 0;
    if (r() < keepRight) return Math.floor(r() * (4 / p)) * p;
    // a turn that looks different from solved
    for (;;) { const k = Math.floor(r() * 4); if (rot(m, k) !== m) return k; }
  });
}
