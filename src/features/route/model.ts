/**
 * Crew Route's rules (game 8, Yazan 2026-12-03: the Zip path puzzle with our characters as the stops). A square board;
 * some cells hold a character (a stop). One line starts on the first character, visits the characters in the order the
 * face row shows, ends on the last one and covers every cell exactly once. The line moves up / down / left / right.
 * Walls (from level 40) block the side between two cells. One-way cells (from level 150) carry an arrow: the line must
 * leave that cell the arrow's way (so it never comes in from the side the arrow points at). Shared by the app and the level maker (tools/crew-route), so no React here.
 */
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const opp = (d: number) => (d + 2) % 4;

export function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A board: side n, its one answer (every cell once, in order), the stops (positions in the answer, first and last
 * included), walls (a cell and the side it blocks, both ways), one-way cells (positions in the answer; the arrow points
 * the way the answer leaves that cell). */
export type Route = {
  n: number;
  path: number[];
  stops: number[];
  walls: [number, number][];
  oneway: number[];
};

/** the neighbour of cell c in direction d, or -1 */
export function nb(n: number, c: number, d: number) {
  const x = (c % n) + DX[d];
  const y = Math.floor(c / n) + DY[d];
  if (x < 0 || y < 0 || x >= n || y >= n) return -1;
  return y * n + x;
}
/** direction from cell a to its neighbour b (or -1) */
export function dirOf(n: number, a: number, b: number) {
  for (let d = 0; d < 4; d++) if (nb(n, a, d) === b) return d;
  return -1;
}

/** Everything the rules need to check a move quickly. */
export type Rules = {
  n: number;
  /** wall[c * 4 + d] = the side d of cell c is walled */
  wall: Uint8Array;
  /** arrow[c] = direction + 1 (0 = none) */
  arrow: Uint8Array;
  /** stopAt[c] = index in the order + 1 (0 = not a stop) */
  stopAt: Int16Array;
  /** cells of the stops, in order */
  stopCells: number[];
};

export function rulesOf(r: Route): Rules {
  const N = r.n * r.n;
  const wall = new Uint8Array(N * 4);
  for (const [c, d] of r.walls) {
    wall[c * 4 + d] = 1;
    const o = nb(r.n, c, d);
    if (o >= 0) wall[o * 4 + opp(d)] = 1;
  }
  const arrow = new Uint8Array(N);
  for (const p of r.oneway) arrow[r.path[p]] = dirOf(r.n, r.path[p], r.path[p + 1]) + 1;
  const stopAt = new Int16Array(N);
  const stopCells = r.stops.map((p) => r.path[p]);
  stopCells.forEach((c, j) => (stopAt[c] = j + 1));
  return { n: r.n, wall, arrow, stopAt, stopCells };
}

/**
 * Can the line step from a to b (neighbours) by the board's own rules: no wall between, a one-way cell left the
 * arrow's way. (Order of the stops and covering every cell are checked by the caller.)
 */
export function canStep(R: Rules, a: number, b: number) {
  const d = dirOf(R.n, a, b);
  if (d < 0 || R.wall[a * 4 + d]) return false;
  // a one-way cell is left the arrow's way, and never entered from the cell its arrow points at
  if (R.arrow[a] && R.arrow[a] - 1 !== d) return false;
  if (R.arrow[b] && R.arrow[b] - 1 === opp(d)) return false;
  return true;
}

/** the stops a line has reached (count from the first), given it only enters stops in order */
export function reachedOf(R: Rules, line: number[]) {
  let k = 0;
  for (const c of line) if (R.stopAt[c] === k + 1) k++;
  return k;
}

/** a line that covers every cell, ends on the last stop and met the stops in order */
export function isDone(R: Rules, line: number[]) {
  return line.length === R.n * R.n && reachedOf(R, line) === R.stopCells.length && line[line.length - 1] === R.stopCells[R.stopCells.length - 1];
}

/**
 * Counts answers (up to `limit`) by a search with pruning: the stops in order, empty cells must stay reachable from the
 * line's end, and no empty cell may become a dead end (fewer than 2 ways in) except the last stop. Returns the
 * answers found (as cell lists) and whether the search finished inside `budget` steps.
 */
export function solve(R: Rules, limit = 2, budget = 400000) {
  const n = R.n;
  const N = n * n;
  const K = R.stopCells.length;
  const first = R.stopCells[0];
  const last = R.stopCells[K - 1];
  const used = new Uint8Array(N);
  const line: number[] = [first];
  used[first] = 1;
  const out: number[][] = [];
  let steps = 0;
  let stopped = false;
  const seen = new Uint8Array(N);
  const stack: number[] = [];
  // ways into a free cell: free neighbours (or the line's end) it can step to / from
  const free = (c: number) => !used[c];
  const wayCheck = (c: number, head: number) => {
    let w = 0;
    for (let d = 0; d < 4 && w < 2; d++) {
      const o = nb(n, c, d);
      if (o < 0) continue;
      if (o === head ? canStep(R, head, c) : free(o) && (canStep(R, c, o) || canStep(R, o, c))) w++;
    }
    return w >= (c === last ? 1 : 2);
  };
  function ok(head: number, cnt: number, prev: number, k: number): boolean {
    // only cells next to the old and the new end change their ways in: each free one needs 2 (1 for the last stop)
    for (const a of [prev, head]) for (let d = 0; d < 4; d++) {
      const c = nb(n, a, d);
      if (c >= 0 && !used[c] && !wayCheck(c, head)) return false;
    }
    // every free cell reachable from the end
    seen.fill(0);
    stack.length = 0;
    stack.push(head);
    seen[head] = 1;
    let got = 0;
    while (stack.length) {
      const c = stack.pop()!;
      for (let d = 0; d < 4; d++) {
        const o = nb(n, c, d);
        if (o < 0 || seen[o] || used[o] || R.wall[c * 4 + d]) continue;
        seen[o] = 1;
        got++;
        stack.push(o);
      }
    }
    if (got !== N - cnt) return false;
    // the next stop must be reachable without passing another stop
    if (k >= K) return true;
    const want = R.stopCells[k];
    seen.fill(0);
    stack.length = 0;
    stack.push(head);
    seen[head] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      for (let d = 0; d < 4; d++) {
        const o = nb(n, c, d);
        if (o < 0 || seen[o] || used[o] || R.wall[c * 4 + d]) continue;
        if (o === want) return true;
        if (R.stopAt[o]) continue;
        seen[o] = 1;
        stack.push(o);
      }
    }
    return false;
  }
  function go(head: number, k: number) {
    if (stopped) return;
    if (++steps > budget) { stopped = true; return; }
    if (line.length === N) {
      if (head === last && k === K) out.push([...line]);
      if (out.length >= limit) stopped = true;
      return;
    }
    for (let d = 0; d < 4; d++) {
      const b = nb(n, head, d);
      if (b < 0 || used[b] || !canStep(R, head, b)) continue;
      const s = R.stopAt[b];
      if (s && s !== k + 1) continue;
      if (b === last && line.length !== N - 1) continue;
      used[b] = 1;
      line.push(b);
      const k2 = s ? k + 1 : k;
      if (line.length === N || ok(b, line.length, head, k2)) go(b, k2);
      line.pop();
      used[b] = 0;
      if (stopped) return;
    }
  }
  go(first, 1);
  return { answers: out, complete: !stopped || out.length >= limit, steps };
}

/** a random path through every cell (Warnsdorff with random ties), with plenty of turns; null if it failed */
export function randomPath(n: number, r: () => number, turnShare = 0.45): number[] | null {
  const N = n * n;
  const deg = (c: number, used: Uint8Array) => {
    let k = 0;
    for (let d = 0; d < 4; d++) { const o = nb(n, c, d); if (o >= 0 && !used[o]) k++; }
    return k;
  };
  for (let t = 0; t < 400; t++) {
    const used = new Uint8Array(N);
    let c = Math.floor(r() * N);
    const p = [c];
    used[c] = 1;
    while (p.length < N) {
      const opts: number[] = [];
      for (let d = 0; d < 4; d++) { const o = nb(n, c, d); if (o >= 0 && !used[o]) opts.push(o); }
      if (!opts.length) break;
      let best = 9;
      for (const o of opts) best = Math.min(best, deg(o, used));
      const pool = opts.filter((o) => deg(o, used) === best || r() < 0.08);
      c = pool[Math.floor(r() * pool.length)];
      used[c] = 1;
      p.push(c);
    }
    if (p.length < N) continue;
    let turns = 0;
    for (let i = 2; i < N; i++) if (p[i] - p[i - 1] !== p[i - 1] - p[i - 2]) turns++;
    if (turns >= N * turnShare) return p;
  }
  return null;
}

export type MakeOpts = { n: number; walls: number; oneway: number; maxStops: number; minStops: number; budget?: number; timeMs?: number };

/**
 * One board with exactly one answer: a random full path, then walls (never across the answer), one-way cells, and
 * stops added where a second answer first leaves the made one, until the solver finds only one.
 */
export function makeRoute(seed: number, op: MakeOpts): Route | null {
  const r = rng(seed);
  const n = op.n;
  const N = n * n;
  const path = randomPath(n, r);
  if (!path) return null;
  const pos = new Int16Array(N);
  path.forEach((c, i) => (pos[c] = i));
  // walls: sides between neighbours that the answer does not cross
  const walls: [number, number][] = [];
  const cand: [number, number][] = [];
  for (let c = 0; c < N; c++) for (const d of [1, 2]) {
    const o = nb(n, c, d);
    if (o >= 0 && Math.abs(pos[c] - pos[o]) !== 1) cand.push([c, d]);
  }
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  walls.push(...cand.slice(0, op.walls));
  // one-way cells: on straight or turning parts of the answer, never a stop's cell, spread out
  const oneway: number[] = [];
  for (let t = 0; t < 200 && oneway.length < op.oneway; t++) {
    const p = 2 + Math.floor(r() * (N - 4));
    if (oneway.some((q) => Math.abs(q - p) < Math.max(4, N / 10))) continue;
    oneway.push(p);
  }
  // stops: the first and the last, then (greedy) the answer cell that rules out the most other answers, until one is left
  const stops = new Set<number>([0, N - 1]);
  const ow = new Set(oneway);
  const bad = (p: number) => p <= 0 || p >= N - 1 || ow.has(p) || stops.has(p) || stops.has(p - 1) || stops.has(p + 1);
  const t0 = Date.now();
  for (let round = 0; round < 30; round++) {
    if (op.timeMs && Date.now() - t0 > op.timeMs) return null;
    const route: Route = { n, path, stops: [...stops].sort((a, b) => a - b), walls, oneway: [...oneway].sort((a, b) => a - b) };
    const R = rulesOf(route);
    const res = solve(R, 400, op.budget ?? 600000);
    const mine = res.answers.filter((a) => a.join() === path.join()).length;
    const alts = res.answers.filter((a) => a.join() !== path.join());
    if (!alts.length && res.complete) return mine === 1 && route.stops.length >= op.minStops ? route : null;
    if (route.stops.length >= op.maxStops) return null;
    let left = alts;
    if (!alts.length) {
      // the search ran out of time: a stop in the middle of the longest gap makes it easier
      const order = route.stops;
      let gi = 0;
      for (let j = 1; j < order.length - 1; j++) if (order[j + 1] - order[j] > order[gi + 1] - order[gi]) gi = j;
      const mid = Math.round((order[gi] + order[gi + 1]) / 2);
      let at = -1;
      for (let q = 0; q < 8 && at < 0; q++) for (const p of [mid + q, mid - q]) if (at < 0 && !bad(p)) at = p;
      if (at < 0) return null;
      stops.add(at);
      continue;
    }
    const s = route.stops;
    // add stops until every answer found (but the made one) is ruled out
    while (left.length && stops.size < op.maxStops) {
      const at = left.map((a) => { const q = new Int16Array(N); a.forEach((c, i) => (q[c] = i)); return q; });
      let best = -1, bestCut = -1;
      const order = [...stops].sort((a, b) => a - b);
      for (let p = 1; p < N - 1; p++) {
        if (bad(p)) continue;
        let j = 0;
        while (order[j + 1] < p) j++;
        const s1 = path[order[j]], s2 = path[order[j + 1]], c = path[p];
        let cut = 0;
        for (const q of at) if (!(q[s1] < q[c] && q[c] < q[s2])) cut++;
        // ties: prefer a spot far from other stops
        const gap = Math.min(p - order[j], order[j + 1] - p);
        const score = cut * 1000 + Math.min(gap, 50) + r();
        if (cut > 0 && score > bestCut) { bestCut = score; best = p; }
      }
      if (best < 0) {
        // nothing rules them out (cannot happen on a real answer set): a stop in the longest gap
        let gi = 0;
        for (let j = 1; j < order.length - 1; j++) if (order[j + 1] - order[j] > order[gi + 1] - order[gi]) gi = j;
        const mid = Math.round((order[gi] + order[gi + 1]) / 2);
        for (let k = 0; k < 8 && best < 0; k++) for (const p of [mid + k, mid - k]) if (best < 0 && !bad(p)) best = p;
        if (best < 0) return null;
        stops.add(best);
        break;
      }
      stops.add(best);
      const c = path[best];
      left = left.filter((_, i) => { const q = at[i]; const o2 = [...stops].sort((a, b) => a - b); const j = o2.indexOf(best); return q[path[o2[j - 1]]] < q[c] && q[c] < q[path[o2[j + 1]]]; });
    }
    void s;
  }
  return null;
}

/** text form: "n|start|moves|stops|walls|oneway" (moves = one letter per step: 0 1 2 3 = N E S W; numbers base 36) */
export function encode(r: Route) {
  const moves = r.path.slice(1).map((c, i) => dirOf(r.n, r.path[i], c)).join('');
  const b = (x: number) => x.toString(36);
  return [r.n, b(r.path[0]), moves, r.stops.map(b).join('.'), r.walls.map(([c, d]) => b(c * 4 + d)).join('.'), r.oneway.map(b).join('.')].join('|');
}
export function decode(s: string): Route {
  const [ns, st, moves, stops, walls, ow] = s.split('|');
  const n = +ns;
  const path = [parseInt(st, 36)];
  for (const ch of moves) path.push(nb(n, path[path.length - 1], +ch));
  const list = (x: string) => (x ? x.split('.').map((v) => parseInt(v, 36)) : []);
  return { n, path, stops: list(stops), walls: list(walls).map((v) => [Math.floor(v / 4), v % 4] as [number, number]), oneway: list(ow) };
}

/** the same board turned / mirrored (t = 0..7), so a board met again looks new */
export function transform(r: Route, t: number): Route {
  const n = r.n;
  const map = (c: number) => {
    let x = c % n, y = Math.floor(c / n);
    if (t & 4) x = n - 1 - x;
    for (let k = 0; k < (t & 3); k++) { const nx = n - 1 - y; y = x; x = nx; }
    return y * n + x;
  };
  const path = r.path.map(map);
  const walls = r.walls.map(([c, d]): [number, number] => {
    const o = nb(n, c, d);
    const a = map(c), b = map(o);
    return [a, dirOf(n, a, b)];
  });
  return { n, path, stops: r.stops, walls, oneway: r.oneway };
}
