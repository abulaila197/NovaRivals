import type { PhotoDef } from './data';

/**
 * Classic jigsaw cut (Yazan picked "Classic jigsaw" 2026-12-03). Every photo is cut on a virtual 900 x 1612 board
 * (its real 9:16-ish ratio); screens scale it with an SVG viewBox. Tabs face a random but fixed way per photo, so the
 * same photo is always cut the same.
 */
export const VW = 900;
export const VH = Math.round((900 * 1376) / 768);

export type Cut = {
  cols: number;
  rows: number;
  cw: number;
  ch: number;
  /** padding around a cell that holds its tabs */
  pad: number;
  /** outline of each piece, in board units */
  paths: string[];
};

/** tab outline in units of the cell's short side, measured from the edge's middle: [along, out] */
const TAB: [number, number][] = [
  [-0.14, 0], [-0.1, 0.02], [-0.2, 0.18], [-0.12, 0.22], [-0.05, 0.28], [0.05, 0.28], [0.12, 0.22], [0.2, 0.18], [0.1, 0.02], [0.14, 0],
];

function seeded(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  let s = (h >>> 0) || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const f = (n: number) => Math.round(n * 10) / 10;

/** one side of a piece, from (x0,y0) to (x1,y1); out: 1 tab out, -1 hole in, 0 flat border */
function side(x0: number, y0: number, x1: number, y1: number, out: number, s: number) {
  if (!out) return `L${f(x1)} ${f(y1)}`;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  // walking clockwise (y down), the outside of the piece is on the left: (uy, -ux)
  const nx = uy * out;
  const ny = -ux * out;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const P = ([a, o]: [number, number]) => `${f(mx + ux * a * s + nx * o * s)} ${f(my + uy * a * s + ny * o * s)}`;
  return `L${P(TAB[0])} C${P(TAB[1])} ${P(TAB[2])} ${P(TAB[3])} C${P(TAB[4])} ${P(TAB[5])} ${P(TAB[6])} C${P(TAB[7])} ${P(TAB[8])} ${P(TAB[9])} L${f(x1)} ${f(y1)}`;
}

const cache = new Map<string, Cut>();

export function cutOf(p: PhotoDef): Cut {
  const hit = cache.get(p.id);
  if (hit) return hit;
  const { cols, rows } = p;
  const cw = VW / cols;
  const ch = VH / rows;
  const s = Math.min(cw, ch);
  const rnd = seeded(p.id);
  // h[r][c]: edge under row r at column c; v[r][c]: edge right of column c in row r. 1 = the tab sticks into the next cell.
  const h = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rnd() < 0.5 ? 1 : -1)));
  const v = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rnd() < 0.5 ? 1 : -1)));
  const paths: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;
      const top = r === 0 ? 0 : -h[r - 1][c];
      const right = c === cols - 1 ? 0 : v[r][c];
      const bottom = r === rows - 1 ? 0 : h[r][c];
      const left = c === 0 ? 0 : -v[r][c - 1];
      paths.push(
        `M${f(x)} ${f(y)}` +
          side(x, y, x + cw, y, top, s) +
          side(x + cw, y, x + cw, y + ch, right, s) +
          side(x + cw, y + ch, x, y + ch, bottom, s) +
          side(x, y + ch, x, y, left, s) +
          'Z',
      );
    }
  }
  const cut: Cut = { cols, rows, cw, ch, pad: s * 0.3, paths };
  cache.set(p.id, cut);
  return cut;
}

/** top-left corner of a piece's cell, in board units */
export const cellXY = (cut: Cut, i: number) => ({ x: (i % cut.cols) * cut.cw, y: Math.floor(i / cut.cols) * cut.ch });
