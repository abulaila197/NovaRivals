import type { CharId } from '@/features/characters/data';

/**
 * Crystal Rush rules (game 5, Yazan 2026-12-02: a match-3 race, Candy Crush / Royal Match rules). Pure logic, no
 * React: the board, swaps, matches, the 4 specials and their combos, ice / crates / rescue pods, falling and refilling.
 * Every action is resolved at once into the new board plus a list of timed events (Ev) that the engine plays as motion;
 * the bots and the rival profile read the same events for their timing, so the game, the motion and the rival
 * numbers can never disagree.
 *
 * Rules (as in the originals):
 * - a swap only counts if it makes a line of 3+ (or a 2x2 square), or uses a special; otherwise it slides back free
 * - 4 in a line = Rocket (clears its row, or its column; the way you swapped), 2x2 = Drone (clears its 4 neighbours,
 *   then flies to a goal), L / T = Meteor (3x3 blast, falls, 3x3 again), 5 in a line = Supernova (swap it with a
 *   colour: every piece of that colour)
 * - two specials swapped together = a combo (combo() below); a special hit by a blast goes off too
 * - frozen crystals (Yazan 2026-12-06): ice holds the crystal in it (1-3 layers). It can't be swapped or fall; a match
 *   using it, a match next to it or a blast on it breaks one layer, and the crystal stays until the last layer goes
 * - a crate fills a cell: a match next to it or a blast on it breaks one layer; pods (trapped characters) can't be
 *   matched or blasted, they are freed at the bottom
 * - space goo fills a cell; a match next to it or a blast clears it; after a move that clears no goo, it spreads onto
 *   a crystal next to it. Countdown meteors count down one per move: clear one (a blast, or a match next to it)
 *   before it reaches 0. Wormholes: a piece that falls into the purple one comes out of its teal one
 * - new pieces drop from the top in a fixed order per board (its seed), so a board plays the same way every time
 */

export const COLORS = 6;
/** the 6 crystals (ruby, amber, topaz, emerald, sapphire, amethyst) */
export const GEM_HEX = ['#E5484D', '#F28A2E', '#F2C230', '#3FA65A', '#3E6FD8', '#8E5BD6'];

export type Sp = '' | 'rh' | 'rv' | 'meteor' | 'drone' | 'nova';
/** kind 'count' = a countdown meteor (n = moves left) */
export type Piece = { id: number; kind: 'gem' | 'pod' | 'count'; c: number; sp: Sp; char?: CharId; primed?: boolean; n?: number };
/** ice: layers left (ice0: at the start); goo: space goo fills the cell; worm: a wormhole pair's in or out end */
export type Cell = { p: Piece | null; ice: number; ice0: number; crate: number; hole: boolean; goo: boolean; worm: '' | 'in' | 'out' };
export type GoalKind = 'color' | 'ice' | 'crate' | 'pod' | 'goo' | 'count';
export type Goal = { kind: GoalKind; c?: number; n: number };

/** A board as made (levels.ts): its shape, blockers, goals and seed. `grid` = a fixed start (tutorial / tests). */
export type BoardSpec = {
  cols: number;
  rows: number;
  colors: number;
  /** '#' = no cell; rows of text, top first */
  mask?: string[];
  /** ice layers per cell (rows of digits) */
  ice?: string[];
  /** crate layers per cell (rows of digits) */
  crates?: string[];
  goals: Goal[];
  /** rescue pods: how many to free in all, and which characters */
  pods?: { total: number; chars: CharId[] };
  /** space goo cells (rows of '1') */
  goo?: string[];
  /** countdown meteors: how many in all, how many on the board at the start, the moves each starts with */
  counts?: { total: number; start: number; value: number };
  /** wormholes: [in cell, out cell] pairs (cell = row * cols + col) */
  worms?: [number, number][];
  seed: number;
  /** fixed start: rows of digits 0-5 (colour), '.' random; specials as letters h v m d n */
  grid?: string[];
};

// ---------- timed events (seconds from the action's start) ----------
export type Ev =
  | { t: number; type: 'swap'; a: number; b: number; ida: number; idb: number; back: boolean; d: number }
  | { t: number; type: 'pop'; id: number; cell: number; c: number; sp: Sp; big?: boolean }
  | { t: number; type: 'morph'; id: number; cell: number; sp: Sp; c: number }
  | { t: number; type: 'gather'; id: number; from: number; to: number; d: number }
  | { t: number; type: 'rocket'; cell: number; dir: 'h' | 'v'; c: number; reach: number }
  | { t: number; type: 'blast'; cell: number; r: number; c: number }
  | { t: number; type: 'drone'; from: number; to: number; d: number; carry: Sp; c: number }
  | { t: number; type: 'bolt'; from: number; to: number; c: number }
  | { t: number; type: 'ice'; cell: number; left: number; id?: number }
  | { t: number; type: 'goo'; cell: number; on: boolean; id?: number }
  | { t: number; type: 'count'; id: number; cell: number; n: number }
  | { t: number; type: 'countBoom'; id: number; cell: number }
  | { t: number; type: 'crate'; cell: number; left: number }
  | { t: number; type: 'fall'; id: number; path: number[]; startRow: number; d: number; spawn?: Piece }
  | { t: number; type: 'podOut'; id: number; cell: number; char?: CharId }
  | { t: number; type: 'goal'; gi: number; left: number; from: number; c: number; kind: GoalKind; char?: CharId }
  | { t: number; type: 'cheer'; n: number }
  | { t: number; type: 'shuffle'; moves: { id: number; from: number; to: number }[]; d: number }
  | { t: number; type: 'sound'; name: 'tap' | 'place' | 'boom' | 'slice' | 'helper' | 'win' | 'wrong' | 'mark' | 'heart' | 'crLine' | 'crBomb' | `crPop${0 | 1 | 2 | 3 | 4 | 5}` }
  | { t: number; type: 'fx'; name: string; cell?: number; cells?: number[]; d?: number; c?: number; dir?: number }
  | { t: number; type: 'meter'; n: number };

export type Result = {
  ok: boolean;
  events: Ev[];
  /** when the board is still again (input opens) */
  end: number;
  /** goal units done by this action, with when each landed */
  gains: number[];
  /** pieces popped (fills the power meter) */
  popped: number;
  /** specials made / fired (bots and the tutorial read these) */
  made: number;
  fired: number;
  cascades: number;
  /** a countdown meteor reached 0 on this move (the caller takes a heart; the board sets it back to COUNT_RESET) */
  lost: boolean;
};

// ---------- motion timings (the engine plays exactly these) ----------
export const T = {
  swap: 0.16,
  pop: 0.2,
  gather: 0.12,
  rocketCell: 0.035,
  blastWave: 0.07,
  droneFly: 0.5,
  boltStep: 0.025,
  fallBase: 0.1,
  fallCell: 0.05,
  settle: 0.04,
  goalFly: 0.45,
  primedWait: 0.12,
  shuffle: 0.6,
};
/** a countdown meteor that reaches 0 starts again from this */
export const COUNT_RESET = 5;
export const fallDur = (cells: number) => T.fallBase + T.fallCell * Math.sqrt(Math.max(1, cells)) * 2.2;

// ---------- seeded random ----------
export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Hit = { cell: number; t: number; byMatch: boolean };

/**
 * One board in play. `clone()` copies it (bots try moves on copies). Cells are numbered row * cols + col.
 */
export class Board {
  cols: number;
  rows: number;
  colors: number;
  cells: Cell[];
  goals: Goal[];
  left: number[];
  rng: () => number;
  rngState = 0;
  nextId = 1;
  podsLeftToSpawn = 0;
  podChars: CharId[] = [];
  podTurn = 0;
  spec: BoardSpec;
  countsLeftToSpawn = 0;
  worms: [number, number][] = [];

  constructor(spec: BoardSpec, init = true) {
    this.spec = spec;
    this.cols = spec.cols;
    this.rows = spec.rows;
    this.colors = spec.colors;
    this.goals = spec.goals;
    this.left = spec.goals.map((g) => g.n);
    this.rng = mulberry(spec.seed);
    this.cells = [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const hole = spec.mask?.[r]?.[c] === '#';
      const ice = hole ? 0 : Math.min(3, Number(spec.ice?.[r]?.[c] ?? 0) || 0);
      const crate = hole ? 0 : Number(spec.crates?.[r]?.[c] ?? 0) || 0;
      const goo = !hole && !crate && !ice && spec.goo?.[r]?.[c] === '1';
      this.cells.push({ p: null, ice, ice0: ice, crate, hole, goo, worm: '' });
    }
    if (spec.pods) { this.podsLeftToSpawn = spec.pods.total; this.podChars = spec.pods.chars; }
    if (spec.counts) this.countsLeftToSpawn = spec.counts.total;
    this.worms = (spec.worms ?? []).filter(([a, z]) => !this.cells[a]?.hole && !this.cells[z]?.hole);
    for (const [a, z] of this.worms) { this.cells[a].worm = 'in'; this.cells[z].worm = 'out'; }
    if (init) this.fillStart();
  }

  clone(): Board {
    const b = new Board(this.spec, false);
    b.cells = this.cells.map((x) => ({ ...x, p: x.p ? { ...x.p } : null }));
    b.left = [...this.left];
    b.nextId = this.nextId;
    b.podsLeftToSpawn = this.podsLeftToSpawn;
    b.podTurn = this.podTurn;
    b.countsLeftToSpawn = this.countsLeftToSpawn;
    b.worms = this.worms;
    // the copy draws the same next pieces
    const st = this.rngDraws;
    b.rng = mulberry(this.spec.seed);
    for (let i = 0; i < st; i++) b.rng();
    b.rngDraws = st;
    return b;
  }
  rngDraws = 0;
  rand() { this.rngDraws++; return this.rng(); }

  idx(r: number, c: number) { return r * this.cols + c; }
  rc(i: number): [number, number] { return [Math.floor(i / this.cols), i % this.cols]; }
  inside(r: number, c: number) { return r >= 0 && c >= 0 && r < this.rows && c < this.cols; }
  /** a cell a piece can stand on */
  open(i: number) { const x = this.cells[i]; return !!x && !x.hole && !x.crate && !x.goo; }
  /** a frozen crystal: held in its ice (can't be swapped, can't fall) */
  locked(i: number) { return (this.cells[i]?.ice ?? 0) > 0; }
  colorAt(i: number) { const p = this.cells[i]?.p; return p && p.kind === 'gem' && p.sp !== 'nova' ? p.c : -1; }
  done() { return this.left.every((n) => n <= 0); }

  newGem(c: number, sp: Sp = ''): Piece { return { id: this.nextId++, kind: 'gem', c, sp }; }

  /** the start: fixed grid where given, else random crystals with no line of 3 and at least one move, pods on top */
  private fillStart() {
    const g = this.spec.grid;
    for (let tries = 0; tries < 60; tries++) {
      for (let i = 0; i < this.cells.length; i++) {
        const x = this.cells[i];
        x.p = null;
        if (!this.open(i)) continue;
        const [r, c] = this.rc(i);
        const ch = g?.[r]?.[c];
        if (ch && ch !== '.') {
          const sp: Sp = ch === 'h' ? 'rh' : ch === 'v' ? 'rv' : ch === 'm' ? 'meteor' : ch === 'd' ? 'drone' : ch === 'n' ? 'nova' : '';
          const col = /[0-9]/.test(ch) ? Number(ch) : Math.floor(this.rand() * this.colors);
          x.p = this.newGem(sp === 'nova' ? -1 : col, sp);
          continue;
        }
        let col = 0;
        for (let k = 0; k < 20; k++) {
          col = Math.floor(this.rand() * this.colors);
          if (!this.wouldMatch(r, c, col)) break;
        }
        x.p = this.newGem(col);
      }
      // starting pods sit in the top row(s)
      if (this.podsLeftToSpawn > 0 && !g) {
        const want = Math.min(2, this.podsLeftToSpawn);
        const tops: number[] = [];
        // a couple of rows down, so the first one comes out after a few good swaps
        for (let c = 1; c < this.cols - 1; c++) { const i = this.idx(2, c); if (this.open(i) && !this.atBottom(i)) tops.push(i); }
        for (let j = 0; j < want && tops.length; j++) {
          const at = tops.splice(Math.floor(this.rand() * tops.length), 1)[0];
          this.cells[at].p = this.newPod();
        }
      }
      // countdown meteors at the start (rows 1-3, never frozen)
      if (this.spec.counts && !g) {
        this.countsLeftToSpawn = this.spec.counts.total;
        const spots: number[] = [];
        for (let i = 0; i < this.cells.length; i++) { const [r] = this.rc(i); if (r >= 1 && r <= 3 && this.open(i) && !this.locked(i) && this.cells[i].p?.kind === 'gem') spots.push(i); }
        for (let j = 0; j < this.spec.counts.start && spots.length; j++) this.cells[spots.splice(Math.floor(this.rand() * spots.length), 1)[0]].p = this.newCount();
      }
      if (g || (this.findGroups().length === 0 && this.anyMove())) return;
    }
  }
  newCount(): Piece {
    this.countsLeftToSpawn -= 1;
    return { id: this.nextId++, kind: 'count', c: -3, sp: '', n: this.spec.counts?.value ?? 10 };
  }
  private newPod(): Piece {
    this.podsLeftToSpawn -= 1;
    const ch = this.podChars[this.podTurn++ % Math.max(1, this.podChars.length)] ?? 'bibo';
    return { id: this.nextId++, kind: 'pod', c: -2, sp: '', char: ch };
  }
  private wouldMatch(r: number, c: number, col: number) {
    const at = (rr: number, cc: number) => (this.inside(rr, cc) ? this.colorAt(this.idx(rr, cc)) : -1);
    if (at(r, c - 1) === col && at(r, c - 2) === col) return true;
    if (at(r - 1, c) === col && at(r - 2, c) === col) return true;
    // a 2x2 square would also match
    if (at(r - 1, c) === col && at(r, c - 1) === col && at(r - 1, c - 1) === col) return true;
    return false;
  }

  // ---------- matches ----------
  /**
   * Every match on the board: lines of 3+ (rows and columns) and 2x2 squares, joined into groups (an L or T is one
   * group). Each group says what special it makes.
   */
  findGroups(): { cells: number[]; c: number; make: Sp; at: number; lens: { h: number; v: number }; square: boolean }[] {
    const n = this.cells.length;
    const hRun = new Int16Array(n);
    const vRun = new Int16Array(n);
    const inRun = new Uint8Array(n);
    const cols = this.cols;
    for (let r = 0; r < this.rows; r++) {
      let c = 0;
      while (c < cols) {
        const col = this.colorAt(this.idx(r, c));
        let e = c + 1;
        while (col >= 0 && e < cols && this.colorAt(this.idx(r, e)) === col) e++;
        if (col >= 0 && e - c >= 3) for (let x = c; x < e; x++) { hRun[this.idx(r, x)] = e - c; inRun[this.idx(r, x)] = 1; }
        c = e;
      }
    }
    for (let c = 0; c < cols; c++) {
      let r = 0;
      while (r < this.rows) {
        const col = this.colorAt(this.idx(r, c));
        let e = r + 1;
        while (col >= 0 && e < this.rows && this.colorAt(this.idx(e, c)) === col) e++;
        if (col >= 0 && e - r >= 3) for (let y = r; y < e; y++) { vRun[this.idx(y, c)] = e - r; inRun[this.idx(y, c)] = 1; }
        r = e;
      }
    }
    // 2x2 squares
    const sq = new Uint8Array(n);
    for (let r = 0; r + 1 < this.rows; r++) for (let c = 0; c + 1 < cols; c++) {
      const a = this.idx(r, c);
      const col = this.colorAt(a);
      if (col < 0) continue;
      if (this.colorAt(a + 1) === col && this.colorAt(a + cols) === col && this.colorAt(a + cols + 1) === col) { sq[a] = 1; sq[a + 1] = 1; sq[a + cols] = 1; sq[a + cols + 1] = 1; }
    }
    // groups: flood over same colour among matched cells
    const seen = new Uint8Array(n);
    const out: ReturnType<Board['findGroups']> = [];
    for (let i = 0; i < n; i++) {
      if (seen[i] || !(inRun[i] || sq[i])) continue;
      const col = this.colorAt(i);
      const stack = [i];
      const cells: number[] = [];
      seen[i] = 1;
      while (stack.length) {
        const x = stack.pop()!;
        cells.push(x);
        const [r, c] = this.rc(x);
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const rr = r + dr, cc = c + dc;
          if (!this.inside(rr, cc)) continue;
          const j = this.idx(rr, cc);
          if (seen[j] || !(inRun[j] || sq[j]) || this.colorAt(j) !== col) continue;
          seen[j] = 1;
          stack.push(j);
        }
      }
      let maxH = 0, maxV = 0, cross = -1, square = false;
      for (const x of cells) {
        maxH = Math.max(maxH, hRun[x]);
        maxV = Math.max(maxV, vRun[x]);
        if (hRun[x] >= 3 && vRun[x] >= 3) cross = x;
        if (sq[x]) square = true;
      }
      let make: Sp = '';
      if (maxH >= 5 || maxV >= 5) make = 'nova';
      else if (cross >= 0) make = 'meteor';
      else if (maxH === 4) make = 'rh';
      else if (maxV === 4) make = 'rv';
      else if (square && cells.length >= 4) make = 'drone';
      out.push({ cells, c: col, make, at: cross >= 0 ? cross : cells[Math.floor(cells.length / 2)], lens: { h: maxH, v: maxV }, square });
    }
    return out;
  }

  // ---------- moves ----------
  canSwapCells(a: number, b: number) {
    if (a === b || !this.open(a) || !this.open(b) || this.locked(a) || this.locked(b)) return false;
    const [ra, ca] = this.rc(a), [rb, cb] = this.rc(b);
    return Math.abs(ra - rb) + Math.abs(ca - cb) === 1 && !!this.cells[a].p && !!this.cells[b].p;
  }
  /** would swapping a and b count (a match, or a special used)? */
  swapWorks(a: number, b: number) {
    if (!this.canSwapCells(a, b)) return false;
    const pa = this.cells[a].p!, pb = this.cells[b].p!;
    // a special swapped with anything goes off (Royal Match rule)
    if (pa.sp || pb.sp) return true;
    // a pod can always be pulled one cell down (Yazan 2026-12-02 plan: rescue pods never get stuck)
    if (pa.kind === 'pod' && this.rc(b)[0] === this.rc(a)[0] + 1) return true;
    if (pb.kind === 'pod' && this.rc(a)[0] === this.rc(b)[0] + 1) return true;
    this.cells[a].p = pb; this.cells[b].p = pa;
    const ok = this.lineAt(a) || this.lineAt(b);
    this.cells[a].p = pa; this.cells[b].p = pb;
    return ok;
  }
  /** a line of 3 or a 2x2 through cell i (fast check) */
  lineAt(i: number) {
    const col = this.colorAt(i);
    if (col < 0) return false;
    const [r, c] = this.rc(i);
    const same = (rr: number, cc: number) => this.inside(rr, cc) && this.colorAt(this.idx(rr, cc)) === col;
    let h = 1; for (let x = c - 1; same(r, x); x--) h++; for (let x = c + 1; same(r, x); x++) h++;
    if (h >= 3) return true;
    let v = 1; for (let y = r - 1; same(y, c); y--) v++; for (let y = r + 1; same(y, c); y++) v++;
    if (v >= 3) return true;
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) if (same(r + dr, c) && same(r, c + dc) && same(r + dr, c + dc)) return true;
    return false;
  }
  /** every swap that counts, as [a, b] with b to the right of or below a; [i, i] = tap a special to fire it */
  moves(): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i < this.cells.length; i++) {
      const [r, c] = this.rc(i);
      if (this.cells[i].p?.sp && this.open(i)) out.push([i, i]);
      if (c + 1 < this.cols && this.swapWorks(i, i + 1)) out.push([i, i + 1]);
      if (r + 1 < this.rows && this.swapWorks(i, i + this.cols)) out.push([i, i + this.cols]);
    }
    return out;
  }
  anyMove() {
    for (let i = 0; i < this.cells.length; i++) {
      const [r, c] = this.rc(i);
      if (c + 1 < this.cols && this.swapWorks(i, i + 1)) return true;
      if (r + 1 < this.rows && this.swapWorks(i, i + this.cols)) return true;
    }
    return false;
  }

  // ---------- actions ----------
  /** A move: a swap, or [i, i] = a tapped special. */
  act(a: number, b: number, tick = true): Result {
    const res = a === b ? this.tapFire(a) : this.swap(a, b);
    if (res.ok && tick) this.endMove(res);
    return res;
  }
  /**
   * After a real move: space goo spreads if this move cleared none, and every countdown meteor counts down one
   * (one that reaches 0 sets res.lost and starts again from COUNT_RESET).
   */
  endMove(res: Result) {
    let t = res.end;
    const cleared = res.events.some((e) => e.type === 'goo' && !e.on);
    if (!cleared && this.cells.some((x) => x.goo)) {
      const spots: [number, number][] = [];
      for (let i = 0; i < this.cells.length; i++) {
        if (!this.cells[i].goo) continue;
        for (const j of this.near(i)) {
          const x = this.cells[j], p = x.p;
          if (p && p.kind === 'gem' && !p.sp && !x.ice && !x.crate) spots.push([i, j]);
        }
      }
      if (spots.length) {
        const [, j] = spots[Math.floor(this.rand() * spots.length)];
        const p = this.cells[j].p!;
        this.cells[j].p = null;
        this.cells[j].goo = true;
        res.events.push({ t, type: 'goo', cell: j, on: true, id: p.id });
        t += 0.35;
      }
    }
    for (let i = 0; i < this.cells.length; i++) {
      const p = this.cells[i].p;
      if (p?.kind !== 'count') continue;
      p.n = (p.n ?? COUNT_RESET) - 1;
      if (p.n <= 0) {
        res.lost = true;
        p.n = COUNT_RESET;
        res.events.push({ t, type: 'countBoom', id: p.id, cell: i });
        res.events.push({ t, type: 'sound', name: 'heart' });
        t = Math.max(t, res.end + 0.5);
      }
      res.events.push({ t, type: 'count', id: p.id, cell: i, n: p.n });
    }
    // the goo may have taken the last move
    if (!this.done() && !this.anyMove()) t = this.shuffle(res, t);
    res.end = Math.max(res.end, t);
  }
  /** the 4 cells next to i (inside the board) */
  near(i: number) {
    const [r, c] = this.rc(i);
    const out: number[] = [];
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.inside(r + dr, c + dc)) out.push(this.idx(r + dr, c + dc));
    return out;
  }
  /** Tapping a special fires it where it stands (a move, as in Royal Match). */
  tapFire(cell: number): Result {
    const res = newResult();
    const p = this.cells[cell]?.p;
    if (!p?.sp || !this.open(cell)) return res;
    res.ok = true;
    res.events.push({ t: 0, type: 'sound', name: 'tap' });
    if (p.sp === 'nova') { this.run(res, 0.05, (w) => this.novaColour(w, cell, this.commonColour(), 0.05, -1)); return res; }
    this.run(res, 0.05, (w) => w.hit(cell, 0.05, false));
    return res;
  }
  /** The player's swap (a -> b). Not counting: the pieces slide there and back, nothing changes. */
  swap(a: number, b: number): Result {
    const res = newResult();
    if (!this.canSwapCells(a, b)) return res;
    const pa = this.cells[a].p!, pb = this.cells[b].p!;
    if (!this.swapWorks(a, b)) {
      res.events.push({ t: 0, type: 'swap', a, b, ida: pa.id, idb: pb.id, back: true, d: T.swap * 2 });
      res.events.push({ t: 0, type: 'sound', name: 'wrong' });
      res.end = T.swap * 2;
      return res;
    }
    res.ok = true;
    res.events.push({ t: 0, type: 'swap', a, b, ida: pa.id, idb: pb.id, back: false, d: T.swap });
    res.events.push({ t: 0, type: 'sound', name: 'tap' });
    this.cells[a].p = pb;
    this.cells[b].p = pa;
    const t0 = T.swap;
    // a special swapped with a special: a combo, centred where the moved piece landed
    if (pa.sp && pb.sp) {
      this.run(res, t0, (w) => this.combo(w, b, pa, a, pb, t0));
      return res;
    }
    // a Supernova swapped with a crystal: every crystal of that colour
    if (pa.sp === 'nova' || pb.sp === 'nova') {
      const nova = pa.sp === 'nova' ? pa : pb;
      const other = nova === pa ? pb : pa;
      const at = nova === pa ? b : a;
      const ot = nova === pa ? a : b;
      this.run(res, t0, (w) => this.novaColour(w, at, other.kind === 'gem' ? other.c : this.commonColour(), t0, other.kind === 'gem' ? ot : -1));
      return res;
    }
    // one special swapped with a plain piece: it goes off where it landed (plus any line the swap made)
    if (pa.sp || pb.sp) {
      const at = pa.sp ? b : a;
      const dir: 'h' | 'v' = this.rc(a)[0] === this.rc(b)[0] ? 'h' : 'v';
      this.run(res, t0, (w) => w.hit(at, t0, false), { prefer: [pa.sp ? a : b], dir });
      return res;
    }
    // a normal match: the special a group makes goes where you moved (if that cell is in the group)
    const dir: 'h' | 'v' = this.rc(a)[0] === this.rc(b)[0] ? 'h' : 'v';
    this.run(res, t0, null, { prefer: [b, a], dir });
    return res;
  }

  /** Hammer helper: one piece (or one layer of a blocker) smashed. */
  smash(cell: number): Result {
    const res = newResult();
    const x = this.cells[cell];
    if (!x || x.hole || (!x.p && !x.crate && !x.goo) || x.p?.kind === 'pod') return res;
    res.ok = true;
    res.events.push({ t: 0, type: 'fx', name: 'hammer', cell, d: 0.35 });
    this.run(res, 0.3, (w) => w.hit(cell, 0.3, false));
    return res;
  }
  /** Free swap helper: any two pieces trade places (no match needed), then whatever lines up pops. */
  freeSwap(a: number, b: number): Result {
    const res = newResult();
    const pa = this.cells[a]?.p, pb = this.cells[b]?.p;
    if (!pa || !pb || a === b || this.locked(a) || this.locked(b)) return res;
    res.ok = true;
    const [ra, ca] = this.rc(a), [rb, cb] = this.rc(b);
    const d = 0.18 + 0.04 * Math.hypot(ra - rb, ca - cb);
    res.events.push({ t: 0, type: 'swap', a, b, ida: pa.id, idb: pb.id, back: false, d });
    res.events.push({ t: 0, type: 'sound', name: 'helper' });
    this.cells[a].p = pb;
    this.cells[b].p = pa;
    if (pa.sp && pb.sp && Math.abs(ra - rb) + Math.abs(ca - cb) === 1) { this.run(res, d, (w) => this.combo(w, b, pa, a, pb, d)); return res; }
    this.run(res, d, null, { prefer: [b, a], dir: ra === rb ? 'h' : 'v' });
    return res;
  }
  /** Rocket helper: a rocket flies in and clears the row of the tapped cell. */
  rocketAt(cell: number): Result {
    const res = newResult();
    if (!this.cells[cell] || this.cells[cell].hole) return res;
    res.ok = true;
    res.events.push({ t: 0, type: 'fx', name: 'rocketIn', cell, d: 0.35 });
    this.run(res, 0.35, (w) => this.fireLine(w, cell, 'h', 0.35, -1));
    return res;
  }

  /**
   * Runs one action to the end: `seed` sets off the first hits (or none: the board's own matches start it), then
   * waves of hits, falls and new matches until the board is still. Fills `res`.
   */
  run(res: Result, t0: number, seed: ((w: Wave) => void) | null, opt: { prefer?: number[]; dir?: 'h' | 'v' } = {}) {
    let t = t0;
    let first = true;
    let popStep = 0;
    for (let guard = 0; guard < 60; guard++) {
      const w = new Wave(this, res, t);
      if (first && seed) seed(w);
      // the board's own lines and squares (the swap's, or a cascade)
      const groups = this.findGroups();
      for (const g of groups) {
        let at = g.at;
        if (first && opt.prefer) for (const p of opt.prefer) if (g.cells.includes(p)) { at = p; break; }
        let make = g.make;
        // a frozen crystal stays where it is: the special goes in a free cell of the group (none free: no special)
        if (make && this.locked(at)) {
          const free = g.cells.filter((x) => !this.locked(x));
          if (free.length) at = free[Math.floor(free.length / 2)]; else make = '';
        }
        if ((make === 'rh' || make === 'rv') && first && opt.dir) make = opt.dir === 'h' ? 'rh' : 'rv';
        if (make) {
          // the others slide into the new special's cell, then it turns into it
          const old = this.cells[at].p!;
          for (const x of g.cells) if (x !== at && !this.locked(x)) {
            const p = this.cells[x].p!;
            res.events.push({ t, type: 'gather', id: p.id, from: x, to: at, d: T.gather });
          }
          w.matched(g.cells.filter((x) => x !== at), t + T.gather * 0.6, at);
          // the piece already in that cell: if it was a special, it goes off; the new special replaces it
          if (old.sp) w.hit(at, t, true);
          const np = this.newGem(make === 'nova' ? -1 : g.c, make);
          w.morphs.push({ cell: at, piece: np, t: t + T.gather, from: old });
          res.made += 1;
        } else {
          w.matched(g.cells, t, -1);
        }
      }
      // primed Meteors (blasted once, fell) go off again
      if (!first) for (let i = 0; i < this.cells.length; i++) {
        const p = this.cells[i].p;
        if (p?.primed) { w.markFinal(p); w.acts.push({ cell: i, t: t + T.primedWait, p }); }
      }
      if (!w.any()) {
        if (first && !seed) break;
        if (!first) break;
      }
      const at = t;
      const end = w.resolve();
      t = end;
      // each wave of matches pops one step higher (Yazan 2026-12-14 sounds)
      if (w.anyMatch) { res.events.push({ t: at, type: 'sound', name: `crPop${Math.min(5, popStep) as 0 | 1 | 2 | 3 | 4 | 5}` }); popStep++; }
      if (!first && w.anyMatch) res.cascades += 1;
      if (res.cascades >= 2 && w.anyMatch) res.events.push({ t, type: 'cheer', n: res.cascades });
      // falls + pods out
      t = this.fall(res, t);
      first = false;
    }
    // no move left: a free shuffle (Yazan 2026-12-02 plan: the board never gets stuck)
    if (!this.done() && !this.anyMove()) t = this.shuffle(res, t);
    res.end = Math.max(res.end, t);
  }

  /** Two specials swapped together (the moved one is `pa`, it landed at `at`). */
  private combo(w: Wave, at: number, pa: Piece, from: number, pb: Piece, t: number) {
    const kinds = [pa.sp, pb.sp].sort().join('+');
    const res = w.res;
    // both pieces are used up
    w.takeOut(at, t, true);
    w.takeOut(from, t, true);
    res.fired += 2;
    res.events.push({ t, type: 'sound', name: 'boom' });
    const rocketLike = (s: Sp) => s === 'rh' || s === 'rv';
    if (kinds === 'nova+nova') {
      // the whole board, rippling out from the middle
      const [r0, c0] = this.rc(at);
      res.events.push({ t, type: 'fx', name: 'supernova2', cell: at, d: 0.9 });
      for (let i = 0; i < this.cells.length; i++) {
        const [r, c] = this.rc(i);
        w.hit(i, t + 0.15 + 0.045 * Math.hypot(r - r0, c - c0), false);
      }
      return;
    }
    if (pa.sp === 'nova' || pb.sp === 'nova') {
      const other = pa.sp === 'nova' ? pb : pa;
      const col = other.c;
      // every crystal of that colour turns into the other special, then they all go off one after another
      const cells = this.cellsOfColour(col).filter((x) => !this.locked(x));
      cells.forEach((x, j) => {
        const p = this.cells[x].p!;
        const sp: Sp = rocketLike(other.sp) ? (this.rand() < 0.5 ? 'rh' : 'rv') : other.sp;
        const np = { ...p, sp };
        this.cells[x].p = np;
        res.events.push({ t: t + 0.1 + j * 0.04, type: 'bolt', from: at, to: x, c: col });
        res.events.push({ t: t + 0.12 + j * 0.04, type: 'morph', id: p.id, cell: x, sp, c: col });
      });
      const start = t + 0.25 + cells.length * 0.04;
      cells.forEach((x, j) => w.hit(x, start + j * 0.06, false));
      return;
    }
    if (rocketLike(pa.sp) && rocketLike(pb.sp)) {
      this.fireLine(w, at, 'h', t, pa.c);
      this.fireLine(w, at, 'v', t, pb.c);
      return;
    }
    if (kinds === 'meteor+rh' || kinds === 'meteor+rv') {
      // 3 rows and 3 columns
      const [r, c] = this.rc(at);
      const col = pa.sp === 'meteor' ? pb.c : pa.c;
      for (let d = -1; d <= 1; d++) {
        if (this.inside(r + d, c)) this.fireLine(w, this.idx(r + d, c), 'h', t + 0.05, col);
        if (this.inside(r, c + d)) this.fireLine(w, this.idx(r, c + d), 'v', t + 0.05, col);
      }
      return;
    }
    if (kinds === 'meteor+meteor') {
      this.blast(w, at, 2, t, pa.c);
      return;
    }
    if (kinds === 'drone+drone') {
      for (let j = 0; j < 3; j++) this.droneFly(w, at, t + j * 0.08, '', pa.c);
      this.blast(w, at, 0, t, pa.c, true);
      return;
    }
    // a drone + a rocket or a meteor: the drone carries it to a goal and fires it there
    const carry = pa.sp === 'drone' ? pb : pa;
    this.droneFly(w, at, t, carry.sp, carry.c);
  }

  cellsOfColour(col: number) {
    const out: number[] = [];
    for (let i = 0; i < this.cells.length; i++) { const p = this.cells[i].p; if (p && p.kind === 'gem' && p.c === col && p.sp !== 'nova') out.push(i); }
    return out;
  }
  /** the colour most crystals have (a Supernova blasted without a swap takes this one) */
  commonColour() {
    const n = new Array(COLORS).fill(0);
    for (const x of this.cells) if (x.p && x.p.kind === 'gem' && x.p.c >= 0) n[x.p.c] += 1;
    // a colour you still need wins a tie
    for (let gi = 0; gi < this.goals.length; gi++) { const g = this.goals[gi]; if (g.kind === 'color' && this.left[gi] > 0) n[g.c!] += 0.5; }
    let best = 0;
    for (let c = 1; c < COLORS; c++) if (n[c] > n[best]) best = c;
    return best;
  }
  /** colour you need most (for powers): the colour goal with the most left, else the most common */
  neededColour() {
    let best = -1, most = 0;
    for (let gi = 0; gi < this.goals.length; gi++) { const g = this.goals[gi]; if (g.kind === 'color' && this.left[gi] > most) { most = this.left[gi]; best = g.c!; } }
    return best >= 0 ? best : this.commonColour();
  }

  /** A Supernova swapped with colour `col`: bolts to every crystal of it. */
  novaColour(w: Wave, at: number, col: number, t: number, other: number) {
    const res = w.res;
    res.fired += 1;
    w.takeOut(at, t, true);
    res.events.push({ t, type: 'fx', name: 'nova', cell: at, c: col, d: 0.5 });
    res.events.push({ t, type: 'sound', name: 'boom' });
    const cells = this.cellsOfColour(col);
    if (other >= 0 && !cells.includes(other) && this.cells[other].p?.kind === 'gem') cells.push(other);
    cells.forEach((x, j) => {
      res.events.push({ t: t + 0.05 + j * T.boltStep, type: 'bolt', from: at, to: x, c: col });
      w.hit(x, t + 0.12 + j * T.boltStep, false);
    });
  }
  /** a Rocket's line from cell `at` (both ways) */
  fireLine(w: Wave, at: number, dir: 'h' | 'v', t: number, col: number) {
    const [r, c] = this.rc(at);
    const reach = dir === 'h' ? Math.max(c, this.cols - 1 - c) : Math.max(r, this.rows - 1 - r);
    w.res.events.push({ t, type: 'rocket', cell: at, dir, c: col, reach });
    w.res.events.push({ t, type: 'sound', name: 'crLine' });
    if (dir === 'h') for (let x = 0; x < this.cols; x++) { if (x !== c) w.hit(this.idx(r, x), t + Math.abs(x - c) * T.rocketCell, false); }
    else for (let y = 0; y < this.rows; y++) { if (y !== r) w.hit(this.idx(y, c), t + Math.abs(y - r) * T.rocketCell, false); }
  }
  /** a square blast of radius rad around `at` (0 = the 4 neighbours only, for a drone's take-off) */
  blast(w: Wave, at: number, rad: number, t: number, col: number, plus = false) {
    const [r0, c0] = this.rc(at);
    w.res.events.push({ t, type: 'blast', cell: at, r: plus ? 0.6 : rad + 0.5, c: col });
    w.res.events.push({ t, type: 'sound', name: plus ? 'boom' : 'crBomb' });
    if (plus) {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.inside(r0 + dr, c0 + dc)) w.hit(this.idx(r0 + dr, c0 + dc), t + 0.04, false);
      return;
    }
    for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
      if (!dr && !dc) continue;
      if (this.inside(r0 + dr, c0 + dc)) w.hit(this.idx(r0 + dr, c0 + dc), t + T.blastWave * Math.max(Math.abs(dr), Math.abs(dc)), false);
    }
  }
  /**
   * A drone (Royal Match's propeller): clears its 4 neighbours, takes off and hits one goal cell; carrying a rocket
   * or a meteor, it fires that there instead.
   */
  droneFly(w: Wave, from: number, t: number, carry: Sp, col: number) {
    const to = this.target(w, from);
    if (to < 0) return;
    w.claimed.add(to);
    const [ra, ca] = this.rc(from), [rb, cb] = this.rc(to);
    const d = T.droneFly + 0.03 * Math.hypot(ra - rb, ca - cb);
    w.res.events.push({ t, type: 'drone', from, to, d, carry, c: col });
    const land = t + d;
    if (carry === 'rh' || carry === 'rv') this.fireLine(w, to, carry === 'rh' ? 'h' : 'v', land, col);
    else if (carry === 'meteor') this.blast(w, to, 1, land, col);
    w.hit(to, land, false);
  }
  /**
   * Where a drone or a power aims: a goal you still need (a crate, an ice cell, a crystal of a needed colour), the
   * lowest first, then any crystal. Cells already being hit this wave are skipped.
   */
  target(w: Wave | null, from: number): number {
    const score = (i: number) => {
      const x = this.cells[i];
      if (x.hole || (w && (w.claimed.has(i) || w.hits.has(i)))) return -1;
      let s = 0;
      for (let gi = 0; gi < this.goals.length; gi++) {
        if (this.left[gi] <= 0) continue;
        const g = this.goals[gi];
        if (g.kind === 'crate' && x.crate) s = Math.max(s, 5);
        if (g.kind === 'ice' && x.ice && x.p) s = Math.max(s, 4);
        if (g.kind === 'goo' && x.goo) s = Math.max(s, 5);
        if (g.kind === 'color' && x.p?.kind === 'gem' && x.p.c === g.c && !x.p.sp) s = Math.max(s, 3);
      }
      // a countdown meteor about to go off comes first
      if (x.p?.kind === 'count') s = Math.max(s, (x.p.n ?? COUNT_RESET) <= 3 ? 6 : 3.5);
      if (!s && x.p?.kind === 'gem' && !x.p.sp) s = 1;
      if (!s) return -1;
      return s + this.rc(i)[0] * 0.01 + this.rand() * 0.005;
    };
    let best = -1, bs = -1;
    for (let i = 0; i < this.cells.length; i++) { if (i === from) continue; const s = score(i); if (s > bs) { bs = s; best = i; } }
    return best;
  }

  // ---------- falling ----------
  /**
   * Pieces fall into empty cells, new ones drop in from the top (crates and holes block the way; a cell under one fills
   * from the side, diagonally). Pods that reach the bottom are freed, and the board falls again. Returns when still.
   */
  fall(res: Result, t0: number): number {
    let t = t0;
    for (let round = 0; round < 6; round++) {
      const paths = new Map<number, { p: Piece; path: number[]; startRow: number; spawn: boolean }>();
      const track = (p: Piece, from: number, to: number) => {
        let e = paths.get(p.id);
        if (!e) { e = { p, path: [from], startRow: this.rc(from)[0], spawn: false }; paths.set(p.id, e); }
        e.path.push(to);
      };
      const spawnCount = new Array(this.cols).fill(0);
      for (let step = 0; step < 200; step++) {
        let moved = false;
        // straight down (or through a wormhole), bottom first; frozen crystals stay
        for (let r = this.rows - 1; r >= 0; r--) for (let c = 0; c < this.cols; c++) {
          const i = this.idx(r, c), j = this.below(i);
          if (j < 0 || !this.cells[i].p || !this.open(i) || this.locked(i) || !this.open(j) || this.cells[j].p) continue;
          const p = this.cells[i].p!;
          this.cells[j].p = p; this.cells[i].p = null;
          track(p, i, j);
          moved = true;
        }
        // new pieces drop in at the top of each column
        for (let c = 0; c < this.cols; c++) {
          const i = this.idx(0, c);
          if (!this.open(i) || this.cells[i].p || this.cells[i].worm === 'out') continue;
          const p = this.spawnPiece();
          this.cells[i].p = p;
          spawnCount[c] += 1;
          paths.set(p.id, { p, path: [i], startRow: -spawnCount[c], spawn: true });
          moved = true;
        }
        if (moved) continue;
        // still empty under a block: fill from the side (diagonal)
        for (let r = this.rows - 1; r >= 1 && !moved; r--) for (let c = 0; c < this.cols && !moved; c++) {
          const j = this.idx(r, c);
          if (!this.open(j) || this.cells[j].p) continue;
          if (this.canFillFromAbove(j)) continue;
          for (const dc of [-1, 1]) {
            const cc = c + dc;
            if (!this.inside(r - 1, cc)) continue;
            const i = this.idx(r - 1, cc);
            const p = this.cells[i].p;
            if (!p || !this.open(i) || this.locked(i)) continue;
            // only a piece that is not about to fall straight down itself
            const below = this.idx(r, cc);
            if (this.open(below) && !this.cells[below].p) continue;
            this.cells[j].p = p; this.cells[i].p = null;
            track(p, i, j);
            moved = true;
            break;
          }
        }
        if (moved) continue;
        // a cell nothing can drop into (under a wide gap): a piece next to it slides over, if its own cell refills
        for (let j = 0; j < this.cells.length && !moved; j++) {
          if (!this.open(j) || this.cells[j].p || this.canFillFromAbove(j) || this.diagFeed(j)) continue;
          const [r, c] = this.rc(j);
          for (const dc of [1, -1]) {
            if (!this.inside(r, c + dc)) continue;
            const k = this.idx(r, c + dc);
            const p = this.cells[k].p;
            if (!p || !this.open(k) || this.locked(k) || !(this.canFillFromAbove(k) || this.diagFeed(k))) continue;
            this.cells[j].p = p; this.cells[k].p = null;
            track(p, k, j);
            moved = true;
            break;
          }
        }
        if (!moved) break;
      }
      let end = t;
      for (const e of paths.values()) {
        const dist = e.path.length - 1 + (e.spawn ? -e.startRow : 0);
        const d = fallDur(dist);
        res.events.push({ t, type: 'fall', id: e.p.id, path: e.path, startRow: e.startRow, d, spawn: e.spawn ? e.p : undefined });
        end = Math.max(end, t + d);
      }
      t = end + (paths.size ? T.settle : 0);
      // pods at the bottom are freed
      let freed = false;
      for (let i = 0; i < this.cells.length; i++) {
        const p = this.cells[i].p;
        if (p?.kind !== 'pod' || !this.atBottom(i)) continue;
        this.cells[i].p = null;
        res.events.push({ t, type: 'podOut', id: p.id, cell: i, char: p.char });
        res.events.push({ t, type: 'sound', name: 'place' });
        const gi = this.goals.findIndex((g) => g.kind === 'pod');
        if (gi >= 0 && this.left[gi] > 0) {
          this.left[gi] -= 1;
          res.events.push({ t: t + T.goalFly, type: 'goal', gi, left: this.left[gi], from: i, c: -2, kind: 'pod', char: p.char });
          res.gains.push(t + T.goalFly);
        }
        freed = true;
      }
      if (!freed) break;
      t += 0.25;
    }
    return t;
  }
  /** where a piece in cell i falls next: the cell under it, or a wormhole's other end (-1: nowhere) */
  below(i: number) {
    if (this.cells[i].worm === 'in') { const w = this.worms.find(([a]) => a === i); if (w) return w[1]; }
    const [r, c] = this.rc(i);
    return r + 1 < this.rows ? this.idx(r + 1, c) : -1;
  }
  /** can cell j be filled diagonally (an open, unfrozen cell above-left or above-right)? */
  private diagFeed(j: number) {
    const [r, c] = this.rc(j);
    if (r === 0) return false;
    for (const dc of [-1, 1]) { if (!this.inside(r - 1, c + dc)) continue; const i = this.idx(r - 1, c + dc); if (this.open(i) && !this.locked(i)) return true; }
    return false;
  }
  /** where cell i is fed from: the cell over it, or a wormhole's in end (-1: the top, new pieces) */
  private above(i: number) {
    if (this.cells[i].worm === 'out') { const w = this.worms.find(([, z]) => z === i); if (w) return w[0]; }
    const [r, c] = this.rc(i);
    return r > 0 ? this.idx(r - 1, c) : -1;
  }
  /** will cell j be filled from straight above (or through its wormhole)? */
  private canFillFromAbove(j: number) {
    let at = j;
    for (let k = this.above(j), guard = 0; k >= 0 && guard < 40; at = k, k = this.above(k), guard++) {
      // (a wormhole's in end drops its pieces elsewhere, not into the cell under it)
      if (!this.open(k) || this.locked(k) || this.below(k) !== at) return false;
      if (this.cells[k].p) return true;
    }
    return true;
  }
  /** a pod is freed here: the bottom row, or a cell with no cell under it (a hole in the board's shape) */
  atBottom(i: number) {
    const [r, c] = this.rc(i);
    return r === this.rows - 1 || this.cells[this.idx(r + 1, c)].hole;
  }
  private spawnPiece(): Piece {
    // a pod now and then while some are still to come (at most 2 on the board)
    if (this.podsLeftToSpawn > 0) {
      let on = 0;
      for (const x of this.cells) if (x.p?.kind === 'pod') on++;
      if (on < 2 && this.rand() < 0.08) return this.newPod();
    }
    // a countdown meteor now and then while some are still to come (at most 2 on the board)
    if (this.countsLeftToSpawn > 0) {
      let on = 0;
      for (const x of this.cells) if (x.p?.kind === 'count') on++;
      if (on < 2 && this.rand() < (on ? 0.03 : 0.06)) return this.newCount();
    }
    return this.newGem(Math.floor(this.rand() * this.colors));
  }

  /** A free shuffle when no swap is left: crystals swap places (specials and pods stay). */
  shuffle(res: Result, t: number): number {
    const cells: number[] = [];
    for (let i = 0; i < this.cells.length; i++) { const p = this.cells[i].p; if (p && p.kind === 'gem' && !p.sp && !this.locked(i)) cells.push(i); }
    const before = cells.map((i) => this.cells[i].p!);
    for (let tries = 0; tries < 80; tries++) {
      const order = [...before];
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      cells.forEach((x, j) => { this.cells[x].p = order[j]; });
      if (this.findGroups().length === 0 && this.anyMove()) {
        const where = new Map(before.map((p, j) => [p.id, cells[j]]));
        res.events.push({ t, type: 'shuffle', moves: order.map((p, j) => ({ id: p.id, from: where.get(p.id)!, to: cells[j] })), d: T.shuffle });
        res.events.push({ t, type: 'sound', name: 'helper' });
        return t + T.shuffle + 0.1;
      }
    }
    // (very rare) new colours instead
    for (const x of cells) this.cells[x].p = this.newGem(Math.floor(this.rand() * this.colors));
    if (!this.anyMove() || this.findGroups().length) return t;
    return t + T.shuffle;
  }
}

export function newResult(): Result { return { ok: false, events: [], end: 0, gains: [], popped: 0, made: 0, fired: 0, cascades: 0, lost: false }; }

/**
 * One wave of hits: matched cells, blasts, specials going off (each at its own time), blockers breaking, goals
 * counted. `resolve()` empties the hit cells on the board and returns when the last pop ends.
 */
export class Wave {
  b: Board;
  res: Result;
  t: number;
  hits = new Map<number, Hit>();
  claimed = new Set<number>();
  morphs: { cell: number; piece: Piece; t: number; from: Piece }[] = [];
  /** cells next to a match (crates, goo, frozen crystals and countdown meteors there take one hit) */
  nearMatch = new Map<number, number>();
  acts: { cell: number; t: number; p: Piece }[] = [];
  anyMatch = false;
  /** pieces already gone this wave (a combo's own two) */
  private gone = new Set<number>();

  constructor(b: Board, res: Result, t: number) { this.b = b; this.res = res; this.t = t; }
  any() { return this.hits.size > 0 || this.morphs.length > 0 || this.acts.length > 0 || this.gone.size > 0; }

  matched(cells: number[], t: number, keepCell: number) {
    this.anyMatch = true;
    for (const x of cells) {
      this.hit(x, t, true);
      this.touchNear(x, t);
    }
    if (keepCell >= 0) this.touchNear(keepCell, t);
  }
  /** the cells next to a matched cell that a match breaks: crates, goo, frozen crystals, countdown meteors */
  private touchNear(x: number, t: number) {
    for (const j of this.b.near(x)) {
      const c = this.b.cells[j];
      if ((c.crate || c.goo || c.ice || c.p?.kind === 'count') && !this.nearMatch.has(j)) this.nearMatch.set(j, t);
    }
  }
  /** a cell is hit at time t (a match, a blast, a rocket, a power) */
  hit(cell: number, t: number, byMatch: boolean) {
    const x = this.b.cells[cell];
    if (!x || x.hole) return;
    const was = this.hits.get(cell);
    if (was && was.t <= t) return;
    this.hits.set(cell, { cell, t, byMatch });
    const p = x.p;
    if (p && p.sp && !this.gone.has(p.id)) {
      // a special in the way goes off (once)
      const a = this.acts.find((q) => q.p.id === p.id);
      if (a) { if (t < a.t) a.t = t; } else this.acts.push({ cell, t, p });
    }
  }
  /** a piece used up right now (a combo's two specials, a swapped Supernova) */
  takeOut(cell: number, t: number, quiet: boolean) {
    const p = this.b.cells[cell].p;
    if (!p) return;
    this.gone.add(p.id);
    this.res.events.push({ t, type: 'pop', id: p.id, cell, c: p.c, sp: p.sp, big: !quiet });
    this.b.cells[cell].p = null;
    this.countColour(p, cell, t);
  }
  /** a special going off at t (from cell, which it may have left) */
  activate(cell: number, t: number, p: Piece) {
    const b = this.b;
    this.res.fired += 1;
    const col = p.c;
    switch (p.sp) {
      case 'rh': b.fireLine(this, cell, 'h', t, col); break;
      case 'rv': b.fireLine(this, cell, 'v', t, col); break;
      case 'meteor':
        if (!p.primed) {
          // first blast: it stays (glowing), falls, and goes off once more next wave
          b.blast(this, cell, 1, t, col);
          p.primed = true;
          this.res.events.push({ t, type: 'fx', name: 'primed', cell, c: col });
        } else {
          b.blast(this, cell, 1, t, col);
          if (!this.hits.has(cell)) this.hits.set(cell, { cell, t, byMatch: false });
        }
        break;
      case 'drone':
        b.blast(this, cell, 0, t, col, true);
        b.droneFly(this, cell, t + 0.08, '', col);
        break;
      case 'nova': {
        const c2 = b.commonColour();
        this.res.events.push({ t, type: 'fx', name: 'nova', cell, c: c2, d: 0.5 });
        b.cellsOfColour(c2).forEach((x, j) => {
          this.res.events.push({ t: t + 0.05 + j * T.boltStep, type: 'bolt', from: cell, to: x, c: c2 });
          this.hit(x, t + 0.12 + j * T.boltStep, false);
        });
        break;
      }
      default: break;
    }
  }

  /** plays out the wave; returns when its last pop is done */
  resolve(): number {
    const b = this.b;
    let end = this.t;
    // specials go off in time order (each may hit more cells, and more specials)
    const doneActs = new Set<number>();
    for (let guard = 0; guard < 400; guard++) {
      const next = this.acts.filter((a) => !doneActs.has(a.p.id)).sort((x, y) => x.t - y.t)[0];
      if (!next) break;
      doneActs.add(next.p.id);
      this.activate(next.cell, next.t, next.p);
    }
    // new specials appear (after the gather)
    for (const m of this.morphs) {
      b.cells[m.cell].p = m.piece;
      this.res.events.push({ t: m.t, type: 'morph', id: m.from.id, cell: m.cell, sp: m.piece.sp, c: m.piece.c });
      // the morph keeps the old piece's id on screen: the new piece takes it over
      m.piece.id = m.from.id;
      this.countColour(m.from, m.cell, m.t, true);
      end = Math.max(end, m.t + 0.15);
    }
    const morphed = new Set(this.morphs.map((m) => m.cell));
    // hits: pop pieces, break ice, damage crates
    for (const h of this.hits.values()) {
      const x = b.cells[h.cell];
      end = Math.max(end, h.t + T.pop);
      if (this.blocker(h.cell, h.t)) continue;
      // a special made here this wave stays
      if (morphed.has(h.cell)) continue;
      const p = x.p;
      if (!p || p.kind === 'pod') continue;
      // a frozen crystal: one layer breaks, the crystal stays
      if (x.ice) { this.breakIce(h.cell, h.t, p.id); continue; }
      if (p.kind === 'count') { this.popCount(h.cell, h.t); continue; }
      // a Meteor after its first blast stays for its second one
      if (p.primed && !this.finalPrimed.has(p.id)) continue;
      x.p = null;
      this.res.events.push({ t: h.t, type: 'pop', id: p.id, cell: h.cell, c: p.c, sp: p.sp });
      this.res.popped += 1;
      this.countColour(p, h.cell, h.t);
    }
    // blockers next to a match (not hit already)
    for (const [cell, t] of this.nearMatch) {
      if (this.hits.has(cell) || morphed.has(cell)) continue;
      const x = b.cells[cell];
      if (this.blocker(cell, t)) { end = Math.max(end, t + T.pop); continue; }
      if (x.ice && x.p) { this.breakIce(cell, t, x.p.id); end = Math.max(end, t + T.pop); continue; }
      if (x.p?.kind === 'count') { this.popCount(cell, t); end = Math.max(end, t + T.pop); }
    }
    if (this.res.popped) this.res.events.push({ t: this.t, type: 'meter', n: this.res.popped });
    return end + 0.02;
  }
  /** primed Meteors on their second blast (removed this wave) */
  private finalPrimed = new Set<number>();

  /** a crate loses a layer, or goo is cleared (true: the cell held one) */
  private blocker(cell: number, t: number) {
    const x = this.b.cells[cell];
    if (x.crate) {
      x.crate -= 1;
      this.res.events.push({ t, type: 'crate', cell, left: x.crate });
      this.goalLayer('crate', cell, t, -3);
      return true;
    }
    if (x.goo) {
      x.goo = false;
      this.res.events.push({ t, type: 'goo', cell, on: false });
      this.goalLayer('goo', cell, t, -5);
      return true;
    }
    return false;
  }
  /** a countdown meteor cleared */
  private popCount(cell: number, t: number) {
    const x = this.b.cells[cell];
    const p = x.p!;
    x.p = null;
    this.res.events.push({ t, type: 'pop', id: p.id, cell, c: p.c, sp: '', big: true });
    this.res.popped += 1;
    this.goalLayer('count', cell, t, -6);
  }
  /** a frozen crystal's ice loses one layer (once a wave); the crystal stays in place */
  private breakIce(cell: number, t: number, id?: number) {
    const x = this.b.cells[cell];
    if (!x.ice) return;
    if (this.iceDone.has(cell)) return;
    this.iceDone.add(cell);
    x.ice -= 1;
    this.res.events.push({ t, type: 'ice', cell, left: x.ice, id });
    this.goalLayer('ice', cell, t, -4);
  }
  private iceDone = new Set<number>();
  private goalLayer(kind: GoalKind, cell: number, t: number, c: number) {
    const b = this.b;
    const gi = b.goals.findIndex((g) => g.kind === kind);
    if (gi < 0 || b.left[gi] <= 0) return;
    b.left[gi] -= 1;
    this.res.events.push({ t: t + T.goalFly, type: 'goal', gi, left: b.left[gi], from: cell, c, kind });
    this.res.gains.push(t + T.goalFly);
  }
  private countColour(p: Piece, cell: number, t: number, morph = false) {
    const b = this.b;
    if (p.kind !== 'gem' || p.c < 0) return;
    const gi = b.goals.findIndex((g) => g.kind === 'color' && g.c === p.c);
    if (gi < 0 || b.left[gi] <= 0) return;
    // a crystal that turns into a special still counts (it was matched)
    void morph;
    b.left[gi] -= 1;
    this.res.events.push({ t: t + T.goalFly, type: 'goal', gi, left: b.left[gi], from: cell, c: p.c, kind: 'color' });
    this.res.gains.push(t + T.goalFly);
  }
  /** marks a primed meteor for removal on its second blast (Board.run calls activate for primed ones) */
  markFinal(p: Piece) { this.finalPrimed.add(p.id); }
}
