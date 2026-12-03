import { nbrs, type StarLevel } from './levels';

/**
 * Star Links rules for drawing (Yazan 2026-11-28, reviewed before building):
 * 1. Each pair of faces is linked by one trail: up/down/left/right only, never through another face.
 * 2. Win = every pair linked and every tile filled (any correct full board counts; each level has one answer anyway).
 * 3. Dragging from a face starts a new trail from it (its old trail goes). Dragging from a trail's tile continues from
 *    there (the part after it goes). Dragging back over your own trail shortens it.
 * 4. Drawing into another trail cuts it at that tile: it keeps the part on its own face's side. While the finger is
 *    still down, backing out gives the cut trail back (it is only cut for real when the finger lifts).
 * 5. A trail stops at its twin. A face tapped with no drag clears that trail.
 *
 * A trail is stored as its tiles in order, starting at the face it was drawn from.
 */
export type Paths = number[][];

export const empty = (lv: StarLevel): Paths => lv.ends.map(() => []);

/** trail k of each face tile (faces never change owner) */
export function faceOwner(lv: StarLevel) {
  const m = new Map<number, number>();
  lv.ends.forEach(([a, b], k) => { m.set(a, k); m.set(b, k); });
  return m;
}

export function isLinked(lv: StarLevel, p: number[], k: number) {
  if (p.length < 2) return false;
  const [a, b] = lv.ends[k];
  const s = p[0];
  const e = p[p.length - 1];
  return (s === a && e === b) || (s === b && e === a);
}

/** Correct = linked along the answer's route (the chase and the helpers count these). */
export function isCorrect(lv: StarLevel, p: number[], k: number) {
  if (!isLinked(lv, p, k) || p.length !== lv.paths[k].length) return false;
  return p.every((c) => lv.sol[c] === k);
}

/** owner of every tile: trail index or -1 */
export function owners(lv: StarLevel, paths: Paths) {
  const o = new Array<number>(lv.n * lv.n).fill(-1);
  paths.forEach((p, k) => { for (const c of p) o[c] = k; });
  return o;
}

export function isSolved(lv: StarLevel, paths: Paths) {
  if (!paths.every((p, k) => isLinked(lv, p, k))) return false;
  return owners(lv, paths).every((x) => x >= 0);
}

/** A drag in progress: the trail being drawn, and the other trails as they were when the finger went down. */
export type Drag = { k: number; cur: number[]; snap: Paths };

/** Finger down on a tile: which trail it picks up, or null (an empty tile, nothing happens). */
export function startDrag(lv: StarLevel, paths: Paths, cell: number): Drag | null {
  const fo = faceOwner(lv).get(cell);
  if (fo !== undefined) return { k: fo, cur: [cell], snap: paths.map((p, j) => (j === fo ? [] : p)) };
  const k = paths.findIndex((p) => p.includes(cell));
  if (k < 0) return null;
  const p = paths[k];
  return { k, cur: p.slice(0, p.indexOf(cell) + 1), snap: paths.map((q, j) => (j === k ? [] : q)) };
}

/** One step of the finger to a tile next to the trail's end. Returns the new trail (unchanged when not allowed). */
function step(lv: StarLevel, d: Drag, cell: number): number[] {
  const cur = d.cur;
  const at = cur.indexOf(cell);
  // back over its own trail: shorten
  if (at >= 0) return cur.slice(0, at + 1);
  const head = cur[cur.length - 1];
  if (!nbrs(lv.n, head).includes(cell)) return cur;
  // a linked trail stops at its twin
  if (isLinked(lv, cur, d.k)) return cur;
  const fo = faceOwner(lv).get(cell);
  if (fo !== undefined && fo !== d.k) return cur;
  return [...cur, cell];
}

/** The finger moved to `cell` (maybe several tiles away on a quick drag): walk there tile by tile. */
export function moveDrag(lv: StarLevel, d: Drag, cell: number): Drag {
  const n = lv.n;
  let cur = d.cur;
  for (let guard = 0; guard < 2 * n; guard++) {
    const head = cur[cur.length - 1];
    if (head === cell || cur.includes(cell)) { cur = step(lv, { ...d, cur }, cell); break; }
    const hr = Math.floor(head / n);
    const hc = head % n;
    const tr = Math.floor(cell / n);
    const tc = cell % n;
    const dr = tr - hr;
    const dc = tc - hc;
    const next = Math.abs(dr) >= Math.abs(dc) ? head + Math.sign(dr) * n : head + Math.sign(dc);
    const moved = step(lv, { ...d, cur }, next);
    if (moved === cur) break;
    cur = moved;
  }
  return { ...d, cur };
}

/** What the board shows during a drag: the trail being drawn, and the others cut where it crosses them. */
export function compose(d: Drag): Paths {
  const mine = new Set(d.cur);
  return d.snap.map((p, j) => {
    if (j === d.k) return d.cur;
    const cut = p.findIndex((c) => mine.has(c));
    return cut < 0 ? p : p.slice(0, cut);
  });
}

/** Finger up: the drag becomes the board. A face tapped with no drag clears its trail. */
export function endDrag(d: Drag): Paths {
  const out = compose(d);
  if (out[d.k].length <= 1) out[d.k] = [];
  return out;
}

/** Puts trail k on its answer route, cutting any trail in its way (Reveal helper, Co-op teammate). */
export function placeAnswer(lv: StarLevel, paths: Paths, k: number): Paths {
  return compose({ k, cur: lv.paths[k], snap: paths.map((p, j) => (j === k ? [] : p)) });
}

/** Removes every wrong part: each trail keeps only its tiles from its face up to the first tile off the answer. */
export function fixWrong(lv: StarLevel, paths: Paths): { paths: Paths; removed: number } {
  let removed = 0;
  const out = paths.map((p, k) => {
    const bad = p.findIndex((c) => lv.sol[c] !== k);
    if (bad < 0) return p;
    removed += p.length - bad;
    return bad <= 1 ? [] : p.slice(0, bad);
  });
  return { paths: out, removed };
}
