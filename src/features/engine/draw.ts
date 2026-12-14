/**
 * Drawing helpers for the frame loops on the UI thread (Yazan 2026-12-14: worst frames 33-50 ms). A Skia rectangle,
 * paint or path made each frame is a native object the phone must later clean up, in pauses; hundreds a frame added
 * up. Skia reads plain rectangles ({x, y, width, height}, {rect, rx, ry}) just as well, so the loops pass those, and
 * keep their paints and paths in a pool made once and emptied before each use.
 */
import { Skia, type SkPaint, type SkPath } from '@shopify/react-native-skia';

export const xywh = (x: number, y: number, width: number, height: number) => {
  'worklet';
  return { x, y, width, height };
};
export const rrxy = (x: number, y: number, width: number, height: number, rx: number, ry: number) => {
  'worklet';
  return { rect: { x, y, width, height }, rx, ry };
};

export type Pool = { paints: SkPaint[]; paths: SkPath[] };
/** made once (app thread); each drawing spot takes its own number */
export function makePool(paints: number, paths: number): Pool {
  return { paints: Array.from({ length: paints }, () => Skia.Paint()), paths: Array.from({ length: paths }, () => Skia.Path.Make()) };
}
/** paint number i, back to a fresh paint */
export const poolPaint = (pool: Pool, i: number) => {
  'worklet';
  const q = pool.paints[i];
  q.reset();
  return q;
};
/** path number i, emptied (a drawn path is copied into the picture, so it can be reused at once) */
export const poolPath = (pool: Pool, i: number) => {
  'worklet';
  const q = pool.paths[i];
  q.reset();
  return q;
};
