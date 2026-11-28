/** Cell marks on a Moon Camp board. */
export type Mark = 0 | 1 | 2; // 0 empty, 1 X, 2 placed (always correct: a wrong place is taken back)
export type Cell = [number, number];

export const key = (r: number, c: number) => r * 16 + c;

/** Cells a placed stamp rules out: same row, column, sector, and the 8 around it. */
function blockedBy(n: number, reg: number[][], r: number, c: number, rr: number, cc: number) {
  return rr === r || cc === c || reg[rr][cc] === reg[r][c] || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1);
}

/**
 * Scan helper: uses only the puzzle rules on what is on the board now to find tiles that can be marked X.
 * Tries, in order: tiles ruled out by placed stamps; rows/columns a sector is squeezed into; tiles that would leave a
 * sector with no room. Returns a few tiles from the first rule that finds any. Never returns a solution tile.
 */
export function scan(n: number, reg: number[][], sol: number[], marks: Mark[][], max = 4): Cell[] {
  const placed: Cell[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (marks[r][c] === 2) placed.push([r, c]);
  const open = (r: number, c: number) => marks[r][c] === 0;
  const safe = (cells: Cell[]) => cells.filter(([r, c]) => sol[r] !== c);
  const take = (cells: Cell[]) => {
    const seen = new Set<number>();
    return safe(cells).filter(([r, c]) => (seen.has(key(r, c)) ? false : (seen.add(key(r, c)), true))).slice(0, max);
  };

  // 1. ruled out by a placed stamp
  for (const [pr, pc] of placed) {
    const out: Cell[] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (open(r, c) && !(r === pr && c === pc) && blockedBy(n, reg, pr, pc, r, c)) out.push([r, c]);
    const t = take(out);
    if (t.length) return t;
  }

  // candidates still possible for each sector (open, not blocked by placed stamps)
  const free = (r: number, c: number) => open(r, c) && !placed.some(([pr, pc]) => blockedBy(n, reg, pr, pc, r, c));
  const doneSectors = new Set(placed.map(([r, c]) => reg[r][c]));
  const cand: Cell[][] = Array.from({ length: n }, () => []);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (free(r, c)) cand[reg[r][c]].push([r, c]);

  // 2. a sector squeezed into one row or one column takes it: X the rest of that row/column
  for (let g = 0; g < n; g++) {
    if (doneSectors.has(g) || !cand[g].length) continue;
    const rows = new Set(cand[g].map(([r]) => r));
    const cols = new Set(cand[g].map(([, c]) => c));
    const out: Cell[] = [];
    if (rows.size === 1) { const r = [...rows][0]; for (let c = 0; c < n; c++) if (open(r, c) && reg[r][c] !== g) out.push([r, c]); }
    if (cols.size === 1) { const c = [...cols][0]; for (let r = 0; r < n; r++) if (open(r, c) && reg[r][c] !== g) out.push([r, c]); }
    const t = take(out);
    if (t.length) return t;
  }

  // 3. a tile whose stamp would leave some other sector with no room
  const out: Cell[] = [];
  for (let r = 0; r < n && out.length < max; r++)
    for (let c = 0; c < n && out.length < max; c++) {
      if (!free(r, c)) continue;
      for (let g = 0; g < n; g++) {
        if (g === reg[r][c] || doneSectors.has(g) || !cand[g].length) continue;
        if (cand[g].every(([rr, cc]) => blockedBy(n, reg, r, c, rr, cc))) { out.push([r, c]); break; }
      }
    }
  const t = take(out);
  if (t.length) return t;

  // 4. nothing found by a simple rule: still mark a couple of tiles that can never hold a stamp
  const rest: Cell[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (open(r, c) && sol[r] !== c) rest.push([r, c]);
  return rest.sort(() => Math.random() - 0.5).slice(0, 2);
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
