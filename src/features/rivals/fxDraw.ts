import { Skia, type SkCanvas, type SkImage, type SkPaint, type SkPath, type SkPicture, type SkShader } from '@shopify/react-native-skia';
import { cc, ringPaint, rrxy, saveLayerIn, xywh } from '@/features/engine/draw';

/**
 * The 15 rival effects drawn by the Skia engine (Yazan 2026-12-07: effects must always play whole and smooth).
 * Same looks as the approved views (effects-v1 previews, light versions of 2026-12-05/06), but each is now a worklet
 * that draws one frame for a time `t` (ms since it started) on the UI thread: nothing mounts, nothing decodes, and a
 * pause holds it exactly where it is.
 */
export type EffectId =
  | 'visorFog' | 'static' | 'underwater' | 'pixelate' | 'boltRain' | 'cautionTape' | 'groundPound' | 'starryNight'
  | 'snowDrift' | 'clawSlash' | 'mindBlur' | 'disco' | 'freeze' | 'blackout' | 'featherStorm';
/** every effect (the loading page draws each once to warm it: effects.tsx) */
export const EFFECT_IDS: EffectId[] = ['visorFog', 'static', 'underwater', 'pixelate', 'boltRain', 'cautionTape', 'groundPound', 'starryNight',
  'snowDrift', 'clawSlash', 'mindBlur', 'disco', 'freeze', 'blackout', 'featherStorm'];

const rnd = (seed: number) => {
  let a = seed >>> 0;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
};

// ---------- shapes (made once) ----------

export const gearPath = (teeth: number) => {
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 ? 40 : 48;
    d += `${i ? 'L' : 'M'}${50 + r * Math.cos(a0)} ${50 + r * Math.sin(a0)} L${50 + r * Math.cos(a1)} ${50 + r * Math.sin(a1)} `;
  }
  return `${d}Z M64 50 A14 14 0 1 0 36 50 A14 14 0 1 0 64 50 Z`;
};
export const SPLAT = 'M50 8 C58 8 60 22 68 20 C78 17 84 8 90 16 C96 24 82 32 86 40 C90 48 99 50 96 60 C93 70 80 64 76 72 C72 80 82 92 72 96 C62 100 58 86 50 88 C42 90 38 100 28 96 C18 92 26 80 22 72 C18 64 4 70 3 60 C2 50 14 48 14 40 C14 32 2 26 9 17 C16 8 24 20 32 19 C40 18 42 8 50 8 Z';
const rip = (seed: number) => {
  const r = rnd(seed);
  const top: string[] = [], bot: string[] = [];
  for (let x = 0; x <= 140; x += 7) {
    const taper = Math.sin((x / 140) * Math.PI);
    top.push(`${x} ${(12 - taper * (7 + r() * 4)).toFixed(1)}`);
    bot.push(`${x} ${(12 + taper * (7 + r() * 4)).toFixed(1)}`);
  }
  return `M${top.join(' L')} L${bot.reverse().join(' L')} Z`;
};
const spiral = () => {
  let d = 'M50 50';
  for (let i = 1; i <= 220; i++) {
    const a = i * 0.12, r = i * 0.34;
    d += ` L${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  }
  return d;
};
const rays = () => Array.from({ length: 12 }, (_, i) => {
  const a0 = (i / 12) * Math.PI * 2, a1 = a0 + Math.PI / 18;
  return `M50 50 L${50 + 70 * Math.cos(a0)} ${50 + 70 * Math.sin(a0)} L${50 + 70 * Math.cos(a1)} ${50 + 70 * Math.sin(a1)} Z`;
}).join(' ');
const svg = (d: string, evenOdd = false) => {
  const p = Skia.Path.MakeFromSVGString(d)!;
  if (evenOdd) p.setFillType(1);
  return p;
};

const GEARS = [
  { x: 0.2, y: 0.22, r: 0.36, t: 10, c: '#C9A24A', dir: 1 }, { x: 0.74, y: 0.18, r: 0.32, t: 9, c: '#9AA6AE', dir: -1 },
  { x: 0.5, y: 0.52, r: 0.4, t: 12, c: '#B98A3A', dir: -1 }, { x: 0.12, y: 0.74, r: 0.3, t: 8, c: '#8E9AA3', dir: 1 },
  { x: 0.86, y: 0.62, r: 0.34, t: 10, c: '#D0B060', dir: 1 }, { x: 0.42, y: 0.92, r: 0.3, t: 8, c: '#A7B2BA', dir: 1 },
  { x: 0.82, y: 0.96, r: 0.26, t: 8, c: '#B98A3A', dir: -1 },
];
const SPLATS = [
  { x: 0.28, y: 0.3, z: 0.75, c: '#E8574A', rot: 10 }, { x: 0.74, y: 0.26, z: 0.7, c: '#F2B33D', rot: -30 },
  { x: 0.5, y: 0.6, z: 0.85, c: '#3FA7D6', rot: 45 }, { x: 0.22, y: 0.78, z: 0.68, c: '#6CC04A', rot: -15 },
  { x: 0.8, y: 0.78, z: 0.7, c: '#A86CD9', rot: 70 },
];
const RIPS = [{ y: 0.22, a: -14, seed: 5, delay: 0 }, { y: 0.52, a: 10, seed: 9, delay: 180 }, { y: 0.8, a: -8, seed: 13, delay: 360 }];

type Shapes = {
  gears: SkPath[];
  splat: SkPath;
  rips: SkPath[];
  spiral: SkPath;
  rays: SkPath;
  drift: SkPath;
  /** unit gradients, scaled into place when drawn */
  fog1: SkShader;
  fog2: SkShader;
  water: SkShader;
  night: SkShader;
  snow: SkShader;
  curtL: SkShader;
  curtR: SkShader;
  spot: SkShader;
  ice: SkShader;
  holy: SkShader;
  dark: SkShader;
};
let shapes: Shapes | null = null;
const C = (c: string) => cc(c);
const radial = (stops: [number, string][]) => Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, stops.map((s) => C(s[1])), stops.map((s) => s[0]), 0);
const linear = (x1: number, y1: number, stops: [number, string][]) => Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: x1, y: y1 }, stops.map((s) => C(s[1])), stops.map((s) => s[0]), 0);
/** the shapes, made on first use (the Skia engine is ready by then on every platform) */
export function fxShapes(): Shapes {
  if (shapes) return shapes;
  shapes = {
    gears: GEARS.map((g) => svg(gearPath(g.t), true)),
    splat: svg(SPLAT),
    rips: RIPS.map((q) => svg(rip(q.seed))),
    spiral: svg(spiral()),
    rays: svg(rays()),
    drift: svg('M0 12 Q10 4 20 10 T40 9 T60 11 T80 8 T100 11 V20 H0z'),
    fog1: radial([[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]),
    fog2: radial([[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]),
    water: linear(0, 1, [[0, 'rgba(110,200,238,0.9)'], [1, 'rgba(30,110,185,0.94)']]),
    night: radial([[0, '#3B2A6E'], [0.7, '#160E2E'], [1, '#160E2E']]),
    snow: linear(0, 1, [[0, '#FBFDFF'], [0.14, '#FBFDFF'], [1, '#E6F0F8']]),
    curtL: linear(1, 0, [[0, '#C8243A'], [1, '#8E1426']]),
    curtR: linear(1, 0, [[0, '#8E1426'], [1, '#C8243A']]),
    spot: radial([[0, 'rgba(255,244,200,0.55)'], [1, 'rgba(255,244,200,0)']]),
    ice: linear(1, 1, [[0, '#E4F6FF'], [0.5, '#B5E0F5'], [1, '#D6F0FC']]),
    holy: radial([[0, 'rgba(255,255,255,1)'], [0.55, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]),
    // Sovereign's light: clear inside 60% of the radius, soft to dark at the edge, dark beyond
    dark: radial([[0, 'rgba(10,6,4,0)'], [0.6, 'rgba(10,6,4,0)'], [1, 'rgba(10,6,4,0.97)']]),
  };
  return shapes;
}

// ---------- what is set up once per effect, on the app thread ----------

export type FxPrep = {
  S: number;
  u: number;
  /** Underwater: bubbles; Snow: flakes; Vex: stars; Pixel: the sampled colours */
  dots: { x: number; y: number; z: number; d: number; ph: number }[];
  ripples: SkPath | null;
  pixels: SkPicture | null;
  freeze: SkPicture | null;
};

const picture = (S: number, draw: (c: SkCanvas) => void) => {
  const r = Skia.PictureRecorder();
  draw(r.beginRecording(Skia.XYWHRect(0, 0, S, S)));
  return r.finishRecordingAsPicture();
};

/** everything an effect needs that does not move, made once when it starts */
export function prepFx(id: EffectId, S: number, u: number, cells: { x: number; y: number }[], colorAt: (x: number, y: number) => string): FxPrep {
  fxShapes();
  const out: FxPrep = { S, u, dots: [], ripples: null, pixels: null, freeze: null };
  if (id === 'underwater') {
    const r = rnd(3);
    out.dots = Array.from({ length: 10 }, () => ({ x: r() * S * 0.95, y: 0, z: u * (9 + r() * 16), d: 2200 + r() * 1800, ph: r() }));
    let d = '';
    const W2 = S * 2;
    [0.2, 0.42, 0.64, 0.86].forEach((f, i) => {
      const y = S * f, a = (i % 2 ? 7 : 5) * u;
      d += ` M0 ${y}`;
      for (let x = 0; x <= W2; x += S / 8) d += ` Q${x + S / 16} ${y - a} ${x + S / 8} ${y}`;
    });
    out.ripples = svg(d);
  } else if (id === 'snowDrift') {
    const r = rnd(17);
    out.dots = Array.from({ length: 24 }, () => ({ x: r() * S, y: 0, z: u * (4 + r() * 7), d: 1600 + r() * 1600, ph: r() }));
  } else if (id === 'starryNight') {
    const r = rnd(13);
    const step = Math.max(1, Math.ceil(cells.length / 30));
    out.dots = cells.filter((_, i) => i % step === 0).map((c) => ({ x: c.x, y: c.y, z: 6 * u, d: 1200 + r() * 1400, ph: r() }));
  } else if (id === 'pixelate') {
    // sampled once when it starts (at most 24 across), so it is light even on a live board
    const b = Math.max(10 * u, S / 24);
    const N = Math.ceil(S / b);
    out.pixels = picture(S, (c) => {
      const p = Skia.Paint();
      const st = Skia.Paint();
      st.setStyle(1);
      st.setStrokeWidth(1);
      st.setColor(C('rgba(40,20,10,0.12)'));
      for (let r = 0; r < N; r++) for (let cc = 0; cc < N; cc++) {
        p.setColor(C(colorAt(Math.min(S - 1, cc * b + b / 2), Math.min(S - 1, r * b + b / 2))));
        const rc = Skia.XYWHRect(cc * b, r * b, b, b);
        c.drawRect(rc, p);
        c.drawRect(rc, st);
      }
    });
  } else if (id === 'freeze') {
    const sh = fxShapes();
    out.freeze = picture(S, (c) => {
      const p = Skia.Paint();
      c.save();
      c.scale(S, S);
      p.setShader(sh.ice);
      c.drawRect(Skia.XYWHRect(0, 0, 1, 1), p);
      c.restore();
      const dot = Skia.Paint();
      dot.setColor(C('rgba(255,255,255,0.9)'));
      const a = 34 * u;
      for (let y = 0; y < S; y += a) for (let x = 0; x < S; x += a) c.drawCircle(x + a * 0.2, y + a * 0.25, 2 * u, dot);
      dot.setColor(C('rgba(255,255,255,0.8)'));
      const b2 = 26 * u;
      for (let y = 0; y < S; y += b2) for (let x = 0; x < S; x += b2) c.drawCircle(x + b2 * 0.7, y + b2 * 0.6, 1.5 * u, dot);
      const ln = Skia.Paint();
      ln.setStyle(1);
      ln.setStrokeCap(1);
      ln.setStrokeWidth(5 * u);
      ln.setColor(C('rgba(255,255,255,0.85)'));
      c.drawLine(S * 0.08, S * 0.3, S * 0.3, S * 0.08, ln);
      c.drawLine(S * 0.08, S * 0.42, S * 0.42, S * 0.08, ln);
      ln.setStrokeWidth(4 * u);
      ln.setColor(C('rgba(255,255,255,0.9)'));
      c.drawRRect(Skia.RRectXY(Skia.XYWHRect(3 * u, 3 * u, S - 6 * u, S - 6 * u), 14 * u, 14 * u), ln);
    });
  }
  return out;
}

// ---------- motion helpers (worklets) ----------

const clamp01 = (x: number) => { 'worklet'; return x < 0 ? 0 : x > 1 ? 1 : x; };
const outCubic = (x: number) => { 'worklet'; return 1 - (1 - x) ** 3; };
const inCubic = (x: number) => { 'worklet'; return x * x * x; };
const outQuad = (x: number) => { 'worklet'; return 1 - (1 - x) * (1 - x); };
const inQuad = (x: number) => { 'worklet'; return x * x; };
const inOutQuad = (x: number) => { 'worklet'; return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x); };
const outBack2 = (x: number) => { 'worklet'; const y = 1 - x; return 1 - y * y * (3 * y - 2); };
/** 0..1 on a loop of `dur` ms, started part way at `ph` (so the effect starts full) */
const loop = (t: number, dur: number, ph = 0) => { 'worklet'; const v = t / dur + ph; return v - Math.floor(v); };
/** a layer's opacity: in over `inMs`, out over the last `outMs` */
const fade = (t: number, ms: number, inMs: number, outMs: number) => {
  'worklet';
  const a = inMs > 0 ? clamp01(t / inMs) : 1;
  const b = outMs > 0 ? clamp01((ms - t) / outMs) : 1;
  return Math.min(a, b);
};
/** draws `fn` at opacity `a` (one layer, so overlapping parts don't add up) */
const layer = (c: SkCanvas, S: number, a: number, fn: () => void) => {
  'worklet';
  if (a <= 0.002) return;
  if (a >= 0.998) { fn(); return; }
  const p = ringPaint();
  p.setAlphaf(a);
  saveLayerIn(c, p, 0, 0, S, S);
  fn();
  c.restore();
};
const paint = (col: string) => { 'worklet'; const p = ringPaint(); p.setAntiAlias(true); p.setColor(cc(col)); return p; };
const stroke = (col: string, w: number) => { 'worklet'; const p = paint(col); p.setStyle(1); p.setStrokeWidth(w); return p; };
/** a unit gradient stretched over a box */
const shade = (c: SkCanvas, sh: SkShader, x: number, y: number, w: number, h: number, circle = false) => {
  'worklet';
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setShader(sh);
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  if (circle) c.drawCircle(0, 0, 1, p);
  else c.drawRect(Skia.XYWHRect(0, 0, 1, 1), p);
  c.restore();
};
/** a unit radial gradient centred at (cx, cy) with radii (rx, ry), filling the whole board (its last colour beyond) */
const shadeFill = (c: SkCanvas, sh: SkShader, cx: number, cy: number, rx: number, ry: number, S: number) => {
  'worklet';
  const p = Skia.Paint();
  p.setShader(sh);
  c.save();
  c.translate(cx, cy);
  c.scale(rx, ry);
  c.drawRect(Skia.XYWHRect(-cx / rx, -cy / ry, S / rx, S / ry), p);
  c.restore();
};
const rect = (c: SkCanvas, x: number, y: number, w: number, h: number, p: SkPaint) => { 'worklet'; c.drawRect(xywh(x, y, w, h), p); };

// ---------- the 15 effects ----------

/**
 * One frame of an effect at `t` ms of `ms`. `light` = Sovereign's light (board coordinates, x < 0 = it wanders).
 */
export function drawFx(c: SkCanvas, id: EffectId, t: number, ms: number, P: FxPrep, sh: Shapes, noise: SkImage[], light: { x: number; y: number }) {
  'worklet';
  const S = P.S, u = P.u;
  if (id === 'visorFog') {
    // Bibo: thick fog on the visor; clears in the last 40%
    const o = t < ms * 0.6 ? 1 : 1 - inQuad(clamp01((t - ms * 0.6) / (ms * 0.4)));
    layer(c, S, o, () => {
      rect(c, 0, 0, S, S, paint('#EAF1F6'));
      const B = S * 1.3;
      const dr = Math.sin(loop(t, 4000) * Math.PI * 2);
      shade(c, sh.fog1, -S * 0.15 + B * 0.32 + dr * S * 0.06, -S * 0.15 + B * 0.36, B * 0.36, B * 0.28, true);
      shade(c, sh.fog2, -S * 0.15 + B * 0.66 - dr * S * 0.07, -S * 0.15 + B * 0.64, B * 0.4, B * 0.3, true);
    });
  } else if (id === 'static') {
    // Linky: TV static flickers on (0.42 s) and off (0.26 s)
    if (t % 680 < 420 && noise.length) {
      const img = noise[Math.floor(t / 60) % noise.length];
      const p = ringPaint();
      p.setAlphaf(0.92);
      c.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(0, 0, S, S), p);
    }
  } else if (id === 'underwater') {
    // Bloop: deep water, ripples sliding across, bubbles rising
    layer(c, S, fade(t, ms, 250, 350), () => {
      shade(c, sh.water, 0, 0, S, S);
      if (P.ripples) {
        c.save();
        c.translate(-loop(t, 2600) * S, 0);
        const st = stroke('rgba(255,255,255,0.45)', 3 * u);
        st.setStrokeCap(1);
        c.drawPath(P.ripples, st);
        c.restore();
      }
      const ring = stroke('rgba(255,255,255,0.85)', 2);
      const body = paint('rgba(170,222,245,0.3)');
      const shine = paint('rgba(255,255,255,0.75)');
      for (const b of P.dots) {
        const k = loop(t, b.d, b.ph);
        const x = b.x + 12 * u * k, y = S + 20 * u - 480 * u * k;
        const r = b.z / 2;
        c.drawCircle(x + r, y + r, r, body);
        c.drawCircle(x + r, y + r, r - 1, ring);
        c.drawCircle(x + b.z * 0.35, y + b.z * 0.33, b.z * 0.15, shine);
      }
    });
  } else if (id === 'pixelate') {
    // Pixel: big pixels sampled once
    const pic = P.pixels;
    if (pic) layer(c, S, fade(t, ms, 120, 300), () => { c.drawPicture(pic); });
  } else if (id === 'boltRain') {
    // Sprocket: a wall of gears rolls in, turns, rolls out
    const outAt = Math.max(380, ms - 420);
    const x = t < 380 ? -S * 1.1 * (1 - outCubic(t / 380)) : t < outAt ? 0 : S * 1.1 * inCubic(clamp01((t - outAt) / 420));
    c.save();
    c.translate(x, 0);
    rect(c, 0, 0, S, S, paint('#4A3A2E'));
    const spin = loop(t, 2600);
    const edge = stroke('#2E2218', 2.5);
    edge.setStrokeJoin(1);
    const ring = stroke('rgba(255,255,255,0.25)', 3);
    for (let i = 0; i < GEARS.length; i++) {
      const g = GEARS[i];
      const z = g.r * 2 * S;
      c.save();
      c.translate(g.x * S, g.y * S);
      c.rotate(spin * 360 * g.dir * (10 / g.t), 0, 0);
      c.scale(z / 100, z / 100);
      c.translate(-50, -50);
      c.drawPath(sh.gears[i], paint(g.c));
      c.drawPath(sh.gears[i], edge);
      c.drawCircle(50, 50, 28, ring);
      c.restore();
    }
    c.restore();
  } else if (id === 'cautionTape') {
    // Kit: paint splats slap on one after another, then fade
    layer(c, S, fade(t, ms, 0, 450), () => {
      const hl = paint('rgba(255,255,255,0.35)');
      for (let i = 0; i < SPLATS.length; i++) {
        const q = SPLATS[i];
        const tt = t - i * 140;
        if (tt <= 0) continue;
        const sc = tt < 110 ? 1.12 * outQuad(tt / 110) : tt < 200 ? 1.12 - 0.12 * ((tt - 110) / 90) : 1;
        const z = q.z * S;
        c.save();
        c.translate(q.x * S, q.y * S);
        c.rotate(q.rot, 0, 0);
        c.scale((sc * z) / 100, (sc * z) / 100);
        c.translate(-50, -50);
        c.drawPath(sh.splat, paint(q.c));
        c.drawCircle(38, 36, 7, hl);
        c.restore();
      }
    });
  } else if (id === 'groundPound') {
    // Bulwark: a brick wall builds row by row, holds, then crumbles
    const rows = 6, h = S / rows, build = 520, bw = S / 4;
    const bg = paint('#E6D7C3');
    const b1 = paint('#B5573A'), b2 = paint('#C2643F');
    const edge = stroke('#7E3A24', 1.5);
    for (let i = 0; i < rows; i++) {
      const inAt = ((rows - 1 - i) / rows) * build;
      const outAt = Math.max(build + 200, ms - 600) + (i % 3) * 70;
      let p = 0;
      if (t >= inAt) p = t < inAt + 110 ? outQuad((t - inAt) / 110) : 1;
      if (t >= outAt) p = 1 + inQuad(clamp01((t - outAt) / 380));
      if (p <= 0) continue;
      const a = p <= 1 ? 1 : 2 - p;
      if (a <= 0) continue;
      const dy = p <= 1 ? -h * 0.5 * (1 - p) : h * 1.5 * (p - 1);
      const rot = p > 1 ? (i % 2 ? 6 : -6) * (p - 1) : 0;
      layer(c, S, a, () => {
        c.save();
        c.translate(S / 2, i * h + dy + h / 2);
        if (rot) c.rotate(rot, 0, 0);
        c.translate(-S / 2, -h / 2);
        rect(c, 0, 0, S, h + 1, bg);
        const off = i % 2 ? -bw / 2 : 0;
        for (let j = 0; j < 6; j++) {
          const rr = rrxy(off + j * bw + 2, 2, bw - 4, h - 3, 3, 3);
          c.drawRRect(rr, j % 2 ? b1 : b2);
          c.drawRRect(rr, edge);
        }
        c.restore();
      });
    }
  } else if (id === 'starryNight') {
    // Vex: night falls; a star twinkles on the tiles
    layer(c, S, fade(t, ms, 500, 400), () => {
      shadeFill(c, sh.night, S * 0.3, S * 0.2, S * 1.2, S * 0.9, S);
      const glow = paint('rgba(200,180,255,0.8)');
      glow.setMaskFilter(Skia.MaskFilter.MakeBlur(0, P.u * 4, true));
      const star = paint('#F3E9FF');
      for (const s of P.dots) {
        const k = 1 - Math.abs(Math.sin(loop(t, s.d, s.ph) * Math.PI));
        const r = (s.z / 2) * (0.5 + 0.5 * k);
        const a = 0.2 + 0.8 * k;
        glow.setAlphaf(0.8 * a);
        star.setAlphaf(a);
        c.drawCircle(s.x, s.y, r * 1.6, glow);
        c.drawCircle(s.x, s.y, r, star);
      }
    });
  } else if (id === 'snowDrift') {
    // Nimbus: snow pours down, a drift rises over the board, holds, then slides away
    const t1 = ms * 0.62, t2 = ms * 0.85;
    const p = t < t1 ? inOutQuad(t / t1) : t < t2 ? 1 : 1 + inOutQuad(clamp01((t - t2) / (ms * 0.15)));
    const H = S * 1.2;
    const y = p <= 1 ? H * (1 - p) : H * (p - 1);
    const top = S + S * 0.06 - H + y;
    layer(c, S, p <= 1 ? 1 : 1 - 0.4 * (p - 1), () => {
      c.save();
      c.translate(0, top - 18 * u);
      c.scale(S / 100, u);
      c.drawPath(sh.drift, paint('#FBFDFF'));
      c.restore();
      shade(c, sh.snow, 0, top, S, H);
    });
    const flake = paint('#FFFFFF');
    const halo = paint('rgba(120,160,200,0.6)');
    halo.setMaskFilter(Skia.MaskFilter.MakeBlur(0, 2 * u, true));
    for (const f of P.dots) {
      const k = loop(t, f.d, f.ph);
      const x = f.x - 20 * u * k + f.z / 2, yy = -10 * u + 420 * u * k + f.z / 2;
      c.drawCircle(x, yy, f.z / 2 + u, halo);
      c.drawCircle(x, yy, f.z / 2, flake);
    }
  } else if (id === 'clawSlash') {
    // Ember: three rips tear open across the board, then fade
    layer(c, S, fade(t, ms, 0, Math.min(900, ms * 0.3)), () => {
      const w = S * 1.4, h = S * 0.2;
      const cols = ['#FFF3DF', '#FF7A1E', '#2A0E04', '#140602'];
      for (let i = 0; i < RIPS.length; i++) {
        const q = RIPS[i];
        const tt = t - q.delay;
        if (tt <= 0) continue;
        const p = Math.max(0.05, outBack2(clamp01(tt / 200)));
        c.save();
        c.translate(S / 2, q.y * S);
        c.rotate(q.a, 0, 0);
        c.scale(1, p);
        c.translate(-w / 2, -h / 2);
        c.scale(w / 140, h / 24);
        // the torn paper's light edge, the burning rim, then the dark gap (as in the approved look)
        const lay: [number, number, number][] = [[-1.4, 1.12, -0.2], [0, 1, 0], [12, 0.7, -12], [12, 0.4, -12]];
        for (let j = 0; j < 4; j++) {
          const [a, s, b] = lay[j];
          c.save();
          c.translate(0, a);
          c.scale(1, s);
          c.translate(0, b);
          c.drawPath(sh.rips[i], paint(cols[j]));
          c.restore();
        }
        c.restore();
      }
    });
  } else if (id === 'mindBlur') {
    // Cortex: a big hypnotic spiral spins over the board
    layer(c, S, fade(t, ms, 220, 350), () => {
      rect(c, 0, 0, S, S, paint('#F4ECFF'));
      const B = S * 1.5;
      c.save();
      c.translate(S / 2, S / 2);
      c.rotate(loop(t, 1600) * 360, 0, 0);
      c.scale(B / 100, B / 100);
      c.translate(-50, -50);
      const st = stroke('#7B4FC8', 5.5);
      st.setStrokeCap(1);
      st.setStrokeJoin(1);
      c.drawPath(sh.spiral, st);
      c.restore();
      c.drawCircle(S / 2, S / 2, S * 0.06, paint('#7B4FC8'));
    });
  } else if (id === 'disco') {
    // Zenith: stage curtains swing shut under a spotlight, then open again
    const p = t < 420 ? outCubic(t / 420) : t < ms - 480 ? 1 : 1 - inCubic(clamp01((t - (ms - 480)) / 480));
    const half = S * 0.55;
    const fold = paint('rgba(0,0,0,0.16)');
    const curtain = (x: number, g: SkShader) => {
      shade(c, g, x, 0, half, S);
      for (let i = 0; i < 5; i++) rect(c, x + (i * half) / 5, 0, half / 10, S, fold);
    };
    curtain(-S * 0.55 * (1 - p), sh.curtL);
    curtain(S - half + S * 0.55 * (1 - p), sh.curtR);
    rect(c, 0, 0, S, S * 0.1, paint('#7A1020'));
    rect(c, 0, S * 0.1 - 3, S, 3, paint('#E7B53C'));
    layer(c, S, p, () => { shade(c, sh.spot, S / 2, S * 0.55, S * 0.4, S * 0.42, true); });
  } else if (id === 'freeze') {
    // Argo: one solid block of ice; melts away at the end
    const pic = P.freeze;
    if (pic) layer(c, S, fade(t, ms, 300, 500), () => { c.drawPicture(pic); });
  } else if (id === 'blackout') {
    // Sovereign: blackout, a small light wanders or follows your finger
    const s = t / 1000;
    const auto = light.x < 0;
    const x = auto ? S * (0.5 + 0.32 * Math.cos(s * 1.3)) : light.x;
    const y = auto ? S * (0.5 + 0.3 * Math.sin(s * 2.1)) : light.y;
    const R = S * 0.2;
    layer(c, S, fade(t, ms, 200, 300), () => {
      shadeFill(c, sh.dark, x, y, R, R, S);
    });
  } else if (id === 'featherStorm') {
    // Halo: a blinding holy light with turning rays
    layer(c, S, fade(t, ms, 250, 600), () => {
      rect(c, 0, 0, S, S, paint('#FFF6DC'));
      const B = S * 1.8;
      c.save();
      c.translate(S / 2, S / 2);
      c.rotate(loop(t, 6000) * 360, 0, 0);
      c.scale(B / 100, B / 100);
      c.translate(-50, -50);
      c.drawPath(sh.rays, paint('rgba(255,224,138,0.7)'));
      c.restore();
      shade(c, sh.holy, S / 2, S / 2, S * 0.5, S * 0.5, true);
      c.save();
      c.translate(S / 2, S * 0.5);
      c.scale(1, 0.3);
      c.drawCircle(0, 0, S * 0.2, stroke('#E8B93C', S * 0.022));
      c.restore();
    });
  }
}
