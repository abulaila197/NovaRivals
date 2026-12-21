import { useFrameSlot, useLiveFrames } from '@/features/engine/liveLoop';
import { useCoverWarm } from '@/features/loading/coverWarm';
import { Skia, type SkCanvas, type SkImage, type SkPaint, type SkPath, type SkPicture } from '@shopify/react-native-skia';
import { useCallback, useMemo } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { BLADE_ART, type Blade } from './blades';
import { scheduleOnRN } from 'react-native-worklets';
import { NB, NBIT, NH, NP, NS, SPRITE_K, TRAIL_S, type EngineEvent } from './engine';
import { mirrorOf, slashEngine, type SlashMirror } from './host';
import { SPRITES } from './sprites';
import { ICE_S, SLOW_S } from './tune';
import { motionAt, type RateSeg, type SlashMsg, type UiBit, type UiBody, type UiHalf, type UiSpark, type UiSplat } from './ui';
import { cc, drawOff, profMark, profSlow, profStart, frameBegin, frameEnd, makePool, now as nowMs, poolPaint, poolPath, profAdd, rrxy, xywh } from '@/features/engine/draw';

/**
 * Meteor Slash drawn by the Skia game engine (Yazan 2026-12-07: smooth like the slicing games it is inspired by).
 * Two pictures a frame, both made on the UI thread on its own clock: the world (meteors, halves, splats, sparks,
 * booms, the slow / fire tints) under the rival effect, and the blade (swipe ribbon, bits, tip, cut flash, laser) over
 * it. The rules (engine.ts) only send what is born or changes course (ui.ts).
 */
export type SlashStore = {
  segs: RateSeg[];
  bodies: (UiBody | null)[];
  halves: UiHalf[];
  sparks: UiSpark[];
  splats: UiSplat[];
  booms: { x: number; y: number; r: number; t0: number }[];
  bits: UiBit[];
  cuts: { x: number; y: number; rot: number; t0: number }[];
  laser: { x1: number; y1: number; x2: number; y2: number; t0: number } | null;
  shake: number;
  tint: { slowUntil: number; iceUntil: number; fireUntil: number; core: boolean };
};
export const newSlashStore = (): SlashStore => {
  'worklet';
  return {
  segs: [{ rt: 0, m: 0, rate: 1 }],
  bodies: Array.from({ length: NB }, () => null),
  halves: [], sparks: [], splats: [], booms: [], bits: [], cuts: [], laser: null, shake: 0,
  tint: { slowUntil: 0, iceUntil: 0, fireUntil: 0, core: false },
  };
};

/** applies the rules' news (UI thread); `now` = game time, for dropping what is over */
export function applySlash(st: SlashStore, msgs: SlashMsg[], now: number) {
  'worklet';
  for (const m of msgs) {
    if (m.k === 'reset') { const n = newSlashStore(); st.segs = n.segs; st.bodies = n.bodies; st.halves = []; st.sparks = []; st.splats = []; st.booms = []; st.bits = []; st.cuts = []; st.laser = null; st.shake = 0; st.tint = n.tint; }
    else if (m.k === 'rate') st.segs = m.segs;
    else if (m.k === 'body') st.bodies[m.slot] = m.b;
    else if (m.k === 'half') { st.halves.push(m.h); if (st.halves.length > NH) st.halves.shift(); }
    else if (m.k === 'sparks') { for (const p of m.items) st.sparks.push(p); while (st.sparks.length > NP * 2) st.sparks.shift(); }
    else if (m.k === 'splat') { st.splats.push(m.s); if (st.splats.length > NS) st.splats.shift(); }
    else if (m.k === 'boom') { st.booms.push(m); if (st.booms.length > 2) st.booms.shift(); }
    else if (m.k === 'bits') { for (const b of m.items) st.bits.push(b); while (st.bits.length > NBIT * 2) st.bits.shift(); }
    else if (m.k === 'cutfx') { st.cuts.push(m); if (st.cuts.length > 3) st.cuts.shift(); }
    else if (m.k === 'laser') st.laser = m;
    else if (m.k === 'shake') st.shake = m.until;
    else if (m.k === 'tint') st.tint = { slowUntil: m.slowUntil, iceUntil: m.iceUntil, fireUntil: m.fireUntil, core: m.core };
  }
  // what is over leaves
  if (st.halves.length && now - st.halves[0].t0 > 4) st.halves = st.halves.filter((h) => now - h.t0 <= 4);
  if (st.sparks.length && now - st.sparks[0].t0 > 1.2) st.sparks = st.sparks.filter((p) => now - p.t0 <= p.life);
  if (st.splats.length && now - st.splats[0].t0 > 2.2) st.splats = st.splats.filter((p) => now - p.t0 <= 2.2);
  if (st.bits.length && now - st.bits[0].t0 > 1.3) st.bits = st.bits.filter((p) => now - p.t0 <= p.life);
}

/** every picture this blade's game uses, by name (blade art as `b:<name>`) */
export function slashPictures(blade: Blade): Record<string, number> {
  const m: Record<string, number> = { ...SPRITES };
  for (const n of [`bit-${blade.id}-0`, `bit-${blade.id}-1`, `bit-${blade.id}-2`, `cut-${blade.id}`, `tip-${blade.id}`]) if (BLADE_ART[n]) m[`b:${n}`] = BLADE_ART[n];
  return m;
}

/** the 3 splat shapes (the same drawing as tools/meteor-slash/sprites.html, in its 256 box) as paths */
let splatPaths: SkPath[] | null = null;
function splats(): SkPath[] {
  if (splatPaths) return splatPaths;
  splatPaths = [0, 1, 2].map((v) => {
    let sd = 1000 + v * 77;
    const rr = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
    const r = 90;
    const path = Skia.Path.Make();
    const oval = (x: number, y: number, a: number, b: number, rot: number) => {
      const e = Skia.Path.Make();
      e.addOval(Skia.XYWHRect(-a, -b, a * 2, b * 2));
      const m = Skia.Matrix();
      m.translate(x, y);
      m.rotate(rot);
      e.transform(m);
      path.addPath(e);
    };
    oval(0, 0, r * 1.05, r * 0.78, rr() * 3);
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + rr() * 0.4;
      const d = r * (1.0 + rr() * 0.85);
      const q = r * (0.07 + rr() * 0.15);
      oval(Math.cos(a) * d, Math.sin(a) * d * 0.85, q, q, 0);
      if (rr() < 0.5) oval(Math.cos(a) * d * 0.75, Math.sin(a) * d * 0.66, q * 0.55, q * 1.4, a + Math.PI / 2);
    }
    return path;
  });
  return splatPaths;
}

/** the blade's layers, as the canvas draws them */
type Ribbon = { w: number; off: number; c: string; o: number }[];

export type SlashView = {
  W: number;
  /** the meteors' space: from `oy` down, `zoneH` tall */
  oy: number;
  zoneH: number;
  H: number;
  R: number;
  k: number;
};

/**
 * The frame loop on the UI thread: moves the clock when running, then records the world and the blade. `fingers`:
 * the finger's own swipe points (x, y, wall-clock s) unless the engine draws the swipe (`engineTrail`).
 */
/**
 * Dec 21 (first-game drop after the update): every rock and pickup picture goes to the graphics chip the first time it
 * is drawn, inside that frame (a heart or Star Core appearing for the first time mid-run). While the loading page still
 * hides the run (useCoverWarm), the first frames draw every picture and splat shape once into a 2 px corner.
 */
function warmSprites(c: SkCanvas, imgs: Record<string, SkImage>, shapes: SkPath[], p: SkPaint) {
  'worklet';
  c.save();
  c.clipRect(xywh(0, 0, 2, 2), 1, true);
  p.setAlphaf(0.5);
  const keys = Object.keys(imgs);
  for (let i = 0; i < keys.length; i++) {
    const img = imgs[keys[i]];
    if (img) c.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(0, 0, 2, 2), p);
  }
  for (let i = 0; i < shapes.length; i++) c.drawPath(shapes[i], p);
  p.setAlphaf(1);
  c.restore();
}

export function useSlashFrames(o: {
  host: number; view: SlashView; blade: Blade; imgs: Record<string, SkImage> | null; store: SharedValue<SlashStore>; clock: SharedValue<number>;
  running: SharedValue<boolean>; fingers: SharedValue<number[]>; touching: SharedValue<number>; uiOn: SharedValue<boolean>;
  mirror: SharedValue<boolean>; engineTrail: SharedValue<{ pts: number[]; down: boolean }>;
  onRN: (m: SlashMirror, ev: EngineEvent[]) => void;
}) {
  const empty = useMemo(() => { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); return r.finishRecordingAsPicture(); }, []);
  const world = useSharedValue<SkPicture>(empty);
  const front = useSharedValue<SkPicture>(empty);
  const { W, oy, zoneH, H, R, k } = o.view;
  const ribbon: Ribbon = useMemo(() => o.blade.layers.map((l) => ({ w: l.w, off: l.off ?? 0, c: l.c, o: l.o ?? 1 })), [o.blade]);
  const base = (o.blade.base ?? 7) * (R / 34);
  const shapes = useMemo(splats, []);
  // per-frame paints and paths come from here (engine/draw): no new Skia object each frame
  const pool = useMemo(() => makePool(10, 1), []);
  const { host, imgs, store, clock, running, fingers, touching, uiOn, mirror, engineTrail, onRN } = o;
  const bid = o.blade.id;
  const slotW = useFrameSlot('slash-world');
  const slotF = useFrameSlot('slash-front');
  const covered = useCoverWarm();
  const sample = useSharedValue(0);
  const onFrame = useCallback((fi: { timeSincePreviousFrame: number | null }) => {
    'worklet';
    if (!imgs) return;
    // the rules (host.ts) step here, on the same frame they are drawn; the clock is their game time
    const t0 = nowMs();
    const e = slashEngine(host);
    if (e) {
      if (running.value) e.step(Math.min(0.05, (fi.timeSincePreviousFrame ?? 16) / 1000), true);
      if (clock.value !== e.rt) clock.value = e.rt;
      // the swipe is drawn from the finger's own points unless an effect bends the blade (lag / walls): then the rules draw it
      const ui = e.hex !== 'lag' && e.hex !== 'wall';
      e.uiTrail = ui;
      if (uiOn.value !== ui) uiOn.value = ui;
      if (!ui) engineTrail.value = e.trailNow();
      else if (engineTrail.value.pts.length) engineTrail.value = { pts: [], down: false };
      const mir = e.hex === 'mirror';
      if (mirror.value !== mir) mirror.value = mir;
      const msgs = e.uiSync();
      if (msgs.length) { const rt = e.rt; store.modify((x) => { 'worklet'; applySlash(x, msgs, rt); return x; }); }
      if (e.events.length || e.rt - e.mirAt > 0.066 || e.mirAt < 0) {
        e.mirAt = e.rt;
        scheduleOnRN(onRN, mirrorOf(e), e.drain());
      }
    }
    const t1 = nowMs();
    if (drawOff()) { profAdd(t1 - t0, 0); return; }
    const now = clock.value;
    const st = store.value;
    const m = motionAt(st.segs, now);
    // ---------- the world ----------
    profStart();
    const c = frameBegin(slotW);
    const p = poolPaint(pool, 0);
    p.setAntiAlias(true);
    if (covered.value === 1 && sample.value < 2) { warmSprites(c, imgs, shapes, p); sample.value += 1; }
    // the slow (ice / slow-mo / Star Core) and fire (x2) tints
    const t = st.tint;
    const slowLeft = Math.max(t.slowUntil, t.iceUntil) - now;
    const slow = t.core ? 1 : slowLeft > 0 ? Math.min(1, slowLeft / 0.4, (Math.max(SLOW_S, ICE_S) - slowLeft + 0.3) / 0.3) : 0;
    const fireLeft = t.fireUntil - now;
    const fire = fireLeft > 0 ? Math.min(1, fireLeft / 0.4) : 0;
    if (slow > 0) { p.setColor(cc('#8FD8F5')); p.setAlphaf(slow * 0.22); c.drawRect(xywh(0, 0, W, H), p); }
    if (fire > 0) { p.setColor(cc('#FF8A3A')); p.setAlphaf(fire * 0.16); c.drawRect(xywh(0, 0, W, H), p); }
    let sx = 0, sy = 0;
    if (now < st.shake) { const f = Math.min(1, (st.shake - now) / 0.45); sx = Math.sin(now * 80) * 9 * k * f; sy = Math.cos(now * 65) * 6 * k * f; }
    c.save();
    c.translate(sx, oy + sy);
    const B = R * SPRITE_K;
    // splats
    for (const s of st.splats) {
      const age = now - s.t0;
      if (age < 0 || age > 2.2) continue;
      const a = 0.42 * Math.min(1, age / 0.06) * (age > 1.2 ? Math.max(0, 1 - (age - 1.2)) : 1);
      const sc = s.scale * Math.min(1, age / 0.1) * ((B * 1.1) / 256);
      if (a <= 0 || sc <= 0) continue;
      p.setColor(cc(s.tint));
      p.setAlphaf(a);
      c.save();
      c.translate(s.x, s.y);
      c.rotate((s.rot * 180) / Math.PI, 0, 0);
      c.scale(sc, sc);
      c.drawPath(shapes[s.v] ?? shapes[0], p);
      c.restore();
    }
    p.setAlphaf(1);
    // meteors
    for (let i = 0; i < st.bodies.length; i++) {
      const b = st.bodies[i];
      if (!b) continue;
      const d = m - b.m0;
      const x = b.x0 + b.vx * d;
      const y = b.y0 + b.vy * d + 0.5 * b.g * d * d;
      const vy = b.vy + b.g * d;
      const rot = b.r0 + b.spin * d;
      const isMine = b.spr === 'mine';
      const isCore = b.spr === 'core';
      const still = b.g === 0 && b.vx === 0 && b.vy === 0;
      const sp = Math.hypot(b.vx, vy);
      // the tail behind it (none for a mine you can see, a stopped Star Core)
      if (b.tint && !isMine && !(isCore && still)) {
        const len = Math.min(R * 4, sp * 0.16);
        const ta = Math.min(0.85, sp / (H * 0.9));
        if (len > 2 && ta > 0.01) {
          const tp = poolPaint(pool, 1);
          tp.setAntiAlias(true);
          tp.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: len, y: 0 }, [cc(b.tint), cc(`${b.tint}00`)], [0, 1], 0));
          tp.setAlphaf(ta * 0.95);
          c.save();
          c.translate(x, y);
          c.rotate((Math.atan2(-vy, -b.vx) * 180) / Math.PI, 0, 0);
          c.drawRRect(rrxy(0, -R * 0.31, len, R * 0.62, R * 0.2, R * 0.2), tp);
          c.restore();
        }
      }
      const img = imgs[b.spr];
      if (!img) continue;
      const z = (B * b.view) / R;
      c.save();
      c.translate(x, y);
      c.rotate((rot * 180) / Math.PI, 0, 0);
      c.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(-z / 2, -z / 2, z, z), p);
      if (isMine || (isCore && still)) {
        const lv = isMine ? (Math.sin(now * 11 + b.id) + 1) / 2 : (0.6 + 0.4 * Math.sin(now * 20)) * 0.5;
        const li = imgs[isMine ? 'mine-light' : 'core'];
        if (li && lv > 0.01) {
          const lp = poolPaint(pool, 2);
          lp.setAlphaf(lv);
          c.drawImageRect(li, xywh(0, 0, li.width(), li.height()), xywh(-z / 2, -z / 2, z, z), lp);
        }
      }
      c.restore();
    }
    // halves
    for (const h of st.halves) {
      const age = now - h.t0;
      if (age < 0 || age > 4) continue;
      const img = imgs[h.spr];
      if (!img) continue;
      const d = m - h.m0;
      const x = h.x0 + h.vx * d;
      const y = h.y0 + h.vy * d + 0.5 * h.g * d * d;
      if (y > zoneH + R * 3) continue;
      const v = h.view * Math.max(0, Math.min(1, (4 - age) / 0.5));
      if (v <= 0) continue;
      const z = B * Math.max(0.6, v / R);
      const hp = poolPaint(pool, 3);
      hp.setAlphaf(Math.min(1, v / (R * 0.5)));
      c.save();
      c.translate(x, y);
      c.rotate(((h.r0 + h.spin * d) * 180) / Math.PI, 0, 0);
      c.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(-z / 2, -z / 2, z, z), hp);
      c.restore();
    }
    // sparks
    for (const s of st.sparks) {
      const age = now - s.t0;
      if (age < 0 || age >= s.life) continue;
      const f = 1 - age / s.life;
      const d = m - s.m0;
      p.setColor(cc(s.c));
      p.setAlphaf(f);
      c.drawCircle(s.x0 + s.vx * d, s.y0 + s.vy * d + 0.5 * s.g * d * d, s.size * (0.4 + 0.6 * f), p);
    }
    // a mine's boom
    for (const o2 of st.booms) {
      const a = (now - o2.t0) / 0.8;
      if (a < 0 || a >= 1) continue;
      const D = R * 5;
      const fa = Math.max(0, 1 - a * 2.5);
      if (fa > 0) { p.setColor(cc('#FFD15A')); p.setAlphaf(fa); c.drawCircle(o2.x, o2.y, (D / 2) * (0.4 + a * 0.8), p); }
      const rp = poolPaint(pool, 4);
      rp.setAntiAlias(true);
      rp.setStyle(1);
      rp.setColor(cc('#FF7A3A'));
      rp.setAlphaf(1 - a);
      const rr = (D / 2) * (0.3 + a * 1.2);
      rp.setStrokeWidth(R * 0.18 * (0.3 + a * 1.2));
      c.drawCircle(o2.x, o2.y, rr - R * 0.09 * (0.3 + a * 1.2), rp);
    }
    c.restore();
    profMark('world');
    world.value = frameEnd(slotW);
    profMark('world picture handed over');

    // ---------- the blade (over the meteors and any effect) ----------
    const f = frameBegin(slotF);
    // cut flashes
    const cutImg = imgs[`b:cut-${bid}`];
    if (cutImg) for (const q of st.cuts) {
      const a = (now - q.t0) / 0.45;
      if (a < 0 || a >= 1) continue;
      const z = 320 * (R / 34) * (0.75 + a * 0.9);
      const cp = poolPaint(pool, 5);
      cp.setAlphaf(1 - a * a);
      f.drawImageRect(cutImg, xywh(0, 0, cutImg.width(), cutImg.height()), xywh(q.x - z / 2, q.y - z / 2, z, z), cp);
    }
    // the swipe: the finger's own points, or the engine's while an effect bends the blade
    const ui = uiOn.value;
    const pts = ui ? fingers.value : engineTrail.value.pts;
    const tnow = ui ? Date.now() / 1000 : now;
    const n = pts.length / 3;
    if (n >= 2) {
      const u = R / 34;
      for (const ly of ribbon) {
        const path = poolPath(pool, 0);
        const right: number[] = [];
        for (let i = 0; i < n; i++) {
          const a = Math.max(0, i - 1) * 3;
          const cc = Math.min(n - 1, i + 1) * 3;
          const dx = pts[cc] - pts[a];
          const dy = pts[cc + 1] - pts[a + 1];
          const l = Math.hypot(dx, dy) || 1;
          const nx = -dy / l;
          const ny = dx / l;
          const wf = Math.pow((i + 1) / n, 0.65) * Math.min(1, (TRAIL_S - (tnow - pts[i * 3 + 2])) / 0.05 + 0.3);
          const w = base * ly.w * Math.max(0, wf);
          const off = ly.off * u * (0.4 + 0.6 * ((i + 1) / n));
          const cx = pts[i * 3] + nx * off;
          const cy = pts[i * 3 + 1] + ny * off;
          if (i === 0) path.moveTo(cx + nx * w, cy + ny * w);
          else path.lineTo(cx + nx * w, cy + ny * w);
          right.push(cx - nx * w, cy - ny * w);
        }
        for (let i = right.length - 2; i >= 0; i -= 2) path.lineTo(right[i], right[i + 1]);
        path.close();
        const rp = poolPaint(pool, 6);
        rp.setAntiAlias(true);
        rp.setColor(cc(ly.c));
        rp.setAlphaf(ly.o);
        f.drawPath(path, rp);
      }
    }
    // bits of the blade
    for (const b of st.bits) {
      const age = now - b.t0;
      if (age < 0 || age >= b.life) continue;
      const img = imgs[`b:bit-${bid}-${b.v}`];
      if (!img) continue;
      const fa = Math.min(1, (1 - age / b.life) * 1.4);
      const z = 64 * (b.size / 18);
      const bp = poolPaint(pool, 7);
      bp.setAlphaf(fa);
      f.save();
      f.translate(b.x0 + b.vx * age, b.y0 + b.vy * age + 0.5 * zoneH * 0.9 * age * age);
      f.rotate(((b.r0 + b.spin * age) * 180) / Math.PI, 0, 0);
      f.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(-z / 2, -z / 2, z, z), bp);
      f.restore();
    }
    // the tip sparkle at the finger
    const tip = imgs[`b:tip-${bid}`];
    const down = ui ? touching.value === 1 && n >= 3 : engineTrail.value.down && n > 2;
    if (tip && down) {
      const z = 96 * (R / 34);
      f.drawImageRect(tip, xywh(0, 0, tip.width(), tip.height()), xywh(pts[(n - 1) * 3] - z / 2, pts[(n - 1) * 3 + 1] - z / 2, z, z), poolPaint(pool, 8));
    }
    // the co-op teammate's laser
    const lz = st.laser;
    if (lz) {
      const la = 1 - (now - lz.t0) / 0.35;
      if (la > 0) {
        const lp = poolPaint(pool, 9);
        lp.setAntiAlias(true);
        lp.setStyle(1);
        lp.setStrokeCap(1);
        lp.setColor(cc('#4FE0F0'));
        lp.setAlphaf(la * 0.5);
        lp.setStrokeWidth(12 * k);
        f.drawLine(lz.x1, lz.y1, lz.x2, lz.y2, lp);
        lp.setColor(cc('#FFFFFF'));
        lp.setAlphaf(la);
        lp.setStrokeWidth(4 * k);
        f.drawLine(lz.x1, lz.y1, lz.x2, lz.y2, lp);
      }
    }
    front.value = frameEnd(slotF);
    profMark('front picture handed over');
    const dr = nowMs() - t1;
    profAdd(t1 - t0, dr);
    profSlow('slash', dr);
  }, [host, W, oy, zoneH, H, R, k, imgs, ribbon, base, bid, slotW, slotF]); // eslint-disable-line react-hooks/exhaustive-deps
  useLiveFrames(onFrame);
  return { world, front };
}
