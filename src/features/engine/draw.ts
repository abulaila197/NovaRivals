/**
 * Drawing helpers for the frame loops on the UI thread (Yazan 2026-12-14: worst frames 33-50 ms). A Skia rectangle,
 * paint or path made each frame is a native object the phone must later clean up, in pauses; hundreds a frame added
 * up. Skia reads plain rectangles ({x, y, width, height}, {rect, rx, ry}) just as well, so the loops pass those, and
 * keep their paints and paths in a pool made once and emptied before each use. Exception: saveLayer (see saveLayerIn).
 */
import { Skia, type SkCanvas, type SkPaint, type SkPath, type SkHostRect } from '@shopify/react-native-skia';

export const xywh = (x: number, y: number, width: number, height: number) => {
  'worklet';
  return { x, y, width, height };
};
/**
 * canvas.saveLayer with bounds. NEVER pass saveLayer a plain {x, y, width, height}: React Native Skia's phone code
 * (JsiSkCanvas::saveLayer) keeps only a raw pointer to the rectangle it makes from a plain object, and that rectangle
 * is freed before the layer is made, so the layer gets garbage bounds: what is drawn inside vanishes, blinks, or
 * becomes a huge costly layer (Dec 21: Sky's one-use bars invisible, rival effect fades). Web is not affected.
 * Here the bounds are one real Skia rectangle per thread, reused (zero allocation per frame).
 */
export const saveLayerIn = (c: SkCanvas, paint: SkPaint, x: number, y: number, width: number, height: number) => {
  'worklet';
  const g = globalThis as unknown as { __nrLayerRect?: SkHostRect };
  let r = g.__nrLayerRect;
  if (!r) { r = Skia.XYWHRect(x, y, width, height); g.__nrLayerRect = r; } else r.setXYWH(x, y, width, height);
  c.saveLayer(paint, r);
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

/**
 * One frame's picture (Dec 20 smoothness plan, step 2). Each canvas game used to make a new PictureRecorder every
 * frame: Skia tells the phone's JS engine that each one weighs about 1 MB, so 60 a second made it stop to clean up
 * very often (the 30-50 ms worst frames), and the old pictures waited for that cleanup too. Now each drawing spot
 * keeps ONE recorder on the UI thread for good, records without a lookup tree (a frame's picture is drawn once), and
 * frees its old pictures itself, keeping the last KEEP alive so the one on screen is never freed early.
 */
const KEEP = 3;
type FrameSlot = { rec: ReturnType<typeof Skia.PictureRecorder>; old: { dispose: () => void }[] };
const slots = () => {
  'worklet';
  const g = globalThis as unknown as { __nrFrames?: Record<string, FrameSlot> };
  if (!g.__nrFrames) g.__nrFrames = {};
  return g.__nrFrames;
};
/** a drawing spot's name, unique per mounted canvas */
let slotIds = 0;
export const frameSlot = (name: string) => `${name}#${++slotIds}`;
export const frameBegin = (key: string) => {
  'worklet';
  const m = slots();
  let s = m[key];
  if (!s) { s = { rec: Skia.PictureRecorder(), old: [] }; m[key] = s; }
  return s.rec.beginRecording();
};
export const frameEnd = (key: string) => {
  'worklet';
  const s = slots()[key];
  const p = s.rec.finishRecordingAsPicture();
  s.old.push(p);
  if (s.old.length > KEEP) s.old.shift()!.dispose();
  return p;
};
/** the canvas is gone: its recorder and kept pictures are freed (call on the UI thread) */
export const frameFree = (key: string) => {
  'worklet';
  const m = slots();
  const s = m[key];
  if (!s) return;
  delete m[key];
  // the last pictures may still be on screen for a frame: let the cleanup take them, free only the recorder
  s.rec.dispose();
};

/**
 * Frame profile (Dec 20 plan, step 1): the canvas games add how long their rules and their drawing took each frame;
 * the Admin frame meter reads it once a second. A late frame whose own work was small was a pause from outside the
 * game (the phone cleaning up memory, or the system).
 */
export type Prof = { n: number; step: number; draw: number; maxStep: number; maxDraw: number; work: number };
export const now = () => {
  'worklet';
  const p = (globalThis as unknown as { performance?: { now?: () => number } }).performance;
  return p && p.now ? p.now() : Date.now();
};
export const prof = (): Prof => {
  'worklet';
  const g = globalThis as unknown as { __nrProf?: Prof };
  if (!g.__nrProf) g.__nrProf = { n: 0, step: 0, draw: 0, maxStep: 0, maxDraw: 0, work: 0 };
  return g.__nrProf;
};
/** called once a frame by a canvas game */
export const profAdd = (step: number, draw: number) => {
  'worklet';
  const p = prof();
  p.n += 1; p.step += step; p.draw += draw;
  if (step > p.maxStep) p.maxStep = step;
  if (draw > p.maxDraw) p.maxDraw = draw;
  p.work += step + draw;
};
/**
 * Slow-frame detective (Dec 20: single 130-180 ms frames now and then). A game marks the parts of its frame
 * (`profMark('walls')`); when a frame's drawing takes over SLOW_MS, the part that took longest, how long, and whether
 * the UI thread's memory cleanup (garbage collection) ran inside that frame go to a short list the frame report prints.
 */
const SLOW_MS = 33;
type Slow = { at: number; game: string; part: string; ms: number; draw: number; gc: number; gcMs: number };
type Marks = { last: number; part: string; max: number; gcN: number; gcT: number };
const marks = (): Marks => {
  'worklet';
  const g = globalThis as unknown as { __nrMarks?: Marks };
  if (!g.__nrMarks) g.__nrMarks = { last: 0, part: '', max: 0, gcN: 0, gcT: 0 };
  return g.__nrMarks;
};
/** the runtime's own memory-cleanup counters (Hermes), or zeros */
export const gcNow = (): [number, number] => {
  'worklet';
  const h = (globalThis as unknown as { HermesInternal?: { getInstrumentedStats?: () => Record<string, number> } }).HermesInternal;
  if (!h || !h.getInstrumentedStats) return [0, 0];
  const s = h.getInstrumentedStats();
  return [s.js_numGCs ?? 0, (s.js_gcTime ?? s.js_gcCPUTime ?? 0) * 1000];
};
export const slowList = (): Slow[] => {
  'worklet';
  const g = globalThis as unknown as { __nrSlow?: Slow[] };
  if (!g.__nrSlow) g.__nrSlow = [];
  return g.__nrSlow;
};
/** start of a game frame's drawing */
export const profStart = () => {
  'worklet';
  const m = marks();
  m.last = now(); m.part = ''; m.max = 0;
  const gc = gcNow();
  m.gcN = gc[0]; m.gcT = gc[1];
};
/** the part just drawn ends here */
export const profMark = (part: string) => {
  'worklet';
  const m = marks();
  const t = now();
  const d = t - m.last;
  if (d > m.max) { m.max = d; m.part = part; }
  m.last = t;
};
/** end of the frame: a slow one is kept for the report */
export const profSlow = (game: string, draw: number) => {
  'worklet';
  if (draw < SLOW_MS) return;
  const m = marks();
  const gc = gcNow();
  const L = slowList();
  L.push({ at: Date.now(), game, part: m.part, ms: Math.round(m.max), draw: Math.round(draw), gc: gc[0] - m.gcN, gcMs: Math.round(gc[1] - m.gcT) });
  if (L.length > 20) L.shift();
};

/** drop finder (admin/debug.ts): true while the Admin switch 'Game drawing off' is on; the game keeps its last picture */
export const drawOff = () => {
  'worklet';
  const d = (globalThis as unknown as { __nrDbg?: { noDraw: boolean } }).__nrDbg;
  return !!(d && d.noDraw);
};

/**
 * A colour from its text ('#F0624D', 'rgba(...)'), read once and kept (Skia.Color makes a new value on every call; the
 * games asked for the same few colours hundreds of times a frame). Colours worked out on the fly can be many, so the
 * kept list starts over past COLORS_MAX.
 */
const COLORS_MAX = 600;
export const cc = (c: string) => {
  'worklet';
  const g = globalThis as unknown as { __nrCol?: Map<string, Float32Array> };
  let m = g.__nrCol;
  if (!m) { m = new Map(); g.__nrCol = m; }
  let v = m.get(c);
  if (!v) {
    if (m.size > COLORS_MAX) m.clear();
    v = Skia.Color(c) as Float32Array;
    m.set(c, v);
  }
  return v;
};

/**
 * A paint for this frame from a ring kept on the UI thread (rival effects asked for new paints all through each frame).
 * RING_PAINTS is far more than one frame uses, so a paint is never handed out again while it is still being drawn with.
 */
const RING_PAINTS = 256;
export const ringPaint = () => {
  'worklet';
  const g = globalThis as unknown as { __nrPaints?: { i: number; a: SkPaint[] } };
  let r = g.__nrPaints;
  if (!r) { r = { i: 0, a: [] }; g.__nrPaints = r; }
  if (r.a.length < RING_PAINTS) { const p = Skia.Paint(); r.a.push(p); return p; }
  const p = r.a[r.i];
  r.i = (r.i + 1) % RING_PAINTS;
  p.reset();
  return p;
};
