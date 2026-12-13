/** Cell marks on a Moon Camp board. */
export type Mark = 0 | 1 | 2 | 3; // 0 empty, 1 X, 2 placed (always correct: a wrong place is taken back), 3 boulder
export type Cell = [number, number];

export const key = (r: number, c: number) => r * 16 + c;

/** Cells a placed stamp rules out: same row, column, sector, and the 8 around it. */
function blockedBy(n: number, reg: number[][], r: number, c: number, rr: number, cc: number) {
  return rr === r || cc === c || reg[rr][cc] === reg[r][c] || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1);
}

/** What the Scan helper found: the rule, the tiles it marks X (or the one tile it points to), and the tiles the rule
 * comes from (they glow while the reason shows). */
export type ScanKind =
  | 'clear' | 'placeSector' | 'placeRow' | 'placeCol'
  | 'sectorRow' | 'sectorCol' | 'rowSector' | 'colSector'
  | 'touchSector' | 'touchRow' | 'touchCol' | 'group';
export type ScanResult = { kind: ScanKind; xs: Cell[]; place?: Cell; from: Cell[] };

type Unit = { kind: 'sector' | 'row' | 'col'; i: number; cells: Cell[] };

/**
 * Scan helper (Yazan 2026-11-28, Zoodoku-style): finds the simplest rule a person could use right now and returns
 * the tiles it rules out. Same rules, same order as the level checker (tools/moon-camp/human.py):
 * a placed face clears its lines, colour and neighbours; a colour/row/column with one free tile left; a colour stuck in
 * one row/column (or a row/column stuck in one colour); a tile that would block a whole colour/row/column; k colours
 * stuck in k rows/columns. Never marks a solution tile, even when the player's own X marks are wrong.
 */
export function scan(n: number, reg: number[][], sol: number[], marks: Mark[][], max = 6): ScanResult | null {
  const placed: Cell[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (marks[r][c] === 2) placed.push([r, c]);
  const open = (r: number, c: number) => marks[r][c] === 0;
  const notSol = (cells: Cell[]) => cells.filter(([r, c]) => sol[r] !== c);
  const all = (f: (r: number, c: number) => boolean) => {
    const out: Cell[] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (f(r, c)) out.push([r, c]);
    return out;
  };
  const found = (kind: ScanKind, xs: Cell[], from: Cell[]): ScanResult | null => {
    const ok = notSol(xs).slice(0, max);
    return ok.length ? { kind, xs: ok, from } : null;
  };

  // 1. a placed face clears its row, column, colour and the 8 tiles around it
  for (const [pr, pc] of placed) {
    const res = found('clear', all((r, c) => open(r, c) && blockedBy(n, reg, pr, pc, r, c)), [[pr, pc]]);
    if (res) return res;
  }

  // free tiles = open and not ruled out by a placed face
  const isFree = (r: number, c: number) => open(r, c) && !placed.some(([pr, pc]) => blockedBy(n, reg, pr, pc, r, c));
  const free = all(isFree);
  const doneS = new Set(placed.map(([r, c]) => reg[r][c]));
  const doneR = new Set(placed.map(([r]) => r));
  const doneC = new Set(placed.map(([, c]) => c));
  const units: Unit[] = [];
  for (let g = 0; g < n; g++) if (!doneS.has(g)) units.push({ kind: 'sector', i: g, cells: free.filter(([r, c]) => reg[r][c] === g) });
  for (let r = 0; r < n; r++) if (!doneR.has(r)) units.push({ kind: 'row', i: r, cells: free.filter(([rr]) => rr === r) });
  for (let c = 0; c < n; c++) if (!doneC.has(c)) units.push({ kind: 'col', i: c, cells: free.filter(([, cc]) => cc === c) });
  const sectorCells = (g: number) => all((r, c) => reg[r][c] === g);
  const unitCells = (u: Unit) => (u.kind === 'sector' ? sectorCells(u.i) : u.kind === 'row' ? all((r) => r === u.i) : all((_, c) => c === u.i));

  // 2. one free tile left: point to it (the player places the face)
  for (const u of units) {
    if (u.cells.length !== 1) continue;
    const [r, c] = u.cells[0];
    if (sol[r] !== c) continue;
    return { kind: u.kind === 'sector' ? 'placeSector' : u.kind === 'row' ? 'placeRow' : 'placeCol', xs: [], place: [r, c], from: unitCells(u) };
  }

  // 3. a colour stuck in one line takes that line; a line stuck in one colour takes that colour
  for (const u of units) {
    if (!u.cells.length) continue;
    if (u.kind === 'sector') {
      const rows = new Set(u.cells.map(([r]) => r));
      const cols = new Set(u.cells.map(([, c]) => c));
      if (rows.size === 1) {
        const r0 = [...rows][0];
        const res = found('sectorRow', free.filter(([r, c]) => r === r0 && reg[r][c] !== u.i), sectorCells(u.i));
        if (res) return res;
      }
      if (cols.size === 1) {
        const c0 = [...cols][0];
        const res = found('sectorCol', free.filter(([r, c]) => c === c0 && reg[r][c] !== u.i), sectorCells(u.i));
        if (res) return res;
      }
    } else {
      const secs = new Set(u.cells.map(([r, c]) => reg[r][c]));
      if (secs.size === 1) {
        const g = [...secs][0];
        const res = found(u.kind === 'row' ? 'rowSector' : 'colSector', free.filter(([r, c]) => reg[r][c] === g && (u.kind === 'row' ? r : c) !== u.i), unitCells(u));
        if (res) return res;
      }
    }
  }

  // 4. a face on this tile would leave a colour/row/column with no room
  for (const [r, c] of free) {
    if (sol[r] === c) continue;
    for (const u of units) {
      if (!u.cells.length || u.cells.some(([rr, cc]) => rr === r && cc === c)) continue;
      if (u.cells.every(([rr, cc]) => blockedBy(n, reg, r, c, rr, cc)))
        return { kind: u.kind === 'sector' ? 'touchSector' : u.kind === 'row' ? 'touchRow' : 'touchCol', xs: [[r, c]], from: u.cells };
    }
  }

  // 5. k colours stuck in k rows (or columns) take those lines
  const secs = units.filter((u) => u.kind === 'sector' && u.cells.length);
  const combos = (k: number, start = 0, acc: Unit[] = []): Unit[][] =>
    acc.length === k ? [acc] : secs.slice(start).flatMap((u, j) => combos(k, start + j + 1, [...acc, u]));
  for (const k of [2, 3]) {
    for (const combo of combos(k)) {
      const cells = combo.flatMap((u) => u.cells);
      const gs = new Set(combo.map((u) => u.i));
      for (const axis of [0, 1] as const) {
        const lines = new Set(cells.map((x) => x[axis]));
        if (lines.size !== k) continue;
        const res = found('group', free.filter((x) => lines.has(x[axis]) && !gs.has(reg[x[0]][x[1]])), combo.flatMap((u) => sectorCells(u.i)));
        if (res) return res;
      }
    }
  }
  return null;
}

/** Fix helper: the X marks sitting on a tile that holds a stamp in the solution. */
export function wrongXs(n: number, sol: number[], marks: Mark[][]): Cell[] {
  const out: Cell[] = [];
  for (let r = 0; r < n; r++) if (marks[r][sol[r]] === 1) out.push([r, sol[r]]);
  return out;
}

/** Cells along a straight path between two cells (so a fast slide never skips a tile). */
export function line(a: Cell, b: Cell): Cell[] {
  const out: Cell[] = [];
  const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  for (let i = 1; i <= steps; i++) out.push([Math.round(a[0] + ((b[0] - a[0]) * i) / steps), Math.round(a[1] + ((b[1] - a[1]) * i) / steps)]);
  return out;
}
