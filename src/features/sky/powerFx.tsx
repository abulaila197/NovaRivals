import { Skia, type SkCanvas, type SkMaskFilter, type SkPaint, type SkPath, type SkPathEffect } from '@shopify/react-native-skia';
import { cc, ringPaint, rrxy, xywh } from '@/features/engine/draw';
import { POWER_IDS, type PowerId } from './engine';
import { HERO_K } from './tune';

/**
 * Dec 21: a power's look used to make new paints, colours, rectangles, blurs and paths every frame while it played
 * (garbage the phone must clean up in pauses). Now paints come from the frame ring, colours from the colour cache,
 * rectangles are plain, and the few blurs and the one stripe path are made once on the UI thread and kept.
 */
const blurOf = (sigma: number) => {
  'worklet';
  const g = globalThis as unknown as { __nrBlurs?: Map<number, SkMaskFilter> };
  if (!g.__nrBlurs) g.__nrBlurs = new Map();
  const key = Math.round(sigma * 2) / 2;
  let m = g.__nrBlurs.get(key);
  if (!m) { m = Skia.MaskFilter.MakeBlur(0, key, true); g.__nrBlurs.set(key, m); }
  return m;
};
const stripePath = () => {
  'worklet';
  const g = globalThis as unknown as { __nrStripe?: SkPath };
  if (!g.__nrStripe) g.__nrStripe = Skia.Path.Make();
  g.__nrStripe.reset();
  return g.__nrStripe;
};

/**
 * The 15 climb powers' own pictures (Yazan 2026-12-02: each power looks like its character, in its colours), drawn by
 * the Skia engine on the UI thread (2026-12-07). You only ever have your own character's power. Each follows the
 * character (or covers the screen) while the rules say it plays (power index + 1, progress 0..1). Shapes are the
 * same 100-unit drawings as before.
 */
export const POWER_LOOK: Record<PowerId, { a: string; b: string }> = {
  visor: { a: '#FFFFFF', b: '#5EE6C8' }, // Bibo: white shell, mint visor
  zap: { a: '#F2784B', b: '#FFD166' }, // Linky: orange-red, spark yellow
  bubble: { a: '#3FC6B5', b: '#F5C542' }, // Bloop: teal, brass
  bridge: { a: '#8E5BD6', b: '#9BE15D' }, // Pixel: purple case, green screen
  gear: { a: '#9FD8B0', b: '#F08A3C' }, // Sprocket: mint shell, orange
  claw: { a: '#F28A2E', b: '#6B6B6B' }, // Kit: orange toolbox, steel
  wall: { a: '#8D96A3', b: '#F5C518' }, // Bulwark: steel, hazard yellow
  zerog: { a: '#B9A7F5', b: '#7A5AE0' }, // Vex: lilac, purple
  tailwind: { a: '#FFFFFF', b: '#6FC6FF' }, // Nimbus: cloud white, sky blue
  rocket: { a: '#2B2522', b: '#FF8A2A' }, // Ember: black, ember orange
  auto: { a: '#8B8FA8', b: '#E0457B' }, // Cortex: grey-violet, pink scarf
  warp: { a: '#1F2E5A', b: '#36E0FF' }, // Zenith: navy, cyan glow (+ gold star)
  timefreeze: { a: '#24365E', b: '#5FE3FF' }, // Argo: navy coat, ice spark
  stairs: { a: '#1E1A14', b: '#F2B632' }, // Sovereign: black, gold
  wings: { a: '#FFF6EE', b: '#C8343B' }, // Halo: pearl, crimson (+ gold halo)
};
const BROWN = '#4A2A18';
/** Angel Wings sit BEHIND the character; every other power in front */
export const BEHIND: PowerId[] = ['wings'];

const svg = (d: string) => Skia.Path.MakeFromSVGString(d)!;
const dash = (a: number, b: number) => Skia.PathEffect.MakeDash([a, b], 0)!;

/** every power's shapes, made once (JS) and drawn by the UI thread */
export type PowerShapes = Record<string, SkPath | SkPathEffect>;
export function powerShapes(): PowerShapes {
  const gear = Skia.Path.Make();
  for (let i = 0; i < 8; i++) {
    const r = Skia.Path.Make();
    r.addRRect(Skia.RRectXY(Skia.XYWHRect(17, 1, 6, 9), 1.5, 1.5));
    r.transform(Skia.Matrix().translate(20, 20).rotate((i * Math.PI) / 4).translate(-20, -20));
    gear.addPath(r);
  }
  const star5 = 'M50 30 l5 11 12 1.5 -9 8 2.5 12 -10.5 -6 -10.5 6 2.5 -12 -9 -8 12 -1.5z';
  return {
    cross: svg('M50 2 v10 M50 88 v10 M2 50 h10 M88 50 h10'),
    d14: dash(14, 9), d4: dash(4, 6), d3: dash(3, 5), d10: dash(10, 6), d6: dash(6, 5),
    bolt30: svg('M30 6 l-9 22 h8 l-8 24 l22 -30 h-9 l8 -16 z'),
    bolt50: svg('M50 6 l-9 22 h8 l-8 24 l22 -30 h-9 l8 -16 z'),
    bolt70: svg('M70 6 l-9 22 h8 l-8 24 l22 -30 h-9 l8 -16 z'),
    shine: svg('M22 34 A32 32 0 0 1 44 14'),
    gearTeeth: gear,
    clawL: svg('M16 12 Q4 20 12 33'), clawR: svg('M44 12 Q56 20 48 33'),
    bolt: svg('M9 0 L2 10 h5 l-2 8 l9 -11 h-5 z'),
    diamond: svg('M50 2 l6 9 -6 9 -6 -9z'),
    arc5: svg('M50 8 A42 42 0 0 1 86 32'), arc3: svg('M50 24 A26 26 0 0 1 72 38'),
    flameA: svg('M28 0 Q50 110 72 0 Z'), flameB: svg('M38 0 Q50 70 62 0 Z'), flameC: svg('M45 0 Q50 36 55 0 Z'),
    plus: svg('M50 2 v16 M44 8 h12'),
    star5: svg(star5),
    hands: svg('M50 50 V22 M50 50 L68 60'), ticks: svg('M20 20 l8 8 M80 20 l-8 8'),
    crown: svg('M28 40 L34 18 L44 32 L50 12 L56 32 L66 18 L72 40 Z'),
    spark: svg('M0 -6 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z'),
    wing: svg('M48 30 Q30 0 2 6 Q14 14 8 20 Q20 22 12 30 Q24 32 16 40 Q30 40 26 50 Q40 44 48 34 Z'),
    wingLine: svg('M46 32 Q34 14 14 12'),
  };
}

export type PowerCtx = { W: number; H: number; sc: number; k: number; t: number; q: number; hx: number; hy: number };

const fill = (c: SkCanvas, p: SkPaint, path: SkPath, col: string, a = 1) => {
  'worklet';
  p.setStyle(0);
  p.setPathEffect(null);
  p.setColor(cc(col));
  p.setAlphaf(a);
  c.drawPath(path, p);
};
const line = (c: SkCanvas, p: SkPaint, path: SkPath, col: string, w: number, a = 1, fx: SkPathEffect | null = null) => {
  'worklet';
  p.setStyle(1);
  p.setStrokeWidth(w);
  p.setStrokeCap(1);
  p.setStrokeJoin(1);
  p.setPathEffect(fx);
  p.setColor(cc(col));
  p.setAlphaf(a);
  c.drawPath(path, p);
};
const circ = (c: SkCanvas, p: SkPaint, x: number, y: number, r: number, col: string, a = 1, w = 0, fx: SkPathEffect | null = null) => {
  'worklet';
  p.setStyle(w ? 1 : 0);
  p.setStrokeWidth(w);
  p.setPathEffect(fx);
  p.setColor(cc(col));
  p.setAlphaf(a);
  c.drawCircle(x, y, r, p);
};
const oval = (c: SkCanvas, p: SkPaint, cx: number, cy: number, rx: number, ry: number, col: string, a = 1, w = 0, fx: SkPathEffect | null = null) => {
  'worklet';
  p.setStyle(w ? 1 : 0);
  p.setStrokeWidth(w);
  p.setPathEffect(fx);
  p.setColor(cc(col));
  p.setAlphaf(a);
  c.drawOval(xywh(cx - rx, cy - ry, rx * 2, ry * 2), p);
};
const rect = (c: SkCanvas, p: SkPaint, x: number, y: number, w: number, h: number, r: number, col: string, a = 1, sw = 0) => {
  'worklet';
  p.setStyle(sw ? 1 : 0);
  p.setStrokeWidth(sw);
  p.setPathEffect(null);
  p.setColor(cc(col));
  p.setAlphaf(a);
  if (r) c.drawRRect(rrxy(x, y, w, h, r, r), p);
  else c.drawRect(xywh(x, y, w, h), p);
};

/** a 100-unit box of size `s` px centred over the character (`dy` design units down), then `fn` draws in it */
const onHero = (c: SkCanvas, o: PowerCtx, s: number, dy: number, fn: () => void) => {
  'worklet';
  c.save();
  c.translate(o.hx - s / 2, o.hy - 37 * HERO_K * o.sc - s / 2 + dy * HERO_K * o.sc);
  c.scale(s / 100, s / 100);
  fn();
  c.restore();
};
const turn = (c: SkCanvas, rad: number) => {
  'worklet';
  c.rotate((rad * 180) / Math.PI, 50, 50);
};

/** draws power `idx` (index + 1) if it belongs to this layer */
export function drawPower(c: SkCanvas, idx: number, behind: boolean, o: PowerCtx, S: PowerShapes) {
  'worklet';
  if (idx <= 0) return;
  const id = POWER_IDS[idx - 1];
  if (BEHIND.indexOf(id) >= 0 !== behind) return;
  const L = POWER_LOOK[id];
  const p = ringPaint();
  p.setAntiAlias(true);
  const { sc, t, q } = o;
  const K = sc * HERO_K;
  const P = (n: string) => S[n] as SkPath;
  const E = (n: string) => S[n] as SkPathEffect;
  if (id === 'visor') onHero(c, o, 130 * K, 0, () => {
    turn(c, t * 2.5);
    circ(c, p, 50, 50, 44, L.b, 1, 4, E('d14'));
    circ(c, p, 50, 50, 36, L.a, 1, 2, E('d4'));
    line(c, p, P('cross'), L.b, 4);
  });
  else if (id === 'zap') onHero(c, o, 120 * K, 55, () => {
    const a = 0.55 + 0.45 * Math.abs(Math.sin(t * 40));
    const bolts: [string, number, number][] = [['bolt30', 30, -14], ['bolt50', 50, 0], ['bolt70', 70, 14]];
    for (const [n, x, r] of bolts) {
      c.save();
      c.rotate(r, x, 10);
      fill(c, p, P(n), L.b, a);
      line(c, p, P(n), L.a, 2.5, a);
      c.restore();
    }
    oval(c, p, 50, 12, 30, 6, L.b, 0.6 * a);
  });
  else if (id === 'bubble') onHero(c, o, 120 * K, 0, () => {
    const w = 0.05 * Math.sin(t * 7);
    c.translate(50, 50);
    c.scale(1 + w, 1 - w);
    c.translate(-50, -50);
    circ(c, p, 50, 50, 46, L.a, 0.22);
    circ(c, p, 50, 50, 46, L.a, 1, 3);
    line(c, p, P('shine'), '#FFFFFF', 5, 0.9);
    for (const r of [0, 90, 180, 270]) {
      const x = 50 + 46 * Math.cos((r * Math.PI) / 180), y = 50 + 46 * Math.sin((r * Math.PI) / 180);
      circ(c, p, x, y, 3.5, L.b);
      circ(c, p, x, y, 3.5, BROWN, 1, 1);
    }
  });
  else if (id === 'bridge') onHero(c, o, 150 * K, -30, () => {
    c.translate(0, -(q * 60) * sc * (100 / (150 * K)));
    for (let i = 0; i < 14; i++) {
      const x = ((i * 37) % 90) + 2, y = ((i * 53) % 80) + 6;
      rect(c, p, x, y, 8, 8, 0, i % 2 ? L.a : L.b);
      rect(c, p, x, y, 8, 8, 0, BROWN, 1, 1);
    }
  });
  else if (id === 'gear') onHero(c, o, 100 * K, 34, () => {
    const g = (x: number, y: number, col: string, rot: number) => {
      c.save();
      const z = (34 * sc) / (100 * K) * (100 / 40);
      c.translate(x, y);
      c.scale(z, z);
      c.rotate((rot * 180) / Math.PI, 20, 20);
      fill(c, p, P('gearTeeth'), col);
      line(c, p, P('gearTeeth'), BROWN, 1.2);
      circ(c, p, 20, 20, 12, col);
      circ(c, p, 20, 20, 12, BROWN, 1, 2);
      circ(c, p, 20, 20, 4.5, '#FFF8EC');
      circ(c, p, 20, 20, 4.5, BROWN, 1, 1.5);
      c.restore();
    };
    const u = 100 / (100 * K);
    g(4 * sc * u, 45, L.b, t * 9);
    g(100 - 4 * sc * u - 34 * sc * u, 45, L.a, -t * 9);
  });
  else if (id === 'claw') {
    // a steel arm from the top of the screen down to just over the character
    const y = o.hy - 70 * K;
    if (y > 0) {
      const x0 = o.hx - 30 * sc;
      rect(c, p, x0 + 26 * sc, 0, 8 * sc, Math.max(0, y - 20 * sc), 0, L.b);
      rect(c, p, x0 + 26 * sc, 0, 2 * sc, Math.max(0, y - 20 * sc), 0, BROWN);
      rect(c, p, x0 + 32 * sc, 0, 2 * sc, Math.max(0, y - 20 * sc), 0, BROWN);
      c.save();
      c.translate(x0, y - 34 * sc);
      c.scale(sc, sc);
      rect(c, p, 14, 0, 32, 14, 4, L.a);
      rect(c, p, 14, 0, 32, 14, 4, BROWN, 1, 2);
      for (const n of ['clawL', 'clawR']) { line(c, p, P(n), BROWN, 6); line(c, p, P(n), L.b, 3); }
      c.restore();
    }
  } else if (id === 'wall') {
    // Bulwark: a hazard-striped shield wall along the bottom of the screen; you bounce off it
    const h = 26 * sc;
    const top = o.H - h - 8 * sc;
    const a = 0.75 + 0.25 * Math.sin(t * 8);
    const g = ringPaint();
    g.setAntiAlias(true);
    g.setColor(cc(L.b));
    g.setAlphaf(0.6 * a);
    g.setMaskFilter(blurOf(8 * sc));
    c.drawRect(xywh(0, top, o.W, h), g);
    c.save();
    c.clipRect(xywh(0, top, o.W, h), 1, true);
    rect(c, p, 0, top, o.W, h, 0, '#2A2A2A', a);
    const n = Math.ceil(o.W / (18 * sc)) + 4;
    for (let i = 0; i < n; i += 2) {
      const x = (i - 1) * 18 * sc;
      const sk = stripePath();
      sk.moveTo(x + h * 0.46, top - h * 0.3);
      sk.lineTo(x + h * 0.46 + 18 * sc, top - h * 0.3);
      sk.lineTo(x - h * 0.46 + 18 * sc, top + h * 1.3);
      sk.lineTo(x - h * 0.46, top + h * 1.3);
      sk.close();
      fill(c, p, sk, L.b, a);
    }
    c.restore();
    rect(c, p, 0, top, o.W, 3 * sc, 0, BROWN, a);
    rect(c, p, 0, top + h - 3 * sc, o.W, 3 * sc, 0, BROWN, a);
    const bx = o.W / 2 - 16 * sc;
    rect(c, p, bx, top - 3 * sc, 32 * sc, h, 6 * sc, L.a, a);
    rect(c, p, bx + sc, top - 2 * sc, 30 * sc, h - 2 * sc, 6 * sc, BROWN, a, 2 * sc);
    c.save();
    c.translate(bx + 8 * sc, top - 3 * sc + (h - 18 * sc) / 2);
    c.scale(sc, sc);
    fill(c, p, P('bolt'), L.b, a);
    line(c, p, P('bolt'), BROWN, 1.2, a);
    c.restore();
  } else if (id === 'zerog') onHero(c, o, 140 * K, 0, () => {
    turn(c, t * 2.2);
    oval(c, p, 50, 50, 46, 20, L.a, 1, 2, E('d3'));
    [0, 90, 180, 270].forEach((r, i) => {
      c.save();
      c.rotate(r, 50, 50);
      fill(c, p, P('diamond'), i % 2 ? L.a : L.b);
      line(c, p, P('diamond'), BROWN, 1.4);
      c.restore();
    });
  });
  else if (id === 'tailwind') onHero(c, o, 150 * K, 10, () => {
    turn(c, -t * 6);
    [0, 72, 144, 216, 288].forEach((r, i) => { c.save(); c.rotate(r, 50, 50); line(c, p, P('arc5'), i % 2 ? L.b : L.a, 5); c.restore(); });
    for (const r of [0, 120, 240]) { c.save(); c.rotate(r, 50, 50); line(c, p, P('arc3'), L.b, 3); c.restore(); }
  });
  else if (id === 'rocket') onHero(c, o, 110 * K, 70, () => {
    c.scale(1, 0.85 + 0.25 * Math.abs(Math.sin(t * 26)));
    circ(c, p, 22, 70, 12, L.a, 0.5);
    circ(c, p, 78, 78, 10, L.a, 0.45);
    fill(c, p, P('flameA'), L.b);
    line(c, p, P('flameA'), BROWN, 2);
    fill(c, p, P('flameB'), '#FFD27A');
    fill(c, p, P('flameC'), '#FFF6D8');
  });
  else if (id === 'auto') onHero(c, o, 130 * K, 0, () => {
    turn(c, t * 3);
    circ(c, p, 50, 50, 42, L.b, 1, 3);
    circ(c, p, 50, 50, 30, L.a, 1, 2, E('d6'));
    for (const r of [0, 90, 180, 270]) { c.save(); c.rotate(r, 50, 50); line(c, p, P('plus'), L.b, 3); c.restore(); }
  });
  else if (id === 'warp') onHero(c, o, 170 * K, 0, () => {
    const z = 0.4 + q * 1.1;
    const a = 1 - q * 0.8;
    c.translate(50, 50);
    c.scale(z, z);
    c.rotate((q * 4 * 180) / Math.PI, 0, 0);
    c.translate(-50, -50);
    circ(c, p, 50, 50, 44, L.b, a, 5);
    circ(c, p, 50, 50, 32, '#FFD84D', a, 4, E('d10'));
    circ(c, p, 50, 50, 20, L.a, 0.5 * a);
    fill(c, p, P('star5'), '#FFD84D', a);
    line(c, p, P('star5'), BROWN, 1.5, a);
  });
  else if (id === 'timefreeze') {
    // Argo: frost over the screen edges and a stopped clock at the top
    const e = 22 * sc;
    const { W, H } = o;
    for (const [x, y, w, h] of [[0, 0, W, e], [0, H - e, W, e], [0, 0, e, H], [W - e, 0, e, H]]) {
      rect(c, p, x, y, w, h, 0, '#9FE7FF', 0.42);
      rect(c, p, x, y, w, h, 0, L.b, 1, 1.5 * sc);
    }
    c.save();
    c.translate(W / 2 - 34 * o.k, H * 0.2);
    c.scale((68 * o.k) / 100, (68 * o.k) / 100);
    circ(c, p, 50, 50, 44, '#24365E', 0.85);
    circ(c, p, 50, 50, 44, L.b, 1, 6);
    for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * 30, 50, 50); rect(c, p, 48, 10, 4, 9, 0, L.b); c.restore(); }
    line(c, p, P('hands'), '#FFFFFF', 6);
    line(c, p, P('ticks'), L.b, 4);
    c.restore();
  } else if (id === 'stairs') onHero(c, o, 130 * K, -20, () => {
    const z = 0.6 + q * 0.7;
    const a = 1 - q * 0.6;
    c.translate(50, 50);
    c.scale(z, z);
    c.translate(-50, -50);
    fill(c, p, P('crown'), L.b, a);
    line(c, p, P('crown'), BROWN, 2.5, a);
    rect(c, p, 28, 38, 44, 8, 2, L.b, a);
    rect(c, p, 28, 38, 44, 8, 2, BROWN, a, 2.5);
    circ(c, p, 50, 42, 3, '#C8343B', a);
    [[12, 60], [88, 56], [20, 86], [80, 88], [50, 70]].forEach(([x, y], i) => {
      c.save();
      c.translate(x, y);
      fill(c, p, P('spark'), i % 2 ? '#FFF2B8' : L.b, a);
      c.restore();
    });
  });
  else if (id === 'wings') onHero(c, o, 170 * K, -4, () => {
    const f = 0.35 * Math.sin(t * 10);
    // each wing is a 50 x 60 drawing at 0.5 x 0.6 of the box, hinged at its inner edge
    for (const side of [-1, 1]) {
      c.save();
      if (side < 0) { c.translate(0, 20); c.rotate((-f * 180) / Math.PI, 50, 30); }
      else { c.translate(100, 20); c.scale(-1, 1); c.rotate((-f * 180) / Math.PI, 50, 30); }
      fill(c, p, P('wing'), L.a);
      line(c, p, P('wing'), BROWN, 2);
      line(c, p, P('wingLine'), L.b, 3);
      c.restore();
    }
    const u = 100 / (170 * K);
    const hw = 44 * sc * u, hh = 12 * sc * u;
    const g = ringPaint();
    g.setAntiAlias(true);
    g.setStyle(1);
    g.setStrokeWidth(3.5 * sc * u);
    g.setColor(cc('#F5C542'));
    g.setMaskFilter(blurOf(5 * sc * u));
    c.drawOval(xywh(50 - hw / 2, 12, hw, hh), g);
    oval(c, p, 50, 12 + hh / 2, hw / 2, hh / 2, '#F5C542', 1, 3.5 * sc * u);
  });
}
