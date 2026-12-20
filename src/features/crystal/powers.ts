import type { CharId } from '@/features/characters/data';
import { bestMove } from './bot';
import { Board, COLORS, newResult, type Result, type Sp } from './rules';

/**
 * The 15 character powers (Yazan 2026-12-02, all approved): a helpful version of each character's rival effect, growing
 * with star rank. Your power is your main character's. The meter fills from the crystals your own swaps pop; a power
 * costs no move. Each power is resolved like any action (the board's hits, falls and cascades follow) and adds its
 * own motion (fx events) for the engine.
 */
export type PowerId = 'scan' | 'zap' | 'bubbles' | 'repaint' | 'gear' | 'toolbox' | 'slam' | 'gravity' | 'gust' | 'claw' | 'mind' | 'disco' | 'freeze' | 'decree' | 'feathers';
export const POWER_OF: Record<CharId, PowerId> = {
  bibo: 'scan', linky: 'zap', bloop: 'bubbles',
  pixel: 'repaint', sprocket: 'gear', kit: 'toolbox',
  bulwark: 'slam', vex: 'gravity', nimbus: 'gust',
  ember: 'claw', cortex: 'mind', zenith: 'disco',
  argo: 'freeze', sovereign: 'decree', halo: 'feathers',
};
/** crystals your swaps must pop to fill the meter (skins fill it faster, PlayArea) */
export const METER_FULL = 50;
/** the power's banner (face + name) plays this long before the power hits */
export const BANNER_S = 0.9;

/** how much a cell is worth to a power aiming at your goals */
function worth(b: Board, i: number) {
  const x = b.cells[i];
  if (x.hole) return 0;
  let s = 0;
  for (let gi = 0; gi < b.goals.length; gi++) {
    if (b.left[gi] <= 0) continue;
    const g = b.goals[gi];
    if (g.kind === 'crate' && x.crate) s += 3;
    if (g.kind === 'ice' && x.ice) s += 2.5;
    if (g.kind === 'color' && x.p?.kind === 'gem' && x.p.c === g.c) s += 2;
  }
  if (!s && x.p?.kind === 'gem') s = 0.3;
  if (x.p?.sp) s += 1;
  return s;
}
/** the n best goal cells (lowest first on ties), never pods */
function bestCells(b: Board, n: number, skip = new Set<number>()) {
  const all: { i: number; s: number }[] = [];
  for (let i = 0; i < b.cells.length; i++) {
    if (skip.has(i) || b.cells[i].hole || b.cells[i].p?.kind === 'pod') continue;
    if (!b.cells[i].p && !b.cells[i].crate) continue;
    all.push({ i, s: worth(b, i) + b.rc(i)[0] * 0.01 + b.rand() * 0.02 });
  }
  return all.sort((x, y) => y.s - x.s).slice(0, n).map((x) => x.i);
}

export function firePower(b: Board, id: PowerId): Result {
  const res = newResult();
  res.ok = true;
  const t0 = 0.05;
  res.events.push({ t: 0, type: 'sound', name: 'helper' });
  const P = POWERS[id];
  P(b, res, t0);
  return res;
}

type Fn = (b: Board, res: Result, t0: number) => void;
const rowCells = (b: Board, r: number) => Array.from({ length: b.cols }, (_, c) => b.idx(r, c));
const colCells = (b: Board, c: number) => Array.from({ length: b.rows }, (_, r) => b.idx(r, c));
const sum = (b: Board, cells: number[]) => cells.reduce((a, i) => a + worth(b, i), 0);

const POWERS: Record<PowerId, Fn> = {
  // Bibo Visor Scan: a scan beam sweeps down and clears the row with the most goal pieces
  scan(b, res, t0) {
    let best = 0, bs = -1;
    for (let r = 0; r < b.rows; r++) { const s = sum(b, rowCells(b, r)); if (s > bs) { bs = s; best = r; } }
    const cells = rowCells(b, best);
    const land = t0 + 0.35 + best * 0.06;
    res.events.push({ t: t0, type: 'fx', name: 'scan', cells, d: land - t0 + 0.3 });
    b.run(res, land, (w) => cells.forEach((i, j) => w.hit(i, land + j * 0.03, false)));
  },
  // Linky Static Zap: a zap jumps through 8 crystals of the colour you need most
  zap(b, res, t0) {
    const col = b.neededColour();
    let cells = b.cellsOfColour(col);
    if (cells.length < 8) cells = [...cells, ...bestCells(b, 8 - cells.length, new Set(cells))];
    // a path that hops to the nearest next one
    const path: number[] = [];
    let cur = cells.sort((x, y) => b.rc(x)[0] - b.rc(y)[0])[0];
    const left = new Set(cells);
    while (path.length < 8 && cur !== undefined) {
      path.push(cur);
      left.delete(cur);
      const [r, c] = b.rc(cur);
      let nx = -1, nd = 1e9;
      for (const j of left) { const [rr, cc] = b.rc(j); const d = Math.hypot(rr - r, cc - c); if (d < nd) { nd = d; nx = j; } }
      cur = nx >= 0 ? nx : (undefined as unknown as number);
    }
    res.events.push({ t: t0, type: 'fx', name: 'zapStart', cell: path[0], c: col, d: 0.3 });
    b.run(res, t0 + 0.3, (w) => path.forEach((i, j) => {
      const t = t0 + 0.3 + j * 0.09;
      if (j) res.events.push({ t, type: 'bolt', from: path[j - 1], to: i, c: col });
      w.hit(i, t + 0.03, false);
    }));
  },
  // Bloop Bubble Pop: 8 bubbles float up from the bottom and pop 8 goal pieces
  bubbles(b, res, t0) {
    const cells = bestCells(b, 8);
    let last = t0;
    b.run(res, t0, (w) => cells.forEach((i, j) => {
      const rise = 0.45 + (b.rows - b.rc(i)[0]) * 0.05;
      const t = t0 + j * 0.07 + rise;
      res.events.push({ t: t0 + j * 0.07, type: 'fx', name: 'bubble', cell: i, d: rise });
      w.hit(i, t, false);
      last = Math.max(last, t);
    }));
  },
  // Pixel Repaint: 6 crystals turn into the colour you need most, set where they make lines
  repaint(b, res, t0) {
    const col = b.neededColour();
    const picked: number[] = [];
    const cands: { i: number; s: number }[] = [];
    for (let i = 0; i < b.cells.length; i++) {
      const p = b.cells[i].p;
      if (!p || p.kind !== 'gem' || p.sp || p.c === col) continue;
      // would this one make a line in the needed colour?
      const old = p.c;
      p.c = col;
      const s = (b.lineAt(i) ? 3 : 0) + b.rand();
      p.c = old;
      cands.push({ i, s });
    }
    cands.sort((x, y) => y.s - x.s);
    for (const c of cands) {
      if (picked.length >= 6) break;
      const p = b.cells[c.i].p!;
      p.c = col;
      picked.push(c.i);
    }
    picked.forEach((i, j) => {
      const p = b.cells[i].p!;
      res.events.push({ t: t0 + j * 0.08, type: 'fx', name: 'pixel', cell: i, c: col, d: 0.4 });
      res.events.push({ t: t0 + 0.2 + j * 0.08, type: 'morph', id: p.id, cell: i, sp: '', c: col });
    });
    const go = t0 + 0.35 + picked.length * 0.08;
    // nothing lined up: the 6 repainted crystals pop instead, so the power always does something
    if (!b.findGroups().length) { b.run(res, go, (w) => picked.forEach((i, j) => w.hit(i, go + j * 0.05, false))); return; }
    b.run(res, go, null);
  },
  // Sprocket Gear Grind: a gear rolls along a full row and a full column at the busiest spot
  gear(b, res, t0) {
    let best = 0, bs = -1;
    for (let i = 0; i < b.cells.length; i++) {
      if (b.cells[i].hole) continue;
      const [r, c] = b.rc(i);
      const s = sum(b, rowCells(b, r)) + sum(b, colCells(b, c));
      if (s > bs) { bs = s; best = i; }
    }
    const [r0, c0] = b.rc(best);
    res.events.push({ t: t0, type: 'fx', name: 'gear', cell: best, d: 0.9 });
    const go = t0 + 0.25;
    b.run(res, go, (w) => {
      w.hit(best, go, false);
      for (let c = 0; c < b.cols; c++) if (c !== c0) w.hit(b.idx(r0, c), go + Math.abs(c - c0) * 0.06, false);
      for (let r = 0; r < b.rows; r++) if (r !== r0) w.hit(b.idx(r, c0), go + Math.abs(r - r0) * 0.06, false);
    });
  },
  // Kit Toolbox: one hit on every ice and crate, and 4 goal pieces hammered
  toolbox(b, res, t0) {
    const blockers: number[] = [];
    for (let i = 0; i < b.cells.length; i++) if (b.cells[i].crate || b.cells[i].ice) blockers.push(i);
    const extra = bestCells(b, 4, new Set(blockers));
    const all = [...blockers, ...extra];
    b.run(res, t0, (w) => all.forEach((i, j) => {
      const t = t0 + 0.15 + j * 0.05;
      res.events.push({ t: t - 0.15, type: 'fx', name: 'tool', cell: i, d: 0.3 });
      w.hit(i, t, false);
    }));
  },
  // Bulwark Shield Slam: the shield drops on the thickest 4x4 of goal pieces
  slam(b, res, t0) {
    let best = 0, bs = -1;
    for (let r = 0; r + 3 < b.rows + 1; r++) for (let c = 0; c + 3 < b.cols + 1; c++) {
      let s = 0;
      for (let dr = 0; dr < 4; dr++) for (let dc = 0; dc < 4; dc++) if (b.inside(r + dr, c + dc)) s += worth(b, b.idx(r + dr, c + dc));
      if (s > bs) { bs = s; best = b.idx(r, c); }
    }
    const [r0, c0] = b.rc(best);
    const land = t0 + 0.5;
    const cells: number[] = [];
    for (let dr = 0; dr < 4; dr++) for (let dc = 0; dc < 4; dc++) if (b.inside(r0 + dr, c0 + dc)) cells.push(b.idx(r0 + dr, c0 + dc));
    res.events.push({ t: t0, type: 'fx', name: 'slam', cell: best, cells, d: 0.8 });
    res.events.push({ t: land, type: 'sound', name: 'boom' });
    b.run(res, land, (w) => cells.forEach((i) => w.hit(i, land + 0.02, false)));
  },
  // Vex Zero Gravity: everything floats and lands in a new order that sets off at least 3 matches
  gravity(b, res, t0) {
    const cells: number[] = [];
    for (let i = 0; i < b.cells.length; i++) { const p = b.cells[i].p; if (p && p.kind === 'gem' && !p.sp) cells.push(i); }
    const before = cells.map((i) => b.cells[i].p!);
    let bestOrder = before, bestN = -1;
    const need = b.neededColour();
    for (let tries = 0; tries < 160; tries++) {
      const order = [...before];
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(b.rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      cells.forEach((x, j) => { b.cells[x].p = order[j]; });
      const gs = b.findGroups();
      const n = gs.length + gs.filter((g) => g.c === need).length * 0.5;
      if (n > bestN) { bestN = n; bestOrder = order; }
      if (gs.length >= 6) break;
    }
    cells.forEach((x, j) => { b.cells[x].p = bestOrder[j]; });
    const where = new Map(before.map((p, j) => [p.id, cells[j]]));
    res.events.push({ t: t0, type: 'fx', name: 'float', d: 0.7 });
    res.events.push({ t: t0 + 0.55, type: 'shuffle', moves: bestOrder.map((p, j) => ({ id: p.id, from: where.get(p.id)!, to: cells[j] })), d: 0.55 });
    b.run(res, t0 + 1.15, null);
  },
  // Nimbus Wind Gust: clears the 2 columns with the most goal pieces
  gust(b, res, t0) {
    const scored = Array.from({ length: b.cols }, (_, c) => ({ c, s: sum(b, colCells(b, c)) + b.rand() * 0.01 })).sort((x, y) => y.s - x.s);
    const cols = scored.slice(0, 2).map((x) => x.c);
    const cells = cols.flatMap((c) => colCells(b, c));
    res.events.push({ t: t0, type: 'fx', name: 'gust', cells, d: 0.9 });
    const go = t0 + 0.3;
    b.run(res, go, (w) => cols.forEach((c, k) => colCells(b, c).forEach((i, r) => w.hit(i, go + k * 0.1 + r * 0.035, false))));
  },
  // Ember Claw Slash: 3 diagonal claw lines across the board
  claw(b, res, t0) {
    // the best diagonal (down-right), then the two beside it (2 apart)
    let best = 0, bs = -1;
    for (let k = -(b.rows - 2); k <= b.cols - 2; k++) {
      let s = 0;
      for (let d = -1; d <= 1; d++) for (const i of diag(b, k + d * 2)) s += worth(b, i);
      if (s > bs) { bs = s; best = k; }
    }
    const lines = [best - 2, best, best + 2].map((k) => diag(b, k)).filter((l) => l.length);
    const go = t0 + 0.2;
    lines.forEach((l, j) => res.events.push({ t: t0 + j * 0.12, type: 'fx', name: 'claw', cells: l, d: 0.45 }));
    b.run(res, go, (w) => lines.forEach((l, j) => l.forEach((i, s) => w.hit(i, go + j * 0.12 + s * 0.025, false))));
  },
  // Cortex Mind Read: plays the 2 best swaps for you (they don't use your moves)
  mind(b, res, t0) {
    res.events.push({ t: t0, type: 'fx', name: 'mind', d: 0.6 });
    let t = t0 + 0.5;
    for (let k = 0; k < 2; k++) {
      const m = bestMove(b);
      if (!m) break;
      res.events.push({ t, type: 'fx', name: 'mindPick', cells: [m[0], m[1]], d: 0.35 });
      t += 0.35;
      const r = b.act(m[0], m[1], false);
      for (const e of r.events) res.events.push({ ...e, t: e.t + t } as typeof e);
      for (const g of r.gains) res.gains.push(g + t);
      res.popped += r.popped; res.made += r.made; res.fired += r.fired; res.cascades += r.cascades;
      t += r.end + 0.1;
    }
    res.end = Math.max(res.end, t);
  },
  // Zenith Disco Drop: the disco ball turns 4 crystals into Rockets and Meteors (they stay for you to use)
  disco(b, res, t0) {
    const cells = bestCells(b, 12).filter((i) => b.cells[i].p?.kind === 'gem' && !b.cells[i].p!.sp && b.cells[i].p!.c >= 0).slice(0, 4);
    res.events.push({ t: t0, type: 'fx', name: 'disco', cells, d: 1.2 });
    const kinds: Sp[] = ['rh', 'meteor', 'rv', 'meteor'];
    cells.forEach((i, j) => {
      const p = b.cells[i].p!;
      p.sp = kinds[j % 4];
      res.events.push({ t: t0 + 0.55 + j * 0.12, type: 'morph', id: p.id, cell: i, sp: p.sp, c: p.c });
    });
    res.end = t0 + 0.55 + cells.length * 0.12 + 0.3;
    res.made += cells.length;
  },
  // Argo Freeze Blast (5 stars, as strong as Sovereign's): every crystal of the colour you need most freezes, then
  // shatters, and its ice shards break the 8 cells around it too
  freeze(b, res, t0) {
    const col = b.neededColour();
    const cells = b.cellsOfColour(col);
    res.events.push({ t: t0, type: 'fx', name: 'freeze', cells, c: col, d: 0.8 });
    const go = t0 + 0.75;
    res.events.push({ t: go, type: 'sound', name: 'boom' });
    const around = new Set<number>();
    for (const i of cells) {
      const [r, c] = b.rc(i);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (!b.inside(r + dr, c + dc)) continue;
        const n = b.idx(r + dr, c + dc);
        if (!cells.includes(n) && !b.cells[n].hole && b.cells[n].p?.kind !== 'pod') around.add(n);
      }
    }
    b.run(res, go, (w) => {
      cells.forEach((i, j) => w.hit(i, go + j * 0.015, false));
      [...around].forEach((i, j) => w.hit(i, go + 0.12 + j * 0.01, false));
    });
  },
  // Sovereign Royal Decree: every crystal of the colour you need most turns into a Rocket and fires
  decree(b, res, t0) {
    const col = b.neededColour();
    const cells = b.cellsOfColour(col);
    res.events.push({ t: t0, type: 'fx', name: 'crown', d: 0.7, c: col });
    cells.forEach((i, j) => {
      const p = b.cells[i].p!;
      p.sp = b.rand() < 0.5 ? 'rh' : 'rv';
      res.events.push({ t: t0 + 0.45 + j * 0.03, type: 'morph', id: p.id, cell: i, sp: p.sp, c: col });
    });
    const go = t0 + 0.6 + cells.length * 0.03;
    b.run(res, go, (w) => cells.forEach((i, j) => w.hit(i, go + j * 0.07, false)));
  },
  // Halo Feather Storm (5 stars, as strong as Sovereign's): 16 feathers, each pierces a goal piece or a blocker and
  // the cell under it
  feathers(b, res, t0) {
    const cells = bestCells(b, 16);
    b.run(res, t0, (w) => cells.forEach((i, j) => {
      const fly = 0.55 + b.rc(i)[0] * 0.03;
      const at = t0 + j * 0.05 + fly;
      res.events.push({ t: t0 + j * 0.05, type: 'fx', name: 'feather', cell: i, d: fly, dir: j % 2 ? 1 : -1 });
      w.hit(i, at, false);
      const [r, c] = b.rc(i);
      if (b.inside(r + 1, c)) { const n = b.idx(r + 1, c); if (!b.cells[n].hole && b.cells[n].p?.kind !== 'pod') w.hit(n, at + 0.04, false); }
    }));
  },
};

/** one down-right diagonal: cells with col - row = k */
function diag(b: Board, k: number) {
  const out: number[] = [];
  for (let r = 0; r < b.rows; r++) { const c = r + k; if (c >= 0 && c < b.cols && !b.cells[b.idx(r, c)].hole) out.push(b.idx(r, c)); }
  return out;
}
void COLORS;
