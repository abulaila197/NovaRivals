import { ALL_PHOTOS, OLD_COUNTS, PHOTO_BY_ID, gridOf, pieceCount, type PhotoDef } from './data';

/**
 * got: pieces won per photo; placed: pieces put on the board; done: finished photos whose Sparks were collected;
 * counts: the piece count of every photo when this was saved, so a photo cut differently later can be carried over
 */
export type AlbumsSave = { got: Record<string, number[]>; placed: Record<string, number[]>; done: string[]; counts: Record<string, number> };

const COUNTS: Record<string, number> = Object.fromEntries(ALL_PHOTOS.map((p) => [p.id, pieceCount(p)]));
const all = (n: number) => Array.from({ length: n }, (_, i) => i);

/** a part of `from` pieces as the same share of `to` pieces: something stays something, and only a full set is full */
const share = (part: number, from: number, to: number) => (part <= 0 ? 0 : part >= from ? to : Math.min(to - 1, Math.max(1, Math.round((part / from) * to))));

/**
 * Pieces of a photo that was cut into `from` pieces, carried over to today's cut: the same share of the photo, in the
 * same parts of the picture as far as they fit.
 */
function recut(p: PhotoDef, from: number, got: number[], placed: number[]) {
  const to = pieceCount(p);
  const old = gridOf(from);
  const nGot = share(got.length, from, to);
  const nPlaced = Math.min(nGot, share(placed.length, from, to));
  // where today's piece i was on the old cut (its middle): on a placed piece, a won piece, or an empty spot
  const rank = (i: number) => {
    if (!old) return 2;
    const x = Math.floor((((i % p.cols) + 0.5) / p.cols) * old[0]);
    const y = Math.floor(((Math.floor(i / p.cols) + 0.5) / p.rows) * old[1]);
    const o = y * old[0] + x;
    return placed.includes(o) ? 0 : got.includes(o) ? 1 : 2;
  };
  const order = all(to).sort((a, b) => rank(a) - rank(b) || a - b);
  return { got: order.slice(0, nGot), placed: order.slice(0, nPlaced) };
}

/**
 * A save fitted to today's albums: photos can be added and cut into other piece counts later (Yazan 2026-12-03 and
 * 2026-12-27). Finished photos stay finished, started ones keep their share of the pieces, and pieces of photos that
 * no longer exist are dropped.
 */
export function fit(raw: Partial<AlbumsSave>): AlbumsSave {
  const got: Record<string, number[]> = {};
  const placed: Record<string, number[]> = {};
  const done = (raw.done ?? []).filter((id) => PHOTO_BY_ID[id]);
  for (const [id, list] of Object.entries(raw.got ?? {})) {
    const p = PHOTO_BY_ID[id];
    if (!p || !Array.isArray(list)) continue;
    const from = raw.counts ? (raw.counts[id] ?? COUNTS[id]) : (OLD_COUNTS[id] ?? COUNTS[id]);
    const g = [...new Set(list.filter((i) => Number.isInteger(i) && i >= 0 && i < from))];
    const on = [...new Set(raw.placed?.[id] ?? [])].filter((i) => g.includes(i));
    const now = from === COUNTS[id] ? { got: g, placed: on } : recut(p, from, g, on);
    got[id] = now.got;
    placed[id] = now.placed;
  }
  for (const id of done) { got[id] = all(COUNTS[id]); placed[id] = all(COUNTS[id]); }
  return { got, placed, done, counts: COUNTS };
}
