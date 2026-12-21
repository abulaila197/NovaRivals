import { useFrameSlot, useLiveFrames } from '@/features/engine/liveLoop';
import { useCoverWarm } from '@/features/loading/coverWarm';
import { Skia, type SkCanvas, type SkFont, type SkImage, type SkPaint, type SkPicture, type SkShader } from '@shopify/react-native-skia';
import { useCallback, useMemo } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { CharId } from '@/features/characters/data';
import { THEMES } from '@/features/sky/themes';
import type { Gate } from './course';
import { CAP_H, CAP_W, NPA, PCOL, TRAIL, type Engine, type JetEvent } from './engine';
import { jetEngine, mirrorOf, type JetMirror } from './host';
import { BAND_H, BAR_HALF, BAR_T, BOOST_S, DRONE_R, ease, GATE_W, HERO_H, HERO_X, SPACING, THEME_EVERY, WIND_HALF } from './tune';
import { cc, drawOff, profMark, profSlow, profStart, frameBegin, frameEnd, makePool, now, poolPath, profAdd, rrxy, xywh } from '@/features/engine/draw';

/**
 * Jet Hop drawn by the Skia game engine, on the UI thread, in the same frame the rules step (host.ts). Look (Yazan
 * 2026-12-13): Sky Tower's sky and its 5 themes, a new theme and gate set every 25 gates; the gate pictures are Yazan's
 * Flow art (bottom pipe as drawn, the top one flipped, the body repeated when a pipe is long); the 15 Flow flying poses.
 * Effects drawn as approved in the previews (newapp/previews/jet-v1: effects v2..v6, obstacles v2, wind v3, boost A).
 */
const BROWN = '#4A2A18';
const CREAM = '#FBEBDD';

export const FLY: Record<CharId, number> = {
  argo: require('../../../assets/characters/fly/argo.webp'),
  bibo: require('../../../assets/characters/fly/bibo.webp'),
  bloop: require('../../../assets/characters/fly/bloop.webp'),
  bulwark: require('../../../assets/characters/fly/bulwark.webp'),
  cortex: require('../../../assets/characters/fly/cortex.webp'),
  ember: require('../../../assets/characters/fly/ember.webp'),
  halo: require('../../../assets/characters/fly/halo.webp'),
  kit: require('../../../assets/characters/fly/kit.webp'),
  linky: require('../../../assets/characters/fly/linky.webp'),
  nimbus: require('../../../assets/characters/fly/nimbus.webp'),
  pixel: require('../../../assets/characters/fly/pixel.webp'),
  sovereign: require('../../../assets/characters/fly/sovereign.webp'),
  sprocket: require('../../../assets/characters/fly/sprocket.webp'),
  vex: require('../../../assets/characters/fly/vex.webp'),
  zenith: require('../../../assets/characters/fly/zenith.webp'),
};
const GATES = [
  require('../../../assets/images/jet/gate-0.webp'), require('../../../assets/images/jet/gate-1.webp'), require('../../../assets/images/jet/gate-2.webp'),
  require('../../../assets/images/jet/gate-3.webp'), require('../../../assets/images/jet/gate-4.webp'),
];
/** each gate picture's body width and cap height in picture pixels (measured from the Flow pictures) */
const G_BODY = [150, 157, 178, 179, 180];
const G_CAP = [61, 84, 123, 205, 190];
const DRONE = require('../../../assets/images/sky/drone.webp');
export type JetImgs = Record<'hero' | 'drone' | 'g0' | 'g1' | 'g2' | 'g3' | 'g4', SkImage>;
export const jetPictures = (char: CharId) => ({ hero: FLY[char], drone: DRONE, g0: GATES[0], g1: GATES[1], g2: GATES[2], g3: GATES[3], g4: GATES[4] });

/**
 * Camera shake (Yazan 2026-12-14: the old shake moved the whole picture and left bare strips at the screen edges).
 * A hit or a rewind gives the camera a jolt that fades out smoothly (trauma squared, two slow sines per axis), and
 * the sky, hills and ground are drawn OVER px past every edge, so whatever the camera does no edge is ever bare.
 */
const SHAKE_S = 0.35;
const SHAKE_PX = 7;
export const OVER = 24;
function cameraShake(t: number, at: number, sc: number) {
  'worklet';
  const age = t - at;
  if (age < 0 || age >= SHAKE_S) return { x: 0, y: 0 };
  const tr = 1 - age / SHAKE_S;
  const a = tr * tr * SHAKE_PX * Math.max(0.8, sc);
  return { x: a * (0.65 * Math.sin(t * 47 + 1.3) + 0.35 * Math.sin(t * 83 + 0.4)), y: a * (0.6 * Math.cos(t * 41 + 2.1) + 0.4 * Math.sin(t * 71 + 0.9)) };
}

/** the screen: size, scale (px per world unit), the band's top (px) */
export type JetView = { W: number; H: number; sc: number; top: number; k: number };

/** paints and shapes, made once per screen (JS), used every frame on the UI thread */
function kit(H: number) {
  const P = () => { const p = Skia.Paint(); p.setAntiAlias(true); return p; };
  const S = (w: number) => { const p = P(); p.setStyle(1); p.setStrokeWidth(w); p.setStrokeCap(1); p.setStrokeJoin(1); return p; };
  const star = Skia.Path.Make();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r); else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.close();
  const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const stars: number[] = [];
  for (let i = 0; i < 40; i++) stars.push(rnd(i * 9), rnd(i * 5), rnd(i), 0.4 + 0.6 * rnd(i * 3));
  const skies: SkShader[] = THEMES.map((th) => Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: H }, [cc(th.b1), cc(th.b2)], null, 0));
  const hex = Skia.Path.Make();
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; if (i === 0) hex.moveTo(Math.cos(a), Math.sin(a)); else hex.lineTo(Math.cos(a), Math.sin(a)); }
  hex.close();
  return {
    fill: P(), fill2: P(), line: S(3), thin: S(1.5), img: P(), star, stars, skies, hex,
    // shapes rebuilt every frame (ground stripes): reset and refilled, never made anew
    path: Skia.Path.Make(),
    // the hill outlines, built once per stretch of travel (hillPath), and where each one starts (4 numbers per layer)
    hills: [Skia.Path.Make(), Skia.Path.Make()],
    hillAt: [NaN, 0, 0, 0, NaN, 0, 0, 0] as number[],
    // per-frame paths come from here (engine/draw): no new Skia object each frame
    pool: makePool(0, 7), g3: [0, 0, 0] as number[], cp: [0, 0] as number[],
    bolt: Skia.Path.MakeFromSVGString('M0.15 -1 L-0.55 0.1 L-0.02 0.1 L-0.2 1 L0.6 -0.15 L0.05 -0.15 Z')!,
    glow: Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, [cc('rgba(255,214,90,0.75)'), cc('rgba(255,214,90,0)')], [0, 1], 0),
    dash: Skia.PathEffect.MakeDash([8, 7], 0)!,
    blades: (() => {
      const b = Skia.Path.Make();
      for (let i = 0; i < 5; i++) {
        const m = Skia.Matrix().rotate((i * 2 * Math.PI) / 5);
        const one = Skia.Path.MakeFromSVGString('M0 -3 Q18 -13 22 -2 Q12 6 0 3 Z')!;
        one.transform(m);
        b.addPath(one);
      }
      return b;
    })(),
  };
}
type Kit = ReturnType<typeof kit>;

const col = (p: SkPaint, c: string, a = 1) => {
  'worklet';
  p.setColor(cc(c));
  p.setAlphaf(a);
};
const rr = (x: number, y: number, w: number, h: number, r: number) => {
  'worklet';
  return rrxy(x, y, w, h, r, r);
};

/**
 * The theme under the gates you are flying through now: index, next, blend. The blend follows your distance, not the
 * gates you passed, so the sky and ground fade smoothly over the last 15 % of a theme (Yazan 2026-12-14: it used to
 * step once per gate). Gate k sits at x = 600 + (k - 1) * SPACING (course.ts).
 */
function themeNow(e: Engine) {
  'worklet';
  const kf = Math.max(0, (e.dist + HERO_X - 600 - GATE_W) / SPACING + 1);
  const g = e.course.start + kf + 1;
  const f = g / THEME_EVERY;
  const i = Math.floor(f);
  const fr = f - i;
  return { i: i % 5, j: (i + 1) % 5, k: fr > 0.85 ? ease((fr - 0.85) / 0.15) : 0 };
}

/**
 * The two hill layers behind the gates: parallax speed, base height, wave size, the theme colour they take and its
 * strength. Their outline does not depend on the theme, so (Dec 20 smoothness plan) each layer's outline is built once
 * for about three screens of travel and only moved each frame; it is rebuilt when you fly past its end. Each theme
 * fills it in its own colour, so the theme blend stays exactly as smooth as before.
 */
const HILLS: [number, number, number, 'wall' | 'wl', number][] = [[0.12, 690, 24, 'wall', 0.28], [0.3, 760, 16, 'wl', 0.4]];
function hillPath(K: Kit, v: JetView, layer: number, dist: number) {
  'worklet';
  const { W, H, sc, top } = v;
  const par = HILLS[layer][0], base = HILLS[layer][1], amp = HILLS[layer][2];
  const p0 = dist * par;
  const a0 = p0 - (OVER + 40) / sc, a1 = p0 + (W + OVER + 40) / sc;
  const st = K.hillAt;
  const o = layer * 4;
  const L = (3 * W) / sc;
  const path = K.hills[layer];
  if (!(st[o] <= a0 && st[o] + L >= a1) || st[o + 1] !== sc || st[o + 2] !== top || st[o + 3] !== H) {
    const u0 = a0 - W / sc / 2;
    path.reset();
    path.moveTo(u0 * sc, H + OVER);
    const du = 20 / sc;
    for (let u = u0; u <= u0 + L + du; u += du) path.lineTo(u * sc, top + (base - Math.sin(u / 70) * amp - Math.sin(u / 23) * amp * 0.3) * sc);
    path.lineTo((u0 + L + du) * sc, H + OVER);
    path.close();
    st[o] = u0; st[o + 1] = sc; st[o + 2] = top; st[o + 3] = H;
  }
  return path;
}

/** one theme's sky at strength a (the blend draws the next theme over the current one) */
function skyOf(c: SkCanvas, K: Kit, v: JetView, e: Engine, n: number, a: number) {
  'worklet';
  if (a <= 0.002) return;
  const { W, H, sc } = v;
  const p = K.fill;
  const th = THEMES[n];
  K.fill2.setShader(K.skies[n]);
  K.fill2.setAlphaf(a);
  c.drawRect(xywh(-OVER, -OVER, W + 2 * OVER, H + 2 * OVER), K.fill2);
  K.fill2.setShader(null);
  // sun or moon
  col(p, th.deco === 'cloud' ? '#FFE1A6' : '#FFF4D6', a * (th.deco === 'cloud' ? 0.95 : 0.85));
  c.drawCircle(W * 0.78, H * 0.22, 46 * sc + 6, p);
  if (th.deco === 'cloud') {
    const ca = cc(th.dc)[3] * a;
    col(p, th.dc, 1);
    p.setAlphaf(ca);
    const span = W + 300;
    for (let q = 0; q < 6; q++) {
      const xx = ((((q * 170 - e.dist * 0.22) * sc) % span) + span) % span - 150;
      const yy = v.top + (90 + ((q * 131) % 470)) * sc;
      const z = sc * (0.85 + (q % 3) * 0.2);
      c.drawOval(xywh(xx - 46 * z, yy - 15 * z, 92 * z, 30 * z), p);
      c.drawOval(xywh(xx - 4 * z, yy - 23 * z, 60 * z, 28 * z), p);
      c.drawOval(xywh(xx - 50 * z, yy - 15 * z, 52 * z, 22 * z), p);
    }
  } else {
    const soft = th.deco === 'glow';
    for (let s = 0; s < K.stars.length; s += 4) {
      const xx = (((K.stars[s] * W * 1.3 - e.dist * 0.08 * sc) % (W * 1.3)) + W * 1.3) % (W * 1.3);
      const yy = K.stars[s + 1] * H * 0.8;
      const r = soft ? 1.5 + K.stars[s + 2] * 1.6 : 1 + K.stars[s + 2] * 1.2;
      col(p, th.dc, a * (soft ? K.stars[s + 3] * 0.7 : K.stars[s + 3]) * (0.7 + 0.3 * Math.sin(e.t * 2 + s)));
      c.drawCircle(xx, yy, r, p);
    }
  }
  // two hill layers in the theme's wall colours (outlines built once, moved with the course)
  for (let l = 0; l < HILLS.length; l++) {
    const path = hillPath(K, v, l, e.dist);
    col(p, th[HILLS[l][3]], HILLS[l][4] * a);
    c.save();
    c.translate(-e.dist * HILLS[l][0] * sc, 0);
    c.drawPath(path, p);
    c.restore();
  }
}

function drawSky(c: SkCanvas, K: Kit, v: JetView, e: Engine) {
  'worklet';
  const tn = themeNow(e);
  skyOf(c, K, v, e, tn.i, 1);
  if (tn.k > 0) skyOf(c, K, v, e, tn.j, tn.k);
}

/** the ground under the band (touching it is a crash): the theme's wall colour, a lighter top edge with stripes that
 * scroll with the course, and the helper row sits on it */
function drawGround(c: SkCanvas, K: Kit, v: JetView, e: Engine) {
  'worklet';
  const { W, H, sc, top } = v;
  const gy = top + BAND_H * sc;
  if (gy >= H) return;
  const { i, j, k } = themeNow(e);
  const one = (n: number, a: number) => {
    if (a <= 0.002) return;
    const th = THEMES[n];
    col(K.fill, th.wall, a);
    c.drawRect(xywh(-OVER, gy, W + 2 * OVER, H - gy + OVER), K.fill);
    col(K.fill, th.wl, a);
    c.drawRect(xywh(-OVER, gy, W + 2 * OVER, 14 * sc), K.fill);
    col(K.fill, th.pl, 0.55 * a);
    const step = 34 * sc;
    const off = ((e.dist * sc) % step + step) % step;
    const path = K.path;
    path.reset();
    for (let x = -off - step * Math.ceil(OVER / step + 1); x < W + OVER + step; x += step) { path.moveTo(x, gy + 14 * sc); path.lineTo(x + 12 * sc, gy); path.lineTo(x + 24 * sc, gy); path.lineTo(x + 12 * sc, gy + 14 * sc); path.close(); }
    c.drawPath(path, K.fill);
  };
  if (k > 0) { one(i, 1); one(j, k); } else one(i, 1);
  col(K.line, BROWN);
  c.drawLine(-OVER, gy, W + OVER, gy, K.line);
}

/** one pipe from the gate picture of theme th: `edge` = the gap's edge (y px), up = the top pipe (flipped) */
function pipe(c: SkCanvas, K: Kit, v: JetView, img: SkImage, th: number, x: number, edge: number, up: boolean, a: number) {
  'worklet';
  const s = (GATE_W * v.sc) / G_BODY[th];
  const iw = img.width(), ih = img.height();
  const w = iw * s, h = ih * s;
  const cx = x + (GATE_W * v.sc) / 2;
  const need = up ? edge + 20 : v.H - edge + 20;
  K.img.setAlphaf(a);
  c.save();
  if (up) { c.translate(0, edge); c.scale(1, -1); } else c.translate(0, edge);
  c.drawImageRect(img, xywh(0, 0, iw, ih), xywh(cx - w / 2, 0, w, h), K.img);
  // a long pipe: repeat the body (under the cap) until it reaches the screen's edge
  let y = h - 2;
  const b0 = G_CAP[th] + 40;
  const bh = (ih - b0) * s;
  while (y < need) {
    c.drawImageRect(img, xywh(0, b0, iw, ih - b0), xywh(cx - w / 2, y, w, bh), K.img);
    y += bh - 2;
  }
  c.restore();
  K.img.setAlphaf(1);
}

function gateImg(imgs: JetImgs, th: number) {
  'worklet';
  return th === 0 ? imgs.g0 : th === 1 ? imgs.g1 : th === 2 ? imgs.g2 : th === 3 ? imgs.g3 : imgs.g4;
}
/**
 * Dec 20 (same cause as Sky Tower's 140 ms frame): a theme's gate picture goes to the graphics chip the first time it
 * is drawn, inside that frame. The first frames of a flight each draw one theme's gates, half see-through, into a
 * 2 px corner nobody sees (under the loading page), so later theme changes find them ready.
 */
function warmGates(c: SkCanvas, K: Kit, imgs: JetImgs, th: number) {
  'worklet';
  const img = gateImg(imgs, th);
  if (!img) return;
  K.img.setAlphaf(0.5);
  c.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(0, 0, 2, 2), K.img);
  K.img.setAlphaf(1);
}

/**
 * The boost pickup (Yazan 2026-12-14): a small gold fuel cell with a white bolt and a soft glow, bobbing; taken = it
 * pops bigger and fades. Drawn in a 40-unit box around (x, y).
 */
const CELL_LOOK: 'cell' | 'coin' = 'cell';
function fuelCell(c: SkCanvas, K: Kit, x: number, y: number, sc: number, t: number, a: number, burst: number) {
  'worklet';
  const s = sc * (1 + burst * 0.7);
  c.save();
  c.translate(x, y + Math.sin(t * 3.2 + x * 0.01) * 4 * sc);
  // soft glow
  K.fill2.setShader(K.glow);
  K.fill2.setAlphaf(a * 0.8);
  c.save();
  c.scale(30 * s, 30 * s);
  c.drawCircle(0, 0, 1, K.fill2);
  c.restore();
  K.fill2.setShader(null);
  K.fill2.setAlphaf(1);
  c.scale(s, s);
  if (CELL_LOOK === 'cell') {
    col(K.fill, '#969CAA', a);
    c.drawRRect(rr(-6, -17, 12, 6, 2), K.fill);
    K.line.setStrokeWidth(2.4);
    col(K.line, BROWN, a);
    c.drawRRect(rr(-6, -17, 12, 6, 2), K.line);
    col(K.fill, '#FFC42E', a);
    c.drawRRect(rr(-10, -12, 20, 30, 5), K.fill);
    col(K.fill, '#FFEA96', a);
    c.drawRRect(rr(-7, -9, 3.5, 22, 1.5), K.fill);
    K.line.setStrokeWidth(3);
    c.drawRRect(rr(-10, -12, 20, 30, 5), K.line);
    c.translate(1, 3);
  } else {
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
      const w = 8 - i * 1.6, yy = -5 + i * 3.2 + Math.sin(t * 14) * 0.8;
      col(K.fill, '#FFF9EB', a);
      c.drawOval(xywh(sd * (16 + w * 0.45) - w / 2, yy - 1.8, w, 3.6), K.fill);
      K.line.setStrokeWidth(1.2);
      col(K.line, BROWN, a);
      c.drawOval(xywh(sd * (16 + w * 0.45) - w / 2, yy - 1.8, w, 3.6), K.line);
    }
    col(K.fill, '#FFC42E', a);
    c.drawCircle(0, 0, 13, K.fill);
    K.line.setStrokeWidth(3);
    col(K.line, BROWN, a);
    c.drawCircle(0, 0, 13, K.line);
  }
  c.save();
  c.scale(9, 9);
  col(K.fill, '#FFFFFF', a);
  c.drawPath(K.bolt, K.fill);
  K.line.setStrokeWidth(1.6 / 9);
  col(K.line, BROWN, a);
  c.drawPath(K.bolt, K.line);
  c.restore();
  K.line.setStrokeWidth(3);
  c.restore();
}

function starAt(c: SkCanvas, K: Kit, x: number, y: number, r: number, color: string, a: number) {
  'worklet';
  col(K.fill2, color, a);
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.drawPath(K.star, K.fill2);
  c.restore();
}

/** a spinning bar (gate 40+): coral bar with cream ends round a pivot */
function bar(c: SkCanvas, K: Kit, x: number, y: number, ang: number, sc: number) {
  'worklet';
  c.save();
  c.translate(x, y);
  c.rotate((ang * 180) / Math.PI, 0, 0);
  const L = BAR_HALF * sc, T = (BAR_T + 9) * sc;
  col(K.fill, '#F0624D');
  c.drawRRect(rr(-L, -T / 2, L * 2, T, T / 2), K.fill);
  col(K.line, BROWN);
  K.line.setStrokeWidth(2.5 * sc);
  c.drawRRect(rr(-L, -T / 2, L * 2, T, T / 2), K.line);
  col(K.fill, '#FFFFFF', 0.35);
  c.drawRect(xywh(-L + 8 * sc, -T / 2 + 3 * sc, L * 2 - 16 * sc, 4 * sc), K.fill);
  for (const sx of [-L, L - 18 * sc]) {
    col(K.fill, CREAM);
    c.drawRRect(rr(sx, -T / 2 - 2 * sc, 18 * sc, T + 4 * sc, 6 * sc), K.fill);
    c.drawRRect(rr(sx, -T / 2 - 2 * sc, 18 * sc, T + 4 * sc, 6 * sc), K.line);
  }
  c.restore();
  col(K.fill, CREAM);
  c.drawCircle(x, y, 10 * sc, K.fill);
  c.drawCircle(x, y, 10 * sc, K.line);
  col(K.fill, BROWN);
  c.drawCircle(x, y, 3 * sc, K.fill);
  K.line.setStrokeWidth(3);
}

/** a wind fan (gate 100+, look v3): a steel unit at the edge it blows from, soft chevrons drifting its way */
function fan(c: SkCanvas, K: Kit, v: JetView, x: number, dir: number, t: number) {
  'worklet';
  const { sc, top } = v;
  const up = dir > 0;
  const d = up ? -1 : 1;
  const hh = 78 * sc;
  const y0 = up ? top + BAND_H * sc - hh + 6 * sc : top - 6 * sc;
  const mouth = up ? y0 : y0 + hh;
  // chevrons
  const span = BAND_H * sc - hh - 20 * sc;
  K.thin.setStrokeWidth(3.5 * sc);
  for (let c2 = 0; c2 < 3; c2++) {
    const cx = x - 20 * sc + c2 * 20 * sc;
    for (let kk = 0; kk < 5; kk++) {
      const u = (t * 170 * sc + (kk * span) / 5 + c2 * 45 * sc) % span;
      const yy = mouth + d * (14 * sc + u);
      col(K.thin, '#FFFFFF', 0.32 * Math.sin((u / span) * Math.PI));
      const path = poolPath(K.pool, 0);
      path.moveTo(cx - 8 * sc, yy - 7 * d * sc);
      path.lineTo(cx, yy + 2 * d * sc);
      path.lineTo(cx + 8 * sc, yy - 7 * d * sc);
      c.drawPath(path, K.thin);
    }
  }
  K.thin.setStrokeWidth(1.5);
  // housing, mouth lip, fan, rivets
  K.line.setStrokeWidth(3 * sc);
  col(K.line, BROWN);
  col(K.fill, '#A7AFBE');
  c.drawRRect(rr(x - 36 * sc, y0, 72 * sc, hh, 10 * sc), K.fill);
  c.drawRRect(rr(x - 36 * sc, y0, 72 * sc, hh, 10 * sc), K.line);
  col(K.fill, '#E7EBF1');
  c.drawRRect(rr(x - 40 * sc, mouth - 7 * sc, 80 * sc, 14 * sc, 6 * sc), K.fill);
  c.drawRRect(rr(x - 40 * sc, mouth - 7 * sc, 80 * sc, 14 * sc, 6 * sc), K.line);
  col(K.fill, '#2A2F3B');
  for (let q = 0; q < 4; q++) c.drawRRect(rr(x - 28 * sc + q * 15 * sc, mouth - 2.5 * sc, 10 * sc, 5 * sc, 2 * sc), K.fill);
  const fy = y0 + hh / 2 + (up ? 6 : -6) * sc;
  const R = 24 * sc;
  col(K.fill, '#4A5162');
  c.drawCircle(x, fy, R + 4 * sc, K.fill);
  c.drawCircle(x, fy, R + 4 * sc, K.line);
  col(K.fill, '#1B1F29');
  c.drawCircle(x, fy, R, K.fill);
  c.save();
  c.translate(x, fy);
  c.rotate(t * 18 * dir * 57.3, 0, 0);
  c.scale(R / 24, R / 24);
  col(K.fill, '#D6DCE6');
  c.drawPath(K.blades, K.fill);
  c.restore();
  col(K.fill, '#FFC83D');
  c.drawCircle(x, fy, 5 * sc, K.fill);
  K.line.setStrokeWidth(2 * sc);
  c.drawCircle(x, fy, 5 * sc, K.line);
  col(K.fill, '#3C4250');
  for (const [rx, ry] of [[-28, 8], [28, 8], [-28, 70], [28, 70]]) c.drawCircle(x + rx * sc, y0 + ry * sc, 2.6 * sc, K.fill);
  K.line.setStrokeWidth(3);
}

function hero(c: SkCanvas, K: Kit, v: JetView, e: Engine, img: SkImage, x: number, y: number, a: number) {
  'worklet';
  const { sc } = v;
  const h = HERO_H * sc;
  const w = (h * img.width()) / img.height();
  const flip = e.hexIs('starryNight') ? -1 : 1;
  const ang = Math.max(-0.4, Math.min(0.55, (e.vy * flip) / 1000));
  c.save();
  c.translate(x, y);
  c.rotate((ang * flip * 180) / Math.PI, 0, 0);
  // the jetpack's flame for a moment after each tap (longer with the boost)
  const boost = e.t < e.boostUntil;
  if (e.t - e.flameAt < 0.2 || boost) {
    const fl = (boost ? 30 : 18) * sc * (0.85 + 0.3 * Math.abs(Math.sin(e.t * 40)));
    const fx = -w * 0.3, fy = h * 0.28;
    const path = poolPath(K.pool, 1);
    path.moveTo(fx - 6 * sc, fy);
    path.quadTo(fx, fy + fl * 1.2, fx + 6 * sc, fy);
    path.close();
    col(K.fill, '#FF9F3A', a);
    c.drawPath(path, K.fill);
    const p2 = poolPath(K.pool, 2);
    p2.moveTo(fx - 3 * sc, fy);
    p2.quadTo(fx, fy + fl * 0.7, fx + 3 * sc, fy);
    p2.close();
    col(K.fill, '#FFF2A8', a);
    c.drawPath(p2, K.fill);
  }
  K.img.setAlphaf(a);
  c.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(-w / 2, -h / 2, w, h), K.img);
  K.img.setAlphaf(1);
  if (e.shield) {
    col(K.fill, '#BFE6FF', 0.25 * a);
    c.drawOval(xywh(-w * 0.72, -h * 0.66, w * 1.44, h * 1.32), K.fill);
    K.line.setStrokeWidth(3 * sc);
    col(K.line, '#7FC8F2', 0.9 * a);
    c.drawOval(xywh(-w * 0.72, -h * 0.66, w * 1.44, h * 1.32), K.line);
    K.line.setStrokeWidth(3);
  }
  // Argo's Heavy: a weight under you
  if (e.hexIs('freeze')) {
    col(K.fill, '#3B4250', a);
    c.drawRRect(rr(-14 * sc, h * 0.5, 28 * sc, 20 * sc, 4 * sc), K.fill);
    col(K.line, BROWN, a);
    K.line.setStrokeWidth(2 * sc);
    c.drawRRect(rr(-14 * sc, h * 0.5, 28 * sc, 20 * sc, 4 * sc), K.line);
    K.line.setStrokeWidth(3);
  }
  c.restore();
}

/**
 * The frame loop on the UI thread: moves the clock and steps the engine when running, draws the frame, and sends
 * events and the few numbers the screens read back to the app thread (with each batch, else about 15 times a second).
 */
/**
 * Dec 21 (first-game drop after the update): while the loading page still hides the flight (useCoverWarm), the first
 * frames also draw one of every thing a flight can show later (fuel cell whole and taken, spinning bar, both fans,
 * trail star), so the graphics chip prepares them under the page instead of the first time each comes along.
 */
function warmThings(c: SkCanvas, K: Kit, v: JetView, f: number) {
  'worklet';
  const { W, sc, top } = v;
  const y = top + 120 * sc;
  fuelCell(c, K, W * 0.3, y, sc, f * 0.1, 1, 0);
  fuelCell(c, K, W * 0.5, y, sc, f * 0.1, 0.5, 0.5);
  bar(c, K, W * 0.7, y, f * 0.3, sc);
  fan(c, K, v, W * 0.4, 1, f * 0.1);
  fan(c, K, v, W * 0.6, -1, f * 0.1);
  starAt(c, K, W * 0.2, y, 5 * sc, '#FFE27A', 0.8);
}

export function useJetFrames(o: {
  host: number; view: JetView; imgs: JetImgs | null; clock: SharedValue<number>; running: SharedValue<boolean>; font: SharedValue<SkFont | null>;
  onRN: (m: JetMirror, ev: JetEvent[]) => void;
  /** screenshot builds only: moves the engine by a script each frame */
  drive?: (e: Engine, t: number) => void;
}) {
  const empty = useMemo(() => { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); return r.finishRecordingAsPicture(); }, []);
  const pic = useSharedValue<SkPicture>(empty);
  const { W, H, sc, top, k } = o.view;
  const K = useMemo(() => kit(H), [H]);
  const { host, imgs, clock, running, font, onRN, drive } = o;
  const slot = useFrameSlot('jet');
  const warm = useSharedValue(0);
  const covered = useCoverWarm();
  const sample = useSharedValue(0);
  const onFrame = useCallback((fi: { timeSincePreviousFrame: number | null }) => {
    'worklet';
    const e = jetEngine(host);
    if (!imgs || !imgs.hero || !imgs.g0 || !e) return;
    if (drive) drive(e, clock.value);
    const t0 = now();
    if (running.value) {
      const dt = Math.min(0.05, (fi.timeSincePreviousFrame ?? 16) / 1000);
      clock.value += dt;
      e.step(dt, true);
    }
    const t1 = now();
    if (e.events.length || clock.value - e.mirAt > 0.066 || e.mirAt < 0) {
      e.mirAt = clock.value;
      scheduleOnRN(onRN, mirrorOf(e), e.drain());
    }
    if (drawOff()) { profAdd(t1 - t0, 0); return; }
    const v: JetView = { W, H, sc, top, k };
    profStart();
    const c = frameBegin(slot);
    e.drawBegin();
    profMark('begin');
    draw(c, K, v, e, imgs, font.value);
    if (warm.value < 5) { warmGates(c, K, imgs, warm.value); warm.value += 1; }
    if (covered.value === 1 && sample.value < 3) { warmThings(c, K, v, sample.value); sample.value += 1; }
    profMark('draw');
    e.drawEnd();
    pic.value = frameEnd(slot);
    profMark('picture handed over');
    const dr = now() - t1;
    profAdd(t1 - t0, dr);
    profSlow('jet', dr);
  }, [host, W, H, sc, top, k, imgs, K, drive, slot]); // eslint-disable-line react-hooks/exhaustive-deps
  useLiveFrames(onFrame);
  return pic;
}

/** one whole frame */
export function draw(c: SkCanvas, K: Kit, v: JetView, e: Engine, imgs: JetImgs, font: SkFont | null) {
  'worklet';
  const { W, H, sc, top } = v;
  const X = (cx: number) => (cx - e.dist) * sc;
  const Y = (y: number) => top + y * sc;
  const t = e.t;
  const fk = e.hexK();
  const hx = HERO_X * sc, hy = Y(e.y);
  const g3 = K.g3;
  c.save();
  // a hit or a rewind jolts the camera (the backdrop reaches OVER px past the edges, so nothing bare shows)
  const cam = cameraShake(t, e.shakeAt, sc);
  if (cam.x !== 0 || cam.y !== 0) c.translate(cam.x, cam.y);
  const dash = e.hexIs('mindBlur') && e.dashOn();
  if (dash) c.translate(-6 * sc, 0);
  drawSky(c, K, v, e);
  const course = e.course;
  const h = e.hex && !e.hex.ended ? e.hex : null;
  const id = h ? h.id : null;

  // Bloop's bubble vents (behind the gates)
  if (id === 'underwater') for (const vx of e.vents) {
    const x = X(vx);
    if (x < -60 || x > W + 60) continue;
    const ga = Skia.Shader.MakeLinearGradient({ x: x - 34 * sc, y: 0 }, { x: x + 34 * sc, y: 0 }, [cc('rgba(120,210,245,0)'), cc('rgba(120,210,245,0.28)'), cc('rgba(120,210,245,0)')], [0, 0.5, 1], 0);
    K.fill2.setShader(ga);
    K.fill2.setAlphaf(fk);
    c.drawRect(xywh(x - 34 * sc, top, 68 * sc, BAND_H * sc), K.fill2);
    K.fill2.setShader(null);
    for (let i = 0; i < 16; i++) {
      const sp = 170 + ((i * 37) % 90);
      const ph = (t * sp + i * 97) % BAND_H;
      const by = Y(BAND_H - 24 - ph);
      const bx = x + Math.sin(t * 3 + i * 1.7) * 16 * sc;
      const r = (5 + ((i * 13) % 9)) * sc;
      col(K.fill, '#BEECFF', 0.45 * fk);
      c.drawCircle(bx, by, r, K.fill);
      K.thin.setStrokeWidth(2 * sc);
      col(K.thin, '#3C96C8', 0.85 * fk);
      c.drawCircle(bx, by, r, K.thin);
      col(K.fill, '#FFFFFF', 0.9 * fk);
      c.drawCircle(bx - r * 0.35, by - r * 0.35, r * 0.28, K.fill);
    }
    K.thin.setStrokeWidth(1.5);
    col(K.fill, '#5BC2E7', fk);
    c.drawRRect(rr(x - 30 * sc, Y(BAND_H - 30), 60 * sc, 40 * sc, 8 * sc), K.fill);
    col(K.line, BROWN, fk);
    c.drawRRect(rr(x - 30 * sc, Y(BAND_H - 30), 60 * sc, 40 * sc, 8 * sc), K.line);
    col(K.fill, '#BFEFFF', fk);
    c.drawRRect(rr(x - 36 * sc, Y(BAND_H - 36), 72 * sc, 14 * sc, 6 * sc), K.fill);
    c.drawRRect(rr(x - 36 * sc, Y(BAND_H - 36), 72 * sc, 14 * sc, 6 * sc), K.line);
  }

  // ---------- gates ----------
  const firstK = Math.max(1, Math.floor((e.dist - 200) / SPACING) - 2);
  for (let gk = firstK; gk < firstK + 8; gk++) {
    const q = course.gate(gk);
    const x = X(q.x);
    if (x < -140 * sc || x > W + 40) continue;
    e.geo(q, g3);
    let topE = Y(g3[1]), botE = Y(g3[2]);
    const img = gateImg(imgs, q.theme);
    const slot = e.slot(q);
    let a = 1;
    // Bibo's Radar Jam: gates far ahead are only dashed outlines with a "?"
    if (id === 'visorFog') {
      const d = x - hx;
      a = d > 200 * sc ? 0 : d > 110 * sc ? 1 - (d - 110 * sc) / (90 * sc) : 1;
      a = 1 - (1 - a) * fk;
      if (a < 1) {
        K.thin.setStrokeWidth(2.5 * sc);
        K.thin.setPathEffect(K.dash);
        col(K.thin, BROWN, 0.55 * (1 - a));
        c.drawRRect(rr(x, -20, GATE_W * sc, topE + 20, 8 * sc), K.thin);
        c.drawRRect(rr(x, botE, GATE_W * sc, H - botE + 20, 8 * sc), K.thin);
        K.thin.setPathEffect(null);
        K.thin.setStrokeWidth(1.5);
        if (font) { col(K.fill, BROWN, 0.5 * (1 - a)); c.drawText('?', x + GATE_W * sc / 2 - 8 * sc, (topE + botE) / 2 + 10 * sc, K.fill, font); }
      }
    }
    // Pixel's Glitch: until it is close, the gate shows a fake gap 150 away
    if (id === 'pixelate' && slot >= 0 && x > hx + 110 * sc) {
      const off = (q.k % 2 ? -1 : 1) * 150 * sc;
      topE += off; botE += off;
      a = 0.85 + 0.15 * Math.sin(t * 40);
    }
    // Cortex's Dash Pulse: the pipes blur while you dash
    if (dash) for (const [dx, al] of [[30, 0.14], [16, 0.26]]) { pipe(c, K, v, img, q.theme, x + dx * sc, topE, true, al); pipe(c, K, v, img, q.theme, x + dx * sc, botE, false, al); }
    if (a > 0.01) { pipe(c, K, v, img, q.theme, x, topE, true, a); pipe(c, K, v, img, q.theme, x, botE, false, a); }
    const cx = x + (GATE_W * sc) / 2;
    // Bulwark's Wall Slide: steel slabs close the gap
    if (id === 'groundPound' && slot >= 0) {
      const hh = q.gap * 0.14 * ease((t - (h ? h.start : 0)) / 0.5) * sc;
      col(K.fill, '#8C96A8');
      col(K.line, BROWN);
      c.drawRRect(rr(x - 6 * sc, topE - hh, (GATE_W + 12) * sc, hh, 4 * sc), K.fill);
      c.drawRRect(rr(x - 6 * sc, topE - hh, (GATE_W + 12) * sc, hh, 4 * sc), K.line);
      c.drawRRect(rr(x - 6 * sc, botE, (GATE_W + 12) * sc, hh, 4 * sc), K.fill);
      c.drawRRect(rr(x - 6 * sc, botE, (GATE_W + 12) * sc, hh, 4 * sc), K.line);
    }
    // Kit's Spring Traps: a coil spring pops out of a cap into the gap
    if (id === 'cautionTape' && slot >= 0 && e.springAt[slot] >= 0) {
      const dn = e.spring[slot] < 0;
      // the spring's length = how far it pushed the gap's edge (engine.geo)
      const len = (dn ? g3[1] - (g3[0] - q.gap / 2) : g3[0] + q.gap / 2 - g3[2]) * sc;
      const y0 = dn ? topE - len : botE + len;
      const dir = dn ? 1 : -1;
      const path = poolPath(K.pool, 3);
      const n = 5;
      for (let i = 0; i <= n * 8; i++) {
        const u = i / (n * 8);
        const px = cx + Math.sin(u * n * Math.PI * 2) * 13 * sc, py = y0 + u * (len - 10 * sc) * dir;
        if (i === 0) path.moveTo(px, py); else path.lineTo(px, py);
      }
      K.line.setStrokeWidth(6 * sc);
      col(K.line, BROWN);
      c.drawPath(path, K.line);
      K.line.setStrokeWidth(3 * sc);
      col(K.line, '#C9D1DE');
      c.drawPath(path, K.line);
      const py = dn ? y0 + len - 12 * sc : y0 - len;
      col(K.fill, '#F28C38');
      c.drawRRect(rr(cx - 24 * sc, py, 48 * sc, 12 * sc, 6 * sc), K.fill);
      col(K.line, BROWN);
      c.drawRRect(rr(cx - 24 * sc, py, 48 * sc, 12 * sc, 6 * sc), K.line);
      K.line.setStrokeWidth(3);
    }
    // Nimbus's Late Lift: an arrow shows which way it will jump, then white lines when it does
    if (id === 'snowDrift' && slot >= 0) {
      const lt = e.liftAt[slot];
      const upw = e.lift[slot] < 0;
      if (lt < 0 && x < W) {
        const ay = upw ? topE - 16 * sc : botE + 16 * sc;
        const path = poolPath(K.pool, 4);
        path.moveTo(cx - 12 * sc, ay); path.lineTo(cx + 12 * sc, ay); path.lineTo(cx, ay + (upw ? -16 : 16) * sc); path.close();
        col(K.fill, '#FFFFFF', 0.5 + 0.5 * Math.sin(t * 14));
        c.drawPath(path, K.fill);
        K.line.setStrokeWidth(2.5 * sc);
        col(K.line, BROWN, 0.5 + 0.5 * Math.sin(t * 14));
        c.drawPath(path, K.line);
        K.line.setStrokeWidth(3);
      } else if (lt >= 0 && t - lt < 0.4) {
        K.line.setStrokeWidth(4 * sc);
        col(K.line, '#FFFFFF', 1 - (t - lt) / 0.4);
        for (const edge of [topE, botE]) for (let j = 0; j < 3; j++) { const yy = edge + (upw ? 1 : -1) * (12 + j * 14) * sc; c.drawLine(x - 8 * sc + j * 4 * sc, yy, x + (GATE_W + 8) * sc - j * 4 * sc, yy, K.line); }
        K.line.setStrokeWidth(3);
      }
    }
    // Halo's orbs
    if (id === 'featherStorm' && slot >= 0) {
      const oy = Y(e.orbY(slot));
      const R = 12 * sc * Math.min(1, fk * 1.5);
      const og = Skia.Shader.MakeRadialGradient({ x: cx, y: oy }, R * 2.2, [cc('rgba(255,190,200,0.55)'), cc('rgba(255,190,200,0)')], null, 0);
      K.fill2.setShader(og);
      c.drawCircle(cx, oy, R * 2.2, K.fill2);
      K.fill2.setShader(null);
      K.line.setStrokeWidth(3 * sc);
      col(K.line, '#C9962E');
      c.save();
      c.rotate(-20, cx, oy);
      c.drawArc(xywh(cx - R * 1.55, oy - R * 0.42, R * 3.1, R * 0.84), 180, 180, false, K.line);
      c.restore();
      col(K.fill, '#D63A52');
      c.drawCircle(cx, oy, R, K.fill);
      col(K.line, BROWN);
      c.drawCircle(cx, oy, R, K.line);
      col(K.fill, '#B32C42');
      c.drawCircle(cx + R * 0.25, oy + R * 0.25, R * 0.62, K.fill);
      col(K.fill, '#D63A52');
      c.drawCircle(cx - R * 0.08, oy - R * 0.08, R * 0.62, K.fill);
      col(K.fill, '#FFFFFF', 0.9);
      c.drawOval(xywh(cx - R * 0.66, oy - R * 0.56, R * 0.56, R * 0.32), K.fill);
      c.save();
      c.rotate(-20, cx, oy);
      K.line.setStrokeWidth(5.5 * sc);
      col(K.line, BROWN);
      c.drawArc(xywh(cx - R * 1.55, oy - R * 0.42, R * 3.1, R * 0.84), 0, 180, false, K.line);
      K.line.setStrokeWidth(3 * sc);
      col(K.line, '#F5C542');
      c.drawArc(xywh(cx - R * 1.55, oy - R * 0.42, R * 3.1, R * 0.84), 0, 180, false, K.line);
      c.restore();
      K.line.setStrokeWidth(3);
    }
    // the boost fuel cell: high or low in the gap, or out between this gate and the next
    if (q.ring) {
      const at = e.ringAt(q.k);
      if (at < 0 || t - at < 0.35) {
        e.cellPos(q, K.cp);
        fuelCell(c, K, X(K.cp[0]), Y(K.cp[1]), sc, t, at < 0 ? a : 1 - (t - at) / 0.35, at < 0 ? 0 : (t - at) / 0.35);
      }
    }
    // the obstacle after this gate
    if (q.bar || q.drone || q.wind) {
      const ox = X(course.midX(q));
      if (ox > -120 && ox < W + 120) {
        if (q.wind) fan(c, K, v, ox, q.wind, t);
        else {
          e.obstacleAt(q, g3);
          const oy = Y(g3[1]);
          if (q.bar) bar(c, K, ox, oy, e.barAngle(q), sc);
          else {
            const dw = DRONE_R * 2.85 * sc, dh = dw * (144 / 200);
            c.drawImageRect(imgs.drone, xywh(0, 0, imgs.drone.width(), imgs.drone.height()), xywh(ox - dw / 2, oy - dh / 2, dw, dh), K.img);
          }
        }
      }
    }
  }
  // Linky's twin gates pop in behind three gates
  if (id === 'static') for (const tw of e.twins) {
    const x = X(tw.x);
    if (x < -140 * sc || x > W + 40) continue;
    e.geo(tw, g3);
    const kk = ease((t - (h ? h.start : 0)) / 0.35);
    const topE = Y(-20 + (g3[1] + 20) * kk), botE = Y(BAND_H + 20 - (BAND_H + 20 - g3[2]) * kk);
    const img = gateImg(imgs, tw.theme);
    pipe(c, K, v, img, tw.theme, x, topE, true, 1);
    pipe(c, K, v, img, tw.theme, x, botE, false, 1);
  }

  drawGround(c, K, v, e);

  // ---------- the hero, its trail ----------
  const img = imgs.hero;
  if (t < e.boostUntil) {
    const fade = Math.min(1, (t - e.boostAt) / 0.15) * Math.min(1, (e.boostUntil - t) / 0.35);
    for (const [w, cc, al] of [[22, '#F5B62E', 0.28], [12, '#FFD86B', 0.7], [4, '#FFF6D6', 0.95]] as [number, string, number][]) {
      const path = poolPath(K.pool, 5);
      for (let i = 0; i < TRAIL; i++) { const px = X(e.trailX[i]), py = Y(e.trailY[i]); if (i === 0) path.moveTo(px, py); else path.lineTo(px, py); }
      K.line.setStrokeWidth(w * sc);
      col(K.line, cc, al * fade);
      c.drawPath(path, K.line);
    }
    K.line.setStrokeWidth(3);
    for (let i = 0; i < 10; i++) {
      const j = (i * 5 + Math.floor(t * 30)) % TRAIL;
      const tw = (t * 7 + i) % 1;
      starAt(c, K, X(e.trailX[j]) - tw * 20 * sc, Y(e.trailY[j]) + (i % 2 ? 1 : -1) * tw * 18 * sc, 5 * sc * (1 - tw * 0.4), '#FFE27A', fade * (1 - tw));
    }
  }
  const blink = t < e.safeUntil && Math.floor(t * 12) % 2 ? 0.4 : 1;
  hero(c, K, v, e, img, hx, hy, blink);
  // Magnet: red arcs toward the gap it pulls you to
  if (e.magnet) {
    K.line.setStrokeWidth(3 * sc);
    for (let i = 0; i < 2; i++) { const ph = (t * 3 + i / 2) % 1; col(K.line, '#E23D3D', 0.8 * (1 - ph)); c.drawCircle(hx, hy, (30 + ph * 24) * sc, K.line); }
    K.line.setStrokeWidth(3);
  }
  // particles
  for (let i = 0; i < NPA; i++) {
    const p = e.parts[i];
    if (p.age >= p.life) continue;
    col(K.fill, PCOL[p.c] ?? '#FFFFFF', 1 - p.age / p.life);
    c.drawCircle(X(p.x), Y(p.y), p.r * sc * (1 - (p.age / p.life) * 0.6), K.fill);
  }
  // Sprocket's bolts: a "!" at the right edge first, then a spinning hex bolt
  for (const b of e.bolts) {
    if (t < b.t0 - 0.6 || b.x < -40) continue;
    const by = Y(b.y);
    if (t < b.t0) {
      const al = 0.6 + 0.4 * Math.sin(t * 30);
      col(K.fill, '#F0624D', al);
      c.drawCircle(W - 26 * sc, by, 15 * sc, K.fill);
      col(K.line, BROWN, al);
      c.drawCircle(W - 26 * sc, by, 15 * sc, K.line);
      if (font) { col(K.fill2, '#FFFFFF', al); c.drawText('!', W - 30 * sc, by + 8 * sc, K.fill2, font); }
      continue;
    }
    const bx = b.x * sc;
    c.save();
    c.translate(bx, by);
    c.rotate(-t * 9 * 57.3, 0, 0);
    c.scale(16 * sc, 16 * sc);
    col(K.fill, '#A7B0C0');
    c.drawPath(K.hex, K.fill);
    K.line.setStrokeWidth(2.5 / 16);
    col(K.line, BROWN);
    c.drawPath(K.hex, K.line);
    col(K.fill, '#6C7486');
    c.drawCircle(0, 0, 0.38, K.fill);
    c.restore();
    K.line.setStrokeWidth(3);
  }
  c.restore();

  // ---------- full-screen effect layers ----------
  if (id === 'starryNight') {
    // the purple layer covers the whole screen, not only the flying band (Yazan 2026-12-13)
    col(K.fill, '#9A6BFF', 0.12 * fk);
    c.drawRect(xywh(0, 0, W, H), K.fill);
    K.line.setStrokeWidth(4 * sc);
    col(K.line, '#9A6BFF', 0.75 * fk);
    for (let i = 0; i < 5; i++) {
      const x = (30 + i * 80) * sc * 1.3, y = Y(BAND_H - 40 - ((t * 160 + i * 90) % (BAND_H - 80)));
      c.drawLine(x, y + 30 * sc, x, y, K.line);
      c.drawLine(x - 10 * sc, y + 10 * sc, x, y, K.line);
      c.drawLine(x + 10 * sc, y + 10 * sc, x, y, K.line);
    }
    K.line.setStrokeWidth(3);
  }
  if (id === 'clawSlash') {
    col(K.fill, '#FF6E28', 0.13 * fk);
    c.drawRect(xywh(0, top, W, BAND_H * sc), K.fill);
    K.thin.setStrokeWidth(2);
    col(K.thin, '#F0624D', 0.45 * fk);
    for (let i = 0; i < 8; i++) { const yy = Y(30 + ((i * 79) % 560) * 1.3), xx = ((((i * 131 - t * 1100) * sc) % W) + W) % W; c.drawLine(xx, yy, xx + 60 * sc, yy, K.thin); }
    K.thin.setStrokeWidth(1.5);
  }
  if (id === 'visorFog') {
    K.thin.setStrokeWidth(2 * sc);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.8 + i / 3) % 1;
      col(K.thin, '#5FA8D3', (1 - ph) * 0.6 * fk);
      const r = (60 + ph * 260) * sc;
      c.drawArc(xywh(hx - r, hy - r, r * 2, r * 2), -29, 58, false, K.thin);
    }
    K.thin.setStrokeWidth(1.5);
  }
  if (id === 'blackout') {
    // darker than the first look, with a smaller light around the hero; midway after the darkest try (Yazan 2026-12-13)
    const rg = Skia.Shader.MakeRadialGradient({ x: hx, y: hy }, 131 * sc + 24, [cc('rgba(8,4,16,0)'), cc('rgba(8,4,16,0.978)')], [0.235, 1], 0);
    K.fill2.setShader(rg);
    K.fill2.setAlphaf(fk);
    c.drawRect(xywh(0, 0, W, H), K.fill2);
    K.fill2.setShader(null);
    K.fill2.setAlphaf(1);
  }
  if (id === 'mindBlur' && h) {
    // a ">>" badge fills by the hero before each dash; thin speed lines and pink edges while dashing
    const ph = (t - h.start) % 1.15;
    if (ph > 0.75) {
      const kk = (ph - 0.75) / 0.4;
      const al = 0.55 + 0.45 * Math.abs(Math.sin(kk * Math.PI * 2.5));
      const bx = hx + 52 * sc, by = hy - 44 * sc;
      col(K.fill, '#2B2140', al);
      c.drawRRect(rr(bx - 24 * sc, by - 14 * sc, 48 * sc, 28 * sc, 14 * sc), K.fill);
      K.line.setStrokeWidth(2.5 * sc);
      col(K.line, '#E04FB0', al);
      c.drawRRect(rr(bx - 24 * sc, by - 14 * sc, 48 * sc, 28 * sc, 14 * sc), K.line);
      K.line.setStrokeWidth(4 * sc);
      col(K.line, '#FF8FD1', al);
      for (const dx of [-7, 5]) { c.drawLine(bx + (dx - 4) * sc, by - 7 * sc, bx + (dx + 4) * sc, by, K.line); c.drawLine(bx + (dx + 4) * sc, by, bx + (dx - 4) * sc, by + 7 * sc, K.line); }
      col(K.fill, '#FF8FD1', al);
      c.drawRRect(rr(bx - 18 * sc, by + 9 * sc, 36 * sc * kk, 3 * sc, 1.5 * sc), K.fill);
      K.line.setStrokeWidth(3);
    }
    if (dash) {
      const kk = Math.sin((ph / 0.24) * Math.PI);
      const eg = Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: W, y: 0 }, [cc('rgba(224,79,176,0.28)'), cc('rgba(224,79,176,0)'), cc('rgba(224,79,176,0)'), cc('rgba(224,79,176,0.28)')], [0, 0.18, 0.82, 1], 0);
      K.fill2.setShader(eg);
      K.fill2.setAlphaf(kk);
      c.drawRect(xywh(0, top, W, BAND_H * sc), K.fill2);
      K.fill2.setShader(null);
      K.fill2.setAlphaf(1);
      K.thin.setStrokeWidth(2.5);
      col(K.thin, '#FFFFFF', 0.75 * kk);
      for (let i = 0; i < 7; i++) { const yy = Y(50 + i * 108 + (i % 2) * 30); const xx = W - ((t * 1400 + i * 170) % (W + 140)); c.drawLine(xx, yy, xx + 70, yy, K.thin); }
      col(K.thin, '#FF8FD1', 0.8 * kk);
      K.thin.setStrokeWidth(3);
      for (const dy of [-14, 0, 14]) c.drawLine(hx - 40 * sc, hy + dy * sc, hx - (40 + 60 * kk) * sc, hy + dy * sc, K.thin);
      K.thin.setStrokeWidth(1.5);
    }
  }
  if (id === 'disco') {
    // Zenith's Rewind: a clock warns, then the course runs back with purple stripes and a big rewind sign
    if (e.rewindAt >= 0 && t < e.rewindAt) {
      const kk = 1 - (e.rewindAt - t) / 0.7;
      const cx = W / 2, cy = top + 170 * sc, R = 34 * sc;
      col(K.fill, '#2A1B55', kk);
      c.drawCircle(cx, cy, R, K.fill);
      K.line.setStrokeWidth(5 * sc);
      col(K.line, '#F5B62E', kk);
      c.drawCircle(cx, cy, R, K.line);
      col(K.line, '#FFFFFF', kk);
      K.line.setStrokeWidth(4 * sc);
      const an = -t * 6;
      c.drawLine(cx, cy, cx + Math.cos(an) * (R - 12 * sc), cy + Math.sin(an) * (R - 12 * sc), K.line);
      c.drawLine(cx, cy, cx + Math.cos(an / 12) * (R - 18 * sc), cy + Math.sin(an / 12) * (R - 18 * sc), K.line);
      K.line.setStrokeWidth(3);
    } else if (e.rewindAt >= 0) {
      const a = (t - e.rewindAt) / 0.75;
      const kk = a < 1 ? 1 : 0;
      col(K.fill, '#7A55D8', 0.25 * kk);
      c.drawRect(xywh(0, top, W, BAND_H * sc), K.fill);
      col(K.fill, '#FFFFFF', 0.18 * kk);
      for (let y = top + ((t * 900) % 24); y < top + BAND_H * sc; y += 24) c.drawRect(xywh(0, y, W, 5), K.fill);
      for (const dx of [-26, 26]) {
        const path = poolPath(K.pool, 6);
        const bx = W / 2 + dx * sc;
        path.moveTo(bx + 20 * sc, top + 150 * sc); path.lineTo(bx - 24 * sc, top + 180 * sc); path.lineTo(bx + 20 * sc, top + 210 * sc); path.close();
        col(K.fill, '#FFFFFF', kk);
        c.drawPath(path, K.fill);
        K.line.setStrokeWidth(5 * sc);
        col(K.line, '#4B2E8F', kk);
        c.drawPath(path, K.line);
        K.line.setStrokeWidth(3);
      }
    }
  }
}

export type { Gate };
export { kit as jetKit };
