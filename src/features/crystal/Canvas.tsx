import { Canvas, Picture, Skia, useFont, type SkCanvas, type SkFont, type SkImage, type SkPicture } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { FACES } from '@/features/characters/faces';
import { useSkImages } from '@/features/engine/images';
import { deadTrack, evalTrack, type Shard, type Track, type TV } from '@/features/engine/track';
import { HELPER_ART } from '@/features/game/ui';
import { iceFrame, NFX, NPART, NPIECE, type Engine, type Out, type UiMsg } from './engine';
import { SPR } from './sprites';
import { cc, frameBegin, frameEnd, makePool, now as nowMs, poolPaint, profAdd, rrxy, xywh } from '@/features/engine/draw';
import { useFrameSlot, useLiveFrames } from '@/features/engine/liveLoop';

/**
 * Crystal Rush drawn by the Skia game engine (Yazan 2026-12-07: smooth like the games it is inspired by).
 * The rules (JS) plan each move once; this plays every piece, effect and shard on the UI thread's own clock and draws
 * the whole board as ONE picture a frame. The app thread only sends what changed when a move is made, so nothing it
 * does (score, sounds, a re-render) can drop a frame.
 */
type Layers = { ice: number[]; crate: number[]; goo: boolean[] };
type Store = {
  S: number;
  p: Track[];
  f: Track[];
  sh: Shard[];
  si: number;
  shake: { t: number; amp: number; dur: number };
  float: { t0: number; t1: number };
  L: Layers;
};
const newStore = (S: number): Store => ({
  S,
  p: Array.from({ length: NPIECE }, deadTrack),
  f: Array.from({ length: NFX }, deadTrack),
  sh: [],
  si: 0,
  shake: { t: -9, amp: 0, dur: 0 },
  float: { t0: -9, t1: -9 },
  L: { ice: [], crate: [], goo: [] },
});

/** every picture a Crystal piece or effect can use, by the name the engine uses */
function allPictures() {
  const m: Record<string, number> = { ...SPR };
  for (const [id, src] of Object.entries(FACES)) m[`face:${id}`] = src;
  for (const [id, src] of Object.entries(HELPER_ART)) m[`h:${id}`] = src;
  return m;
}
const PICS = allPictures();
/** every Crystal Rush picture (the game loading page reads them ahead) */
export const CRYSTAL_PICTURES = PICS;

/** the pictures, decoded once (call it early: the loading page waits for nothing else) */
export function useCrystalPictures() {
  return useSkImages(PICS);
}

const POD_FACE = [0.185, 0.63] as const;
const BADGE = '#3A1E10';

export type CrystalCanvasProps = {
  engine: Engine;
  imgs: Record<string, SkImage>;
  /** board card size, its frame inset and the cell size */
  size: number;
  pad: number;
  S: number;
  /** room around the card where effects may fly (goal flyers go up to the goal pill) */
  ext: { l: number; t: number; r: number; b: number };
  running: boolean;
  onEvents: (e: Out[]) => void;
  cols: number;
  rows: number;
};

export function CrystalCanvas({ engine, imgs, size, pad, S, ext, running, onEvents, cols, rows }: CrystalCanvasProps) {
  const W = size + ext.l + ext.r;
  const H = size + ext.t + ext.b;
  const ox = ext.l + pad;
  const oy = ext.t + pad;
  const innerW = cols * S;
  const innerH = rows * S;
  const store = useSharedValue<Store>(newStore(S));
  const clock = useSharedValue(0);
  const run = useSharedValue(running);
  const pic = useSharedValue<SkPicture>(useMemo(emptyPicture, []));
  const font = useFont(require('../../../node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf'), Math.max(8, S * 0.3));
  const fontSV = useSharedValue<SkFont | null>(null);
  useEffect(() => { fontSV.value = font; }, [font]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { run.value = running; }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = useRef({ onEvents });
  live.current = { onEvents };

  // messages from the rules: applied on the UI thread in order
  const apply = useMemo(() => (msgs: UiMsg[]) => {
    'worklet';
    store.modify((st) => {
      'worklet';
      for (const m of msgs) {
        if (m.k === 'reset') { st.p = st.p.map(() => ({ live: false, showAt: 0, killAt: 0, v: { x: 0, y: 0, sx: 1, sy: 1, a: 0, r: 0 }, segs: [], look: null, looks: [] })); st.sh = []; st.si = 0; }
        else if (m.k === 'size') st.S = m.S;
        else if (m.k === 'tracks') { const arr = m.g === 'p' ? st.p : st.f; for (const [i, tr] of m.items) arr[i] = tr; }
        else if (m.k === 'shards') { for (const s of m.items) { if (st.sh.length < NPART) st.sh.push(s); else { st.sh[st.si] = s; st.si = (st.si + 1) % NPART; } } }
        else if (m.k === 'shake') st.shake = { t: m.t, amp: m.amp, dur: m.dur };
        else if (m.k === 'float') st.float = { t0: m.t0, t1: m.t1 };
        else if (m.k === 'layers') st.L = { ice: m.ice, crate: m.crate, goo: m.goo };
      }
      return st;
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the app thread: keeps the rules' clock with the screen's, runs timed steps (sounds, goals), sends new plans
  useEffect(() => {
    let raf = 0;
    let lastRev = -1;
    engine.rev++;
    const frame = () => {
      const t = clock.value;
      if (t > engine.now) engine.step(t - engine.now, true);
      if (engine.rev !== lastRev || engine.ui.length) {
        lastRev = engine.rev;
        const msgs = engine.uiSync();
        if (msgs.length) scheduleOnUI(apply, msgs);
      }
      const ev = engine.drain();
      if (ev.length) live.current.onEvents(ev);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps
  // a new engine (new board): its time starts where this clock is
  useEffect(() => { engine.now = clock.value; engine.rev++; }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps

  // the UI thread: the clock, every motion and the drawing
  const pieceClips = useMemo(pieceClipsOf, []);
  // the frame's paints and the glint shape, made once (engine/draw): no new Skia object each frame
  const pool = useMemo(() => {
    const glint = Skia.Path.Make();
    glint.moveTo(0, -1); glint.quadTo(0.12, -0.12, 1, 0); glint.quadTo(0.12, 0.12, 0, 1); glint.quadTo(-0.12, 0.12, -1, 0); glint.quadTo(-0.12, -0.12, 0, -1); glint.close();
    return { ...makePool(2, 0), glint };
  }, []);
  const slot = useFrameSlot('crystal');
  const tmp = useMemo(() => ({ v: { x: 0, y: 0, sx: 1, sy: 1, a: 1, r: 0 } as TV, pt: [0, 0] }), []);
  const onFrame = useCallback((fi: { timeSincePreviousFrame: number | null }) => {
    'worklet';
    const dt = Math.min(0.05, (fi.timeSincePreviousFrame ?? 16) / 1000);
    if (run.value) clock.value += dt;
    const now = clock.value;
    const st = store.value;
    const S2 = st.S;
    const t1 = nowMs();
    const c = frameBegin(slot);
    const paint = poolPaint(pool, 0);
    // shake: the board moves a little, then settles
    let sx = 0, sy = 0;
    const rem = st.shake.dur - (now - st.shake.t);
    if (now >= st.shake.t && rem > 0) { const k = st.shake.amp * (rem / 0.3); sx = (Math.random() - 0.5) * 2 * k; sy = (Math.random() - 0.5) * 2 * k; }
    // float (a power lifts the pieces for a moment)
    let fAmp = 0;
    if (now >= st.float.t0 && now <= st.float.t1) { const u = (now - st.float.t0) / (st.float.t1 - st.float.t0); fAmp = Math.sin(Math.PI * Math.min(1, u * 1.6)) * S2 * 0.45; }
    c.save();
    c.translate(ox + sx, oy + sy);
    // pieces, clipped to the board (new ones drop in from above it)
    c.save();
    c.clipRect(xywh(0, 0, innerW, innerH), 1, true);
    const v = tmp.v;
    for (let i = 0; i < st.p.length; i++) {
      const tr = st.p[i];
      if (!evalTrack(tr, now, v, tmp.pt)) continue;
      if (fAmp) { v.y -= fAmp * (0.6 + 0.4 * Math.sin(now * 6 + i)); v.r += Math.sin(now * 5 + i * 1.7) * 0.25 * (fAmp / (S2 * 0.45)); }
      drawActor(c, paint, poolPaint(pool, 1), tr, v, imgs, fontSV.value, false);
    }
    // ice frames, crates and goo over the pieces
    const L = st.L;
    const n = L.ice.length;
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), cc = i % cols;
      const x = cc * S2, y = r * S2;
      if (L.ice[i] > 0) drawFit(c, paint, imgs[`ice${iceFrame(L.ice[i])}`], x, y, S2, S2, 1, false);
      if (L.crate[i] > 0) drawFit(c, paint, imgs[`crate${Math.min(3, L.crate[i])}`], x, y, S2, S2, 1, false);
      if (L.goo[i]) drawFit(c, paint, imgs.goo, x, y, S2, S2, 1, false);
    }
    c.restore();
    // effects (may fly out of the board) and shards
    for (let i = 0; i < st.f.length; i++) {
      const tr = st.f[i];
      if (!evalTrack(tr, now, v, tmp.pt)) continue;
      drawActor(c, paint, poolPaint(pool, 1), tr, v, imgs, null, true);
    }
    const g = S2 * 22;
    const glint = pool.glint;
    for (let i = 0; i < st.sh.length; i++) {
      const q = st.sh[i];
      const tt = now - q.t0;
      if (tt < 0 || tt >= q.life) continue;
      const a = Math.min(1, (q.life - tt) / (q.life * 0.5));
      const x = q.x + q.vx * tt;
      const y = q.y + q.vy * tt + 0.5 * g * (q.g ?? 1) * tt * tt;
      paint.setColor(cc(q.c));
      const f = q.f ?? 0;
      if (f === 5) {
        // a piece of the crystal's own picture, broken off along a jagged line, spinning as it falls
        const img = q.spr ? imgs[q.spr] : undefined;
        if (!img) continue;
        const u = tt / q.life;
        const pa = u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.4);
        const box = q.s;
        const pc = q.pc ?? 0;
        const ox = PIECE_OFF[pc * 2] * box, oy = PIECE_OFF[pc * 2 + 1] * box;
        c.save();
        c.translate(x + ox, y + oy);
        c.rotate((q.w ?? 0) * tt, 0, 0);
        c.scale(1 - u * 0.25, 1 - u * 0.25);
        c.translate(-ox - box / 2, -oy - box / 2);
        c.scale(box, box);
        c.clipPath(pieceClips[pc], 1, true);
        paint.setAlphaf(pa);
        // the crystal fills the middle of its picture: break that part, at the size it is drawn
        const iw = img.width(), ih = img.height();
        c.drawImageRect(img, xywh(iw * 0.2, ih * 0.2, iw * 0.6, ih * 0.6), xywh(0, 0, 1, 1), paint);
        c.restore();
        continue;
      }
      paint.setAlphaf(a);
      c.save();
      c.translate(x, y);
      if (f === 3) {
        // a four-point star glint: opens and closes
        const z = q.s * Math.sin(Math.PI * Math.min(1, tt / q.life));
        c.rotate(tt * 90, 0, 0);
        c.scale(z, z);
        paint.setAlphaf(1);
        c.drawPath(glint, paint);
        c.restore();
        continue;
      }
      c.rotate(45, 0, 0);
      c.drawRRect(rrxy(-q.s, -q.s, q.s * 2, q.s * 2, q.s * 0.4, q.s * 0.4), paint);
      c.restore();
    }
    c.restore();
    pic.value = frameEnd(slot);
    profAdd(0, nowMs() - t1);
  }, [W, H, ox, oy, innerW, innerH, cols, imgs, pieceClips, pool, slot]); // eslint-disable-line react-hooks/exhaustive-deps
  useLiveFrames(onFrame);

  return (
    <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: -ext.l, top: -ext.t, width: W, height: H }}>
      <Picture picture={pic} />
    </Canvas>
  );
}

/** the 4 jagged pieces a crystal breaks into (unit box, the picture's own square), and where each one's middle sits
 *  from the box centre */
const MID = [0.52, 0.47];
const EDGE = [[0.44, 0], [1, 0.56], [0.57, 1], [0, 0.4]];
const CORNER = [[1, 0], [1, 1], [0, 1], [0, 0]];
const PIECES: number[][] = [0, 1, 2, 3].map((k) => [MID[0], MID[1], EDGE[k][0], EDGE[k][1], CORNER[k][0], CORNER[k][1], EDGE[(k + 1) % 4][0], EDGE[(k + 1) % 4][1]]);
/** the pieces' outlines (unit box), made once */
const pieceClipsOf = () => PIECES.map((pts) => {
  const p = Skia.Path.Make();
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
  p.close();
  return p;
});
const PIECE_OFF: number[] = PIECES.flatMap((p) => [(p[0] + p[2] + p[4] + p[6]) / 4 - 0.5, (p[1] + p[3] + p[5] + p[7]) / 4 - 0.5]);

/** a blank picture, shown until the first frame is drawn */
function emptyPicture() {
  const r = Skia.PictureRecorder();
  r.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return r.finishRecordingAsPicture();
}

/** a picture fitted into a box (contain keeps its shape; fill stretches it) */
function drawFit(c: SkCanvas, paint: ReturnType<typeof Skia.Paint>, img: SkImage | undefined, x: number, y: number, w: number, h: number, a: number, fill: boolean) {
  'worklet';
  if (!img) return;
  const iw = img.width(), ih = img.height();
  let dw = w, dh = h;
  if (!fill) { const k = Math.min(w / iw, h / ih); dw = iw * k; dh = ih * k; }
  paint.setAlphaf(a);
  c.drawImageRect(img, xywh(0, 0, iw, ih), xywh(x + (w - dw) / 2, y + (h - dh) / 2, dw, dh), paint);
}

function drawActor(c: SkCanvas, paint: ReturnType<typeof Skia.Paint>, stroke: ReturnType<typeof Skia.Paint>, tr: Track, v: TV, imgs: Record<string, SkImage>, font: SkFont | null, isFx: boolean) {
  'worklet';
  const look = tr.look;
  if (!look || v.a <= 0.002) return;
  const w = look.w, h = look.h;
  c.save();
  c.translate(v.x, v.y);
  if (v.r) c.rotate((v.r * 180) / Math.PI, 0, 0);
  c.scale(v.sx, v.sy);
  c.translate(-w / 2, -h / 2);
  if (look.glow) drawFit(c, paint, imgs.glow, -w * 0.2, -h * 0.2, w * 1.4, h * 1.4, v.a, false);
  const img = imgs[look.spr];
  drawFit(c, paint, img, 0, 0, w, h, v.a, isFx);
  if (look.face) {
    drawFit(c, paint, imgs[`face:${look.face}`], w * POD_FACE[0], h * POD_FACE[0], w * POD_FACE[1], h * POD_FACE[1], v.a, false);
    if (look.spr === 'pod') drawFit(c, paint, imgs['pod-glass'], 0, 0, w, h, v.a, false);
  }
  if (look.n !== undefined && font) {
    const R = w * 0.2;
    const hot = look.n <= 2;
    const cx = w * 0.52, cy = w * 0.56;
    paint.setColor(cc(hot ? '#FF5A46' : '#FFF8E6'));
    paint.setAlphaf(v.a);
    c.drawCircle(cx, cy, R, paint);
    stroke.setStyle(1);
    stroke.setStrokeWidth(Math.max(1.5, w * 0.035));
    stroke.setColor(cc(BADGE));
    stroke.setAlphaf(v.a);
    c.drawCircle(cx, cy, R, stroke);
    const txt = String(look.n);
    const tw = font.getTextWidth(txt);
    paint.setColor(cc(hot ? '#FFFFFF' : BADGE));
    paint.setAlphaf(v.a);
    c.drawText(txt, cx - tw / 2, cy + w * 0.105, paint, font);
  }
  c.restore();
}
