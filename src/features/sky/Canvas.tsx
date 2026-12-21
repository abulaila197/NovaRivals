import { useFrameSlot, useLiveFrames } from '@/features/engine/liveLoop';
import { cc, drawOff, saveLayerIn, frameBegin, frameEnd, now, profAdd, profMark, profSlow, profStart } from '@/features/engine/draw';
import { Skia, type SkCanvas, type SkFont, type SkImage, type SkPaint, type SkPicture, type SkShader } from '@shopify/react-native-skia';
import { useCallback, useMemo } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { POWER_IDS, type Engine, type EngineEvent } from './engine';
import { useCoverWarm } from '@/features/loading/coverWarm';
import { mirrorOf, skyEngine, type SkyMirror } from './host';
import type { CharId } from '@/features/characters/data';
import { gearPath, SPLAT } from '@/features/rivals/fxDraw';
import { GEAR, PAINT } from '@/features/rivals/stays';
import { LA, LA0, ME, ME0, NLA, NME, NRI, RI, RI0, WI0, BO, BO0, DR, DR0, F_LAND, F_SPRING, F_TAPE, F_VISOR, NBO, ND, NPA, NPL, PA, PA0, PCOL, PL, PL0, SK, STAR } from './pack';
import { drawPower, powerShapes, type PowerShapes } from './powerFx';
import { THEMES, themeAt, themeColor } from './themes';
import { DRONE_R, FOLLOW, HALF, HERO_H, INNER_L, INNER_R, RING_R, WALL, WORLD_W } from './tune';

/**
 * Sky Tower drawn by the Skia game engine (Yazan 2026-12-07: smooth games). Two pictures a frame, made on the UI
 * thread on its own clock: the world (sky, planks, drones, walls, trail, character) under a rival effect, and what
 * stays over it (your power, bolts, sparks, the rising edge). The rules hand over one list of numbers with speeds
 * (pack.ts); between their frames this moves everything on by itself, and a falling character stops on the plank it
 * reaches, so it never sinks into the wood while the rules catch up. Look v2 (Yazan 2026-12-06): flat colours, no
 * shine, a theme every 50 floors.
 */
const BROWN = '#4A2A18';

export const HERO: Record<CharId, number> = {
  argo: require('../../../assets/characters/jump/argo.webp'),
  bibo: require('../../../assets/characters/jump/bibo.webp'),
  bloop: require('../../../assets/characters/jump/bloop.webp'),
  bulwark: require('../../../assets/characters/jump/bulwark.webp'),
  cortex: require('../../../assets/characters/jump/cortex.webp'),
  ember: require('../../../assets/characters/jump/ember.webp'),
  halo: require('../../../assets/characters/jump/halo.webp'),
  kit: require('../../../assets/characters/jump/kit.webp'),
  linky: require('../../../assets/characters/jump/linky.webp'),
  nimbus: require('../../../assets/characters/jump/nimbus.webp'),
  pixel: require('../../../assets/characters/jump/pixel.webp'),
  sovereign: require('../../../assets/characters/jump/sovereign.webp'),
  sprocket: require('../../../assets/characters/jump/sprocket.webp'),
  vex: require('../../../assets/characters/jump/vex.webp'),
  zenith: require('../../../assets/characters/jump/zenith.webp'),
};
/** width / height of each jump pose (tools/sky-tower/cut_jump.py, Flow pictures by Yazan 2026-12-02) */
export const HERO_AR: Record<CharId, number> = {
  argo: 328 / 420, bibo: 326 / 420, bloop: 413 / 420, bulwark: 395 / 420, cortex: 339 / 420, ember: 331 / 420, halo: 468 / 420, kit: 413 / 420,
  linky: 354 / 420, nimbus: 355 / 420, pixel: 424 / 420, sovereign: 319 / 420, sprocket: 358 / 420, vex: 276 / 420, zenith: 340 / 420,
};
const DRONE = require('../../../assets/images/sky/drone.webp');
export const skyPictures = (char: CharId) => ({ hero: HERO[char], drone: DRONE });

/** plank looks: plain, number and ground planks take the theme's colours; the special kinds keep their own */
export const PLANK: Record<string, { body: string; top: string; h: number; dash?: boolean; alpha?: number; theme?: boolean }> = {
  plain: { body: '#D7A26C', top: '#FFF3DE', h: 14, theme: true },
  number: { body: '#E9A45B', top: '#FFF3DE', h: 16, theme: true },
  ground: { body: '#C98E57', top: '#FFF3DE', h: 30, theme: true },
  break: { body: '#A9784A', top: '#D8B48A', h: 16 },
  once: { body: '#FFF8EC', top: '#FFFFFF', h: 15, dash: true, alpha: 0.92 },
  move: { body: '#7FC7E8', top: '#D9F2FF', h: 16 },
  spring: { body: '#D7A26C', top: '#FFF3DE', h: 16 },
  pad: { body: '#8CD07A', top: '#E4FFD9', h: 18 },
  stair: { body: '#F2B632', top: '#FFF2B8', h: 18 },
  bridge: { body: '#8E5BD6', top: '#C9F27F', h: 16 },
  mate: { body: '#A98BF0', top: '#EEE6FF', h: 16 },
};

/** a slot's look, read once when a new platform takes the slot */
export type SkyLook = { kind: string; num: string; bw: number; seed: number } | null;
export function parseLook(l: string | null): SkyLook {
  'worklet';
  if (!l) return null;
  const [kind, a, b] = l.split(':');
  return { kind, num: kind === 'number' ? a : '', bw: kind === 'break' ? Number(a) : 0, seed: kind === 'break' ? Number(b) : 0 };
}

/** how many paints and paths a frame uses at most (one per drawing spot in this file) */
const PAINTS = 27;
const PATHS = 8;

/** everything drawn from shapes, made once per screen size (JS) */
function shapes(W: number, H: number, sc: number) {
  const svg = (d: string) => Skia.Path.MakeFromSVGString(d)!;
  const gear = svg(gearPath(8));
  gear.setFillType(1);
  const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const span = H * 1.2;
  const stars: number[] = [];
  for (let i = 0; i < 34; i++) stars.push(rnd(i * 9) * W, rnd(i * 5) * span, rnd(i), 0.4 + 0.6 * rnd(i * 3));
  const skies: SkShader[] = THEMES.map((th) => Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: H }, [cc(th.b1), cc(th.b2)], null, 0));
  const dizzy = Skia.Path.Make();
  for (let n = 0; n < 3; n++) {
    const s = svg('M20 2 l2 4 4 .6 -3 3 .7 4 -3.7 -2 -3.7 2 .7 -4 -3 -3 4 -.6z');
    s.transform(Skia.Matrix().translate(20, 20).rotate((n * 2 * Math.PI) / 3).translate(-20, -20));
    dizzy.addPath(s);
  }
  const star = Skia.Path.Make();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.48 : 1;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.close();
  return {
    gear, stars, skies, dizzy, star,
    // made once per screen and reused every frame (2026-12-14, Yazan: worst frames 33-50 ms): a frame used to make a
    // few hundred Skia objects (paints, paths, rectangles) that the phone then had to clean up in pauses
    paints: Array.from({ length: PAINTS }, () => Skia.Paint()),
    paths: Array.from({ length: PATHS }, () => Skia.Path.Make()),
    plankDash: Skia.PathEffect.MakeDash([6 * sc, 4 * sc], 0)!,
    visorBlur: Skia.MaskFilter.MakeBlur(0, 5 * sc, true),
    splat: svg(SPLAT),
    spring: svg('M6 20 L20 16 L6 12 L20 8 L6 4'),
    jetA: svg('M8 0 Q20 60 32 0 Z'), jetB: svg('M14 0 Q20 34 26 0 Z'),
    dash: Skia.PathEffect.MakeDash([6, 4], 0)!,
    power: powerShapes() as PowerShapes,
  };
}
type Shapes = ReturnType<typeof shapes>;

export type SkyView = { W: number; H: number; sc: number; offX: number; k: number; ar: number };

const col = (p: SkPaint, c: string, a = 1) => {
  'worklet';
  p.setColor(cc(c));
  p.setAlphaf(a);
};
/** rectangles as plain values (Skia reads them as they are drawn): no Skia object is made for each one */
const xywh = (x: number, y: number, width: number, height: number) => {
  'worklet';
  return { x, y, width, height };
};
const rr = (x: number, y: number, w: number, h: number, r: number) => {
  'worklet';
  return { rect: { x, y, width: w, height: h }, rx: r, ry: r };
};
/** this frame's paint number i, back to a fresh paint (each drawing spot has its own number, so none is shared) */
const pt = (sh: Shapes, i: number) => {
  'worklet';
  const q = sh.paints[i];
  q.reset();
  return q;
};
/** this frame's path number i, emptied (a drawn path is copied into the picture, so it can be reused at once) */
const ph = (sh: Shapes, i: number) => {
  'worklet';
  const q = sh.paths[i];
  q.reset();
  return q;
};

/** where things are this frame: the rules' numbers moved on by `d` seconds */
type Now = { d: number; t: number; cam: number; x: number; y: number };
function moveOn(o: number[], now: number): Now {
  'worklet';
  const d = Math.min(0.12, Math.max(0, now - o[SK.T0]));
  let x = o[SK.X] + o[SK.VX] * d;
  x = Math.min(INNER_R - HALF, Math.max(INNER_L + HALF, x));
  const vy = o[SK.VY];
  let y = o[SK.Y] + vy * d - 0.5 * o[SK.G] * d * d;
  // coming down: stop on the plank under the feet (the rules land there on their next frame)
  if (d > 0 && o[SK.G] > 0 && vy - o[SK.G] * d < 0 && y < o[SK.Y]) {
    const fl = x - HALF + 4, fr = x + HALF - 4;
    let top = -1e9;
    for (let s = 0; s < NPL; s++) {
      const j = PL0 + s * PL;
      if (!(o[j + 6] & F_LAND) || o[j + 4] <= 0) continue;
      const py = o[j + 2];
      if (py > o[SK.Y] + 0.01 || py < y) continue;
      const px = o[j] + o[j + 1] * d;
      if (Math.min(fr, px + o[j + 3]) - Math.max(fl, px) < 2) continue;
      if (py > top) top = py;
    }
    if (top > -1e9) y = top;
  }
  const cam = Math.max(o[SK.CAM] + o[SK.CAMV] * d, y - o[SK.VH] * FOLLOW, o[SK.CAM]);
  return { d, t: o[SK.T] + d, cam, x, y };
}

/** clouds of the cloudy themes: x, y (share of the screen) and size */
const CL = [0.12, 0.1, 1, 0.72, 0.28, 0.8, 0.3, 0.52, 1.15, 0.85, 0.7, 0.9, 0.18, 0.86, 0.75];
/** one theme's sky at strength a (the blend fades the current theme out over the next one) */
function skyOf(c: SkCanvas, sh: Shapes, v: SkyView, cam: number, n: number, a: number) {
  'worklet';
  if (a <= 0.002) return;
  const { W, H, sc } = v;
  const p = pt(sh, 0);
  p.setAntiAlias(true);
  const th = THEMES[n];
  const g = pt(sh, 1);
  g.setShader(sh.skies[n]);
  g.setAlphaf(a);
  c.drawRect(xywh(0, 0, W, H), g);
  if (th.deco === 'cloud') {
    const span = H * 1.4;
    const base = -span + (((cam * sc * 0.25) % span) - span * 0.2);
    col(p, th.dc, a);
    // the theme's colour has its own alpha (rgba): Skia.Color keeps it, setAlphaf would replace it
    const ca = cc(th.dc)[3] * a;
    p.setAlphaf(ca);
    for (let rep = 0; rep < 2; rep++) for (let q = 0; q < CL.length; q += 3) {
      const x = CL[q], y = CL[q + 1], z = sc * CL[q + 2];
      const ox = x * W - 75 * z, oy = base + rep * span + y * span;
      if (oy > H || oy + 56 * z < 0) continue;
      c.drawOval(xywh(ox + (75 - 62) * z, oy + (36 - 18) * z, 124 * z, 36 * z), p);
      c.drawOval(xywh(ox + (98 - 36) * z, oy + (24 - 18) * z, 72 * z, 36 * z), p);
      c.drawOval(xywh(ox + (50 - 30) * z, oy + (28 - 15) * z, 60 * z, 30 * z), p);
    }
  } else {
    const span = H * 1.2;
    const base = -span + (((cam * 0.2) % span) - span * 0.1);
    const soft = th.deco === 'glow';
    for (let rep = 0; rep < 2; rep++) {
      const oy = base + rep * span;
      for (let s = 0; s < sh.stars.length; s += 4) {
        const yy = oy + sh.stars[s + 1];
        if (yy < -4 || yy > H + 4) continue;
        const r = soft ? 1.5 + sh.stars[s + 2] * 1.6 : 1 + sh.stars[s + 2] * 1.2;
        col(p, th.dc, a * (soft ? sh.stars[s + 3] * 0.7 : sh.stars[s + 3]));
        c.drawCircle(sh.stars[s], yy, r, p);
      }
    }
  }
}
function drawSky(c: SkCanvas, sh: Shapes, v: SkyView, cam: number) {
  'worklet';
  const t = themeAt(cam);
  if (t.k > 0) { skyOf(c, sh, v, cam, t.j, 1); skyOf(c, sh, v, cam, t.i, 1 - t.k); } else skyOf(c, sh, v, cam, t.i, 1);
}

/**
 * The brick walls (Dec 20 smoothness plan, step 3). They were about 200 small rectangles every frame. Now each theme's
 * brick pattern for a wall's width is drawn ONCE into a repeating Skia pattern (two brick rows tall) and each wall is a
 * single fill that scrolls with the camera. During a theme change the next theme's walls fade in over the current
 * ones, the same smooth blend as before (it used to mix the two colours; fading one pattern over the other gives the
 * same colours).
 */
function wallPattern(th: number, width: number, sc: number) {
  'worklet';
  const g = globalThis as unknown as { __nrWalls?: Map<string, SkShader> };
  if (!g.__nrWalls) g.__nrWalls = new Map();
  const key = `${th}:${Math.round(width * 100)}:${Math.round(sc * 1000)}`;
  let sh = g.__nrWalls.get(key);
  if (sh) return sh;
  if (g.__nrWalls.size > 40) g.__nrWalls.clear();
  const bh = 30 * sc;
  const rec = Skia.PictureRecorder();
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, width, 2 * bh));
  const body = Skia.Paint();
  body.setColor(cc(THEMES[th].wall));
  const ln = Skia.Paint();
  ln.setColor(cc(THEMES[th].wl));
  c.drawRect(Skia.XYWHRect(0, 0, width, 2 * bh), body);
  const cols = Math.max(1, Math.ceil(width / (22 * sc)));
  const bw = width / cols;
  for (let r = 0; r < 2; r++) {
    const top = r * bh;
    c.drawRect(Skia.XYWHRect(0, top, width, 2 * sc), ln);
    for (let q = 0; q <= cols; q++) c.drawRect(Skia.XYWHRect(q * bw - (r % 2 ? bw / 2 : 0), top, 2 * sc, bh), ln);
  }
  const pic = rec.finishRecordingAsPicture();
  // repeat down the wall (y); across, the pattern is exactly the wall's width
  sh = pic.makeShader(1, 1, 1, undefined, Skia.XYWHRect(0, 0, width, 2 * bh));
  g.__nrWalls.set(key, sh);
  return sh;
}
function wallOf(c: SkCanvas, sh: Shapes, v: SkyView, ty: number, left: number, width: number, th: number, a: number) {
  'worklet';
  if (width <= 0 || a <= 0.002) return;
  const p = pt(sh, 3);
  p.setShader(wallPattern(th, width, v.sc));
  p.setAlphaf(a);
  c.save();
  c.clipRect(xywh(left, 0, width, v.H), 1, true);
  c.translate(left, ty);
  c.drawRect(xywh(0, 0, width, v.H - ty + 60 * v.sc), p);
  c.restore();
  p.setShader(null);
}
/**
 * Dec 20 (Yazan's REC: one 152 ms frame a few seconds before floor 200, longest part "world picture handed over" 140 ms):
 * the first time a theme's brick pattern is drawn, the phone turns it into a texture and prepares the blend for the
 * graphics chip, all inside that one frame. Big games warm such things while the loading page is up. So the first
 * frames of a run each draw one theme's walls (both widths, half see-through, like the blend) into a 2 px corner
 * nobody sees; by the time the page leaves, every theme change is ready.
 */
function warmWalls(c: SkCanvas, sh: Shapes, v: SkyView, th: number) {
  'worklet';
  const lw = v.offX + WALL * v.sc;
  const rw = v.W - (v.offX + (WORLD_W - WALL) * v.sc);
  c.save();
  c.clipRect(xywh(0, 0, 2, 2), 1, true);
  wallOf(c, sh, v, 0, 0, lw, th, 0.5);
  if (Math.abs(rw - lw) > 0.01) wallOf(c, sh, v, 0, 0, rw, th, 0.5);
  c.restore();
}
/**
 * Dec 21 (Yazan: a drop at the start of the first game after the update): the first time a kind of thing is drawn
 * (a one-use bar, a laser, a meteor, a ring, wind, a jetpack...), the graphics chip prepares it inside that frame. While
 * the loading page still hides the game (useCoverWarm), the first frames draw a copy of the state with one of every
 * kind placed in view, and one power look per frame, so all of it is ready before you see the tower.
 */
const WARM_LOOKS = ['plain', 'number:12', 'ground', 'break:110:7', 'break:110:3', 'once', 'move', 'spring', 'pad', 'stair', 'bridge', 'mate'];
const WARM_FRAMES = POWER_IDS.length;
function warmSky(P: number[], L: SkyLook[], f: number) {
  'worklet';
  const Q = P.slice();
  const LK = L.slice();
  const cam = Q[SK.CAM], vh = Q[SK.VH];
  for (let i = 0; i < WARM_LOOKS.length && i < NPL; i++) {
    const s = NPL - 1 - i, j = PL0 + s * PL;
    LK[s] = parseLook(WARM_LOOKS[i]);
    Q[j] = INNER_L + 10 + (i % 3) * 110;
    Q[j + 1] = 0;
    Q[j + 2] = cam + vh * (0.12 + 0.065 * i);
    Q[j + 3] = 90;
    Q[j + 4] = 1;
    Q[j + 5] = i === 4 ? 12 : 0;
    Q[j + 6] = i === 0 ? F_TAPE | F_VISOR | F_LAND : i === 7 ? F_SPRING : 0;
  }
  const mid = cam + vh * 0.5;
  Q[DR0] = 120; Q[DR0 + 1] = mid; Q[DR0 + 2] = 1; Q[DR0 + 3] = 0;
  Q[BO0] = 200; Q[BO0 + 1] = mid; Q[BO0 + 2] = 1;
  for (let q = 0; q < 2; q++) {
    const j = PA0 + q * PA;
    Q[j] = 150 + q * 40; Q[j + 1] = mid; Q[j + 2] = 0; Q[j + 3] = 0; Q[j + 4] = 4; Q[j + 5] = 0; Q[j + 6] = 1; Q[j + 7] = q ? STAR : 1;
  }
  for (let r = 0; r < 2 && r < NRI; r++) { const j = RI0 + r * RI; Q[j] = 120 + r * 120; Q[j + 1] = mid + 60; Q[j + 2] = 1; Q[j + 3] = r * 0.5; }
  for (let l = 0; l < 2 && l < NLA; l++) { const j = LA0 + l * LA; Q[j] = INNER_L; Q[j + 1] = INNER_R; Q[j + 2] = mid - 80 - l * 60; Q[j + 3] = 1 - l; Q[j + 4] = l * 0.5; }
  Q[WI0] = cam + vh * 0.2; Q[WI0 + 1] = cam + vh * 0.8; Q[WI0 + 2] = f % 2 ? -1 : 1;
  for (let m = 0; m < 2 && m < NME; m++) { const j = ME0 + m * ME; Q[j] = 100 + m * 150; Q[j + 1] = mid + 120; Q[j + 2] = -200; Q[j + 3] = m ? 0 : 0.5; Q[j + 4] = 1; }
  Q[SK.JET] = 0.5; Q[SK.BOOTS] = 0.5; Q[SK.SHIELD] = 1; Q[SK.DANGER] = 1;
  Q[SK.PW] = (f % POWER_IDS.length) + 1; Q[SK.PWQ] = 0.5;
  return { P: Q, L: LK };
}
function drawWalls(c: SkCanvas, sh: Shapes, v: SkyView, cam: number) {
  'worklet';
  const { W, sc, offX } = v;
  const bh = 30 * sc;
  const ty = ((cam * sc) % (bh * 2)) - bh * 2;
  const t = themeAt(cam);
  const lw = offX + WALL * sc;
  const rx = offX + (WORLD_W - WALL) * sc;
  wallOf(c, sh, v, ty, 0, lw, t.i, 1);
  wallOf(c, sh, v, ty, rx, W - rx, t.i, 1);
  if (t.k > 0) {
    wallOf(c, sh, v, ty, 0, lw, t.j, t.k);
    wallOf(c, sh, v, ty, rx, W - rx, t.j, t.k);
  }
}

/** the plank that breaks under you: old dark wood, nails, sagging in the middle; its halves snap apart and fall */
function drawBreak(c: SkCanvas, sh: Shapes, w: number, h: number, seed: number, drop: number, sc: number) {
  'worklet';
  const cx = w * (0.46 + 0.08 * ((seed % 5) / 4));
  const pts = [[cx - 1 * sc, 0], [cx + 2 * sc, h * 0.45], [cx - 1 * sc, h]];
  const r = h / 2;
  const p = pt(sh, 5);
  p.setAntiAlias(true);
  const st = pt(sh, 6);
  st.setAntiAlias(true);
  st.setStyle(1);
  st.setStrokeJoin(1);
  st.setStrokeCap(1);
  if (drop <= 0.5) {
    const gap = ph(sh, 0);
    gap.moveTo(pts[0][0] - 1.5 * sc, pts[0][1]);
    for (let i = 1; i < 3; i++) gap.lineTo(pts[i][0] - 1.5 * sc, pts[i][1]);
    for (let i = 2; i >= 0; i--) gap.lineTo(pts[i][0] + 1.5 * sc, pts[i][1]);
    gap.close();
    col(p, '#3A1E10');
    c.drawPath(gap, p);
  }
  for (const side of [-1, 1]) {
    const path = ph(sh, 1);
    if (side < 0) {
      path.moveTo(r, 0);
      for (const [x, y] of pts) path.lineTo(x, y);
      path.lineTo(r, h);
      path.arcToOval(xywh(0, 0, 2 * r, h), 90, 180, false);
    } else {
      path.moveTo(pts[0][0], 0);
      path.lineTo(w - r, 0);
      path.arcToOval(xywh(w - 2 * r, 0, 2 * r, h), -90, 180, false);
      for (let i = 2; i >= 0; i--) path.lineTo(pts[i][0], pts[i][1]);
    }
    path.close();
    c.save();
    c.translate(side * drop * 0.35 * sc, 0);
    c.rotate(-side * (4 + drop * 0.5), pts[2][0], h);
    col(p, '#A9784A');
    c.drawPath(path, p);
    col(st, BROWN);
    st.setStrokeWidth(2.5 * sc);
    c.drawPath(path, st);
    const x0 = side < 0 ? r : cx + 8 * sc;
    const x1 = side < 0 ? cx - 8 * sc : w - r;
    const grain = ph(sh, 2);
    grain.moveTo(x0, h * 0.62);
    grain.quadTo((x0 + x1) / 2, h * 0.5, x1, h * 0.66);
    if (w > 70 * sc) { grain.moveTo(x0 + 8 * sc, h * 0.8); grain.lineTo(x0 + 8 * sc + Math.max(4, (x1 - x0) * 0.35), h * 0.8); }
    col(st, BROWN, 0.25);
    st.setStrokeWidth(1.2 * sc);
    c.drawPath(grain, st);
    col(p, BROWN);
    c.drawCircle(side < 0 ? r + 3 * sc : w - r - 3 * sc, h * 0.55, 1.8 * sc, p);
    if (side > 0) {
      const m = ph(sh, 3);
      m.moveTo(pts[1][0] + 2 * sc, h * 0.45);
      m.lineTo(pts[1][0] + 7 * sc, h * 0.45 - 2 * sc);
      m.lineTo(pts[1][0] + 11 * sc, h * 0.45 + 0.5 * sc);
      col(st, BROWN, 0.55);
      st.setStrokeWidth(1.1 * sc);
      c.drawPath(m, st);
    }
    c.restore();
  }
}

function drawPlanks(c: SkCanvas, sh: Shapes, v: SkyView, o: number[], looks: SkyLook[], n: Now, font: SkFont | null) {
  'worklet';
  const { H, sc, offX } = v;
  const pl = themeColor(n.cam, 'pl');
  const po = themeColor(n.cam, 'po');
  const numC = themeColor(n.cam, 'num');
  const p = pt(sh, 7);
  p.setAntiAlias(true);
  const st = pt(sh, 8);
  st.setAntiAlias(true);
  st.setStyle(1);
  for (let s = 0; s < NPL; s++) {
    const lk = looks[s];
    if (!lk) continue;
    const j = PL0 + s * PL;
    const L = PLANK[lk.kind] ?? PLANK.plain;
    const a = o[j + 4] * (L.alpha ?? 1);
    if (a <= 0.003) continue;
    const h = L.h * sc;
    const left = offX + (o[j] + o[j + 1] * n.d) * sc;
    const top = H - (o[j + 2] - n.cam) * sc + o[j + 5] * sc;
    if (top > H + 10 || top + h + 40 * sc < 0) continue;
    const w = Math.max(1, o[j + 3] * sc);
    const f = o[j + 6];
    const r = h / 2;
    const fade = a < 0.997;
    if (fade) { const lp = pt(sh, 9); lp.setAlphaf(a); saveLayerIn(c, lp, left - 20 * sc, top - 30 * sc, w + 40 * sc, h + 70 * sc); }
    c.save();
    c.translate(left, top);
    if (lk.kind === 'break') drawBreak(c, sh, lk.bw * sc, h, lk.seed, o[j + 5], sc);
    else {
      // flat: one colour and an outline, no shine strip (Yazan 2026-12-06)
      col(p, L.theme ? pl : L.body);
      c.drawRRect(rr(0, 0, w, h, r), p);
      if (lk.kind === 'bridge') {
        c.save();
        c.clipRRect(rr(0, 0, w, h, r), 1, true);
        const cw = w / 12;
        for (let q = 0; q < 12; q++) { col(p, q % 2 ? '#6B3FB8' : '#9BE15D'); c.drawRect(xywh(q * cw, h * 0.55, cw + 0.5, h * 0.45), p); }
        c.restore();
      }
      const bw = 2.5 * sc;
      col(st, L.theme ? po : BROWN);
      st.setStrokeWidth(bw);
      st.setPathEffect(L.dash ? sh.plankDash : null);
      c.drawRRect(rr(bw / 2, bw / 2, w - bw, h - bw, Math.max(0, r - bw / 2)), st);
      st.setPathEffect(null);
    }
    if (f & F_SPRING) {
      c.save();
      c.translate(w / 2 - 13 * sc, -20 * sc);
      c.scale(sc, sc);
      col(st, BROWN);
      st.setStrokeWidth(3);
      st.setStrokeCap(1);
      st.setStrokeJoin(1);
      c.drawPath(sh.spring, st);
      col(p, lk.kind === 'mate' ? '#A98BF0' : '#F5B62E');
      c.drawRRect(rr(1, 0, 24, 5, 2.5), p);
      st.setStrokeWidth(1.6);
      c.drawRRect(rr(1, 0, 24, 5, 2.5), st);
      c.restore();
    }
    // Bibo's Visor Lock: breaking and one-use planks glow mint (they hold you now)
    if (f & F_VISOR) {
      const g = pt(sh, 10);
      g.setAntiAlias(true);
      g.setStyle(1);
      g.setStrokeWidth(3 * sc);
      col(g, '#5EE6C8');
      g.setMaskFilter(sh.visorBlur);
      c.drawRRect(rr(-2 * sc, -2 * sc, w + 4 * sc, h + 4 * sc, r + 2 * sc), g);
      g.setMaskFilter(null);
      c.drawRRect(rr(-0.5 * sc, -0.5 * sc, w + 1 * sc, h + 1 * sc, r + 0.5 * sc), g);
    }
    // Kit's paint (what stays looks like the effect's picture): splats glued over the plank
    if (f & F_TAPE) {
      const tw = w + 8 * sc, th = h + 6 * sc;
      c.save();
      c.translate(-4 * sc, -3 * sc);
      c.rotate(-4, tw / 2, th / 2);
      c.clipRRect(rr(0, 0, tw, th, 4 * sc), 1, true);
      const qw = tw / 4;
      for (let q = 0; q < 4; q++) {
        c.save();
        c.translate(q * qw - 3 * sc, 0);
        c.scale((qw + 6 * sc) / 100, th / 100);
        col(p, PAINT[q]);
        c.drawPath(sh.splat, p);
        c.restore();
      }
      c.restore();
    }
    if (lk.num && font) {
      const tw = font.getTextWidth(lk.num);
      col(p, numC);
      c.drawText(lk.num, w / 2 - tw / 2, h + 2 * sc + 20 * sc, p, font);
    }
    c.restore();
    if (fade) c.restore();
  }
}


/**
 * Free play's new things (Yazan 2026-12-13), drawn flat like the planks: gold boost rings, laser gates (a red beam
 * between two striped posts that blinks, dashed while off), wind bands (a wall fan and arrows moving the wind's way).
 */
function drawNewThings(c: SkCanvas, sh: Shapes, v: SkyView, o: number[], n: Now) {
  'worklet';
  const { W, H, sc, offX } = v;
  const sy = (wy: number) => H - (wy - n.cam) * sc;
  const p = pt(sh, 11);
  p.setAntiAlias(true);
  const st = pt(sh, 12);
  st.setAntiAlias(true);
  st.setStyle(1);
  // wind, look B (Yazan 2026-12-13): fans set in the wall it blows from (drawWindFans, over the walls) and a few
  // faint small arrows drifting its way
  if (o[WI0 + 2]) {
    const y0 = sy(o[WI0 + 1]), y1 = sy(o[WI0]);
    const dir = o[WI0 + 2];
    const L = offX + INNER_L * sc, R = offX + INNER_R * sc, span = R - L;
    c.save();
    c.clipRect(xywh(0, y0, W, y1 - y0), 1, true);
    st.setStrokeWidth(3.2 * sc);
    st.setStrokeCap(1);
    st.setStrokeJoin(1);
    const rows = Math.max(1, Math.round((y1 - y0) / (150 * sc)));
    for (let row = 0; row < rows; row++) {
      const yy = y0 + ((row + 0.5) / rows) * (y1 - y0);
      for (let k = 0; k < 3; k++) {
        const u = (((n.t * 90 * sc + (k * span) / 3 + row * 55 * sc) % span) + span) % span;
        const xx = dir > 0 ? L + u : R - u;
        const a = Math.max(0, Math.sin((u / span) * Math.PI));
        col(st, '#FFFFFF', 0.38 * a);
        const ap = ph(sh, 4);
        ap.moveTo(xx - 5 * dir * sc, yy - 6.5 * sc); ap.lineTo(xx + 2.5 * dir * sc, yy); ap.lineTo(xx - 5 * dir * sc, yy + 6.5 * sc);
        c.drawPath(ap, st);
      }
    }
    c.restore();
  }
  // rings: a gold hoop with a white inner line; it swells and fades once you fly through
  for (let i = 0; i < NRI; i++) {
    const j = RI0 + i * RI;
    if (o[j + 2] <= 0.003) continue;
    const x = offX + o[j] * sc, y = sy(o[j + 1]);
    // smaller since Yazan 2026-12-13 (RING_R 17): every line scales by g
    const g = RING_R / 24;
    const r = (RING_R + o[j + 3] * 12 + Math.sin(n.t * 4 + i) * 1.2) * sc;
    const a = o[j + 2];
    st.setStrokeWidth(7 * g * sc);
    col(st, '#F5B62E', a);
    c.drawCircle(x, y, r, st);
    st.setStrokeWidth(2.4 * g * sc);
    col(st, '#FFF3C2', a);
    c.drawCircle(x, y, r - 1.2 * g * sc, st);
    st.setStrokeWidth(1.6 * g * sc);
    col(st, BROWN, 0.55 * a);
    c.drawCircle(x, y, r + 3.8 * g * sc, st);
    // an up arrow inside
    col(p, '#F5B62E', 0.85 * a);
    const ap = ph(sh, 5);
    const q = g * sc;
    ap.moveTo(x, y - 10 * q); ap.lineTo(x + 8 * q, y); ap.lineTo(x + 3 * q, y); ap.lineTo(x + 3 * q, y + 9 * q); ap.lineTo(x - 3 * q, y + 9 * q); ap.lineTo(x - 3 * q, y); ap.lineTo(x - 8 * q, y); ap.close();
    c.drawPath(ap, p);
  }
  // laser gates
  for (let i = 0; i < NLA; i++) {
    const j = LA0 + i * LA;
    if (o[j + 1] <= o[j]) continue;
    const x0 = offX + o[j] * sc, x1 = offX + o[j + 1] * sc, y = sy(o[j + 2]);
    const on = o[j + 3] > 0;
    const charge = o[j + 4];
    // look A (Yazan 2026-12-13): a thick red beam with a dark outline between two short striped posts; when off, a
    // dashed red line shows where it will fire and the post lights blink just before
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    const fl = 0.85 + 0.15 * Math.sin(n.t * 40);
    st.setStrokeCap(1);
    if (on) {
      st.setStrokeWidth(12 * sc);
      col(st, '#14161C');
      c.drawLine(lo, y, hi, y, st);
      st.setStrokeWidth(8 * fl * sc);
      col(st, '#FF2D55');
      c.drawLine(lo, y, hi, y, st);
      st.setStrokeWidth(2.5 * sc);
      col(st, '#FFFFFF');
      c.drawLine(lo, y, hi, y, st);
    } else {
      col(p, '#FF2D55', 0.35 + charge * 0.6);
      for (let x = lo + 10 * sc; x < hi - 8 * sc; x += 14 * sc) c.drawRRect(rr(x, y - 1.3 * sc, 6 * sc, 2.6 * sc, 1.3 * sc), p);
    }
    for (let e = 0; e < 2; e++) {
      const cx = e === 0 ? lo + 7 * sc : hi - 7 * sc;
      const box = rr(cx - 7 * sc, y - 16 * sc, 14 * sc, 32 * sc, 4 * sc);
      col(p, '#2B2F3A');
      c.drawRRect(box, p);
      c.save();
      c.clipRRect(box, 1, true);
      col(p, '#FFC83D');
      for (let k = -3; k < 6; k++) {
        const sp = ph(sh, 6);
        const yy = y - 16 * sc + k * 9 * sc;
        sp.moveTo(cx - 7 * sc, yy); sp.lineTo(cx + 7 * sc, yy - 8 * sc); sp.lineTo(cx + 7 * sc, yy - 3 * sc); sp.lineTo(cx - 7 * sc, yy + 5 * sc); sp.close();
        c.drawPath(sp, p);
      }
      c.restore();
      st.setStrokeWidth(2.5 * sc);
      col(st, '#14161C');
      c.drawRRect(box, st);
      col(p, on ? '#FF2D55' : charge > 0 && Math.sin(n.t * 30) > 0 ? '#FFFFFF' : '#5A606E');
      c.drawCircle(cx, y, 4.5 * sc, p);
      c.drawCircle(cx, y, 4.5 * sc, st);
    }
  }
}

/** The wind's fans (Yazan 2026-12-13: set into the wall): a round vent in the wall it blows from, every so often
 * along the band, with blades spinning face-on. Drawn after the walls. */
function drawWindFans(c: SkCanvas, sh: Shapes, v: SkyView, o: number[], n: Now) {
  'worklet';
  if (!o[WI0 + 2]) return;
  const { W, H, sc, offX } = v;
  const sy = (wy: number) => H - (wy - n.cam) * sc;
  const y0 = sy(o[WI0 + 1]), y1 = sy(o[WI0]);
  const dir = o[WI0 + 2];
  const cx = dir > 0 ? offX + WALL * sc * 0.5 : W - offX - WALL * sc * 0.5;
  const r = WALL * sc * 0.42;
  const p = pt(sh, 13);
  p.setAntiAlias(true);
  const st = pt(sh, 14);
  st.setAntiAlias(true);
  st.setStyle(1);
  const count = Math.max(1, Math.round((y1 - y0) / (170 * sc)));
  for (let f = 0; f < count; f++) {
    const cy = y0 + ((f + 0.5) / count) * (y1 - y0);
    if (cy < -r * 2 || cy > H + r * 2) continue;
    // the vent: a dark hole with a metal rim
    col(p, '#1E2230');
    c.drawCircle(cx, cy, r, p);
    st.setStrokeWidth(2.4 * sc);
    col(st, '#9AA3B5');
    c.drawCircle(cx, cy, r, st);
    // blades
    c.save();
    c.translate(cx, cy);
    c.rotate((n.t * 14 * dir * 180) / Math.PI + f * 30, 0, 0);
    col(p, '#C9D1DF');
    for (let bl = 0; bl < 4; bl++) {
      c.rotate(90, 0, 0);
      c.drawOval(xywh(-r * 0.26, -r * 0.86, r * 0.52, r * 0.8), p);
    }
    c.restore();
    col(p, '#FFC83D');
    c.drawCircle(cx, cy, r * 0.2, p);
    // a grille over it
    st.setStrokeWidth(1.2 * sc);
    col(st, '#1E2230', 0.7);
    c.drawLine(cx - r, cy, cx + r, cy, st);
  }
}

/** falling meteors: a warning mark at the top first, then the rock with a flame tail (front layer, over effects) */
function drawMeteors(c: SkCanvas, sh: Shapes, v: SkyView, o: number[], n: Now) {
  'worklet';
  const { H, sc, offX } = v;
  const sy = (wy: number) => H - (wy - n.cam) * sc;
  const p = pt(sh, 15);
  p.setAntiAlias(true);
  for (let i = 0; i < NME; i++) {
    const j = ME0 + i * ME;
    if (!o[j + 4]) continue;
    const x = offX + o[j] * sc;
    if (o[j + 3] > 0) {
      // the warning: a red badge with "!" at the top of the screen, blinking
      const blink = Math.floor(n.t * 8) % 2 ? 1 : 0.6;
      // under the header and the score, so it is never hidden
      const y = 150 * sc;
      col(p, '#E5484D', blink);
      const tp = ph(sh, 7);
      tp.moveTo(x, y - 14 * sc); tp.lineTo(x + 14 * sc, y + 11 * sc); tp.lineTo(x - 14 * sc, y + 11 * sc); tp.close();
      c.drawPath(tp, p);
      col(p, '#FFFFFF');
      c.drawRRect(rr(x - 1.8 * sc, y - 5 * sc, 3.6 * sc, 9 * sc, 1.8 * sc), p);
      c.drawCircle(x, y + 7 * sc, 2 * sc, p);
      continue;
    }
    const y = sy(o[j + 1] + o[j + 2] * n.d);
    // flame tail above it (it falls down)
    for (let q = 0; q < 5; q++) {
      col(p, q % 2 ? '#FFB23E' : '#FF7A2E', 0.75 - q * 0.13);
      c.drawCircle(x + Math.sin(n.t * 20 + q) * 2 * sc, y - (12 + q * 9) * sc, (14 - q * 2.2) * sc, p);
    }
    col(p, '#7A4A2E');
    c.drawCircle(x, y, 18 * sc, p);
    col(p, '#5C3418');
    c.drawCircle(x - 6 * sc, y - 3 * sc, 4.5 * sc, p);
    c.drawCircle(x + 6 * sc, y + 5 * sc, 3.5 * sc, p);
    const st = pt(sh, 16);
    st.setAntiAlias(true);
    st.setStyle(1);
    st.setStrokeWidth(2 * sc);
    col(st, BROWN);
    c.drawCircle(x, y, 18 * sc, st);
  }
}

function drawHero(c: SkCanvas, sh: Shapes, v: SkyView, o: number[], n: Now, img: SkImage) {
  'worklet';
  const { H, sc, offX, ar } = v;
  const h = HERO_H * sc;
  const w = h * ar;
  const a = o[SK.BLINK];
  const p = pt(sh, 17);
  p.setAntiAlias(true);
  const fx = offX + n.x * sc;
  const fy = H - (n.y - n.cam) * sc;
  // Dec 20 (no character on iPhone): the blink used to fade a saved layer around the hero. Each part now takes the
  // blink in its own paint instead, so the hero no longer depends on an offscreen layer at all.
  if (a <= 0.01) return;
  c.save();
  c.translate(fx, fy);
  c.scale(o[SK.SX] * o[SK.FACE], o[SK.SY]);
  c.translate(0, -h / 2);
  c.rotate((o[SK.ROT] * 180) / Math.PI, 0, 0);
  c.translate(-w / 2, -h / 2);
  // the jetpack flame, behind the character
  if (o[SK.JET] > 0) {
    c.save();
    c.translate(w * 0.3, h * 0.62);
    c.scale((w * 0.4) / 40, ((h * 0.5) / 50) * (0.8 + 0.3 * Math.abs(Math.sin(n.t * 30))));
    col(p, '#FFB23E', a);
    c.drawPath(sh.jetA, p);
    col(p, '#FFF0B5', a);
    c.drawPath(sh.jetB, p);
    c.restore();
  }
  p.setAlphaf(a);
  c.drawImageRect(img, xywh(0, 0, img.width(), img.height()), xywh(0, 0, w, h), p);
  if (o[SK.BOOTS] > 0) {
    col(p, '#F5B62E', a);
    c.drawRRect(rr(w * 0.18, h - 6 * sc, w * 0.64, 10 * sc, 5 * sc), p);
    const st = pt(sh, 19);
    st.setAntiAlias(true);
    st.setStyle(1);
    st.setStrokeWidth(1.5 * sc);
    col(st, BROWN, a);
    c.drawRRect(rr(w * 0.18, h - 6 * sc, w * 0.64, 10 * sc, 5 * sc), st);
  }
  if (o[SK.SHIELD]) {
    const box = xywh(-w * 0.18, -h * 0.06, w * 1.36, h * 1.12);
    col(p, '#BFE6FF', 0.28 * 0.9 * a);
    c.drawOval(box, p);
    const st = pt(sh, 20);
    st.setAntiAlias(true);
    st.setStyle(1);
    st.setStrokeWidth(3 * sc);
    col(st, '#7FC8F2', 0.9 * a);
    c.drawOval(box, st);
  }
  if (o[SK.DIZZY]) {
    const z = w * 0.6;
    c.save();
    c.translate(w * 0.2, -h * 0.08);
    c.rotate(((n.t * 8) * 180) / Math.PI, z / 2, z / 2);
    c.scale(z / 40, z / 40);
    col(p, '#F5B62E');
    c.drawPath(sh.dizzy, p);
    const st = pt(sh, 21);
    st.setAntiAlias(true);
    st.setStyle(1);
    st.setStrokeWidth(1);
    col(st, BROWN);
    c.drawPath(sh.dizzy, st);
    c.restore();
  }
  c.restore();
}

/**
 * The frame loop on the UI thread (2026-12-13: the rules live here too, host.ts): reads the finger, moves the clock and
 * steps the engine when running, takes its numbers and records the world and the top layer. Events and the few numbers
 * the screens read go back to the app thread in one call (with each batch of events, else about 15 times a second).
 * `fxOn`: a rival effect covers the world, so the character is drawn again on top.
 */
export function useSkyFrames(o: {
  host: number; view: SkyView; imgs: Record<'hero' | 'drone', SkImage> | null; pack: SharedValue<number[]>; looks: SharedValue<SkyLook[]>;
  clock: SharedValue<number>; running: SharedValue<boolean>; canSteer: SharedValue<boolean>; fxOn: SharedValue<boolean>; font: SharedValue<SkFont | null>;
  dragSum: SharedValue<number>; dragOn: SharedValue<number>;
  onRN: (m: SkyMirror, ev: EngineEvent[]) => void;
  /** screenshot builds only: moves the engine by a script each frame (t = the clock) */
  drive?: (e: Engine, t: number) => void;
}) {
  const empty = useMemo(() => { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); return r.finishRecordingAsPicture(); }, []);
  const world = useSharedValue<SkPicture>(empty);
  const front = useSharedValue<SkPicture>(empty);
  const { W, H, sc, offX, k, ar } = o.view;
  const sh = useMemo(() => shapes(W, H, sc), [W, H, sc]);
  const { host, imgs, pack, looks, clock, running, canSteer, fxOn, font, dragSum, dragOn, onRN, drive } = o;
  const slotW = useFrameSlot('sky-world');
  const slotF = useFrameSlot('sky-front');
  const warm = useSharedValue(0);
  const covered = useCoverWarm();
  const sample = useSharedValue(0);
  const onFrame = useCallback((fi: { timeSincePreviousFrame: number | null }) => {
    'worklet';
    const e = skyEngine(host);
    // a picture that failed to load draws nothing (a missing picture inside a frame would stop the app)
    if (!imgs || !imgs.hero || !imgs.drone || !e) return;
    // steering: relative drag. The Pan adds up how far the finger moved; each frame takes what was added since the last.
    // A new finger takes over from where it lands (no jump); a lifted finger stops steering.
    const sum = dragSum.value;
    const dd = sum - e.dragTaken;
    e.dragTaken = sum;
    const on = dragOn.value === 1 && canSteer.value;
    if (on) { if (e.dragWas) e.dragDx += dd / sc; e.dragging = true; }
    else if (e.dragWas || !canSteer.value) { e.dragging = false; e.input = 0; }
    e.dragWas = on;
    if (drive) drive(e, clock.value);
    const t0 = now();
    if (running.value) {
      const dt = Math.min(0.05, (fi.timeSincePreviousFrame ?? 16) / 1000);
      clock.value += dt;
      e.step(dt, true);
    }
    let P = e.snap(clock.value - e.acc);
    const t1 = now();
    pack.value = P;
    if (e.dirty) {
      e.dirty = false;
      const L: SkyLook[] = [];
      for (let s = 0; s < e.looks.length; s++) L.push(parseLook(e.looks[s]));
      looks.value = L;
    }
    if (e.events.length || clock.value - e.mirAt > 0.066 || e.mirAt < 0) {
      e.mirAt = clock.value;
      scheduleOnRN(onRN, mirrorOf(e), e.drain());
    }
    if (drawOff()) { profAdd(t1 - t0, 0); return; }
    let LK = looks.value;
    if (covered.value === 1 && sample.value < WARM_FRAMES) { const w = warmSky(P, LK, sample.value); P = w.P; LK = w.L; sample.value += 1; }
    const v: SkyView = { W, H, sc, offX, k, ar };
    const n = moveOn(P, clock.value);
    const sy = (wy: number) => H - (wy - n.cam) * sc;
    const pc = { W, H, sc, k, t: n.t, q: P[SK.PWQ], hx: offX + n.x * sc, hy: sy(n.y) };
    // ---------- the world ----------
    profStart();
    const c = frameBegin(slotW);
    const p = pt(sh, 22);
    p.setAntiAlias(true);
    profMark('begin');
    drawSky(c, sh, v, n.cam);
    profMark('sky');
    drawPlanks(c, sh, v, P, LK, n, font.value);
    profMark('planks');
    drawNewThings(c, sh, v, P, n);
    profMark('rings/lasers/wind');
    // drones (Flow picture, Yazan 2026-12-06): they bob and drift; stomp them from above
    const dimg = imgs.drone;
    const dw = DRONE_R * 3 * sc, dh = dw * (144 / 200);
    for (let s = 0; s < ND; s++) {
      const j = DR0 + s * DR;
      if (P[j + 2] <= 0.003) continue;
      p.setAlphaf(P[j + 2]);
      const x = offX + (P[j] + P[j + 3] * n.d) * sc, y = sy(P[j + 1]);
      c.drawImageRect(dimg, xywh(0, 0, dimg.width(), dimg.height()), xywh(x - dw / 2, y - dh / 2, dw, dh), p);
    }
    p.setAlphaf(1);
    profMark('drones');
    drawWalls(c, sh, v, n.cam);
    if (warm.value < THEMES.length) { warmWalls(c, sh, v, warm.value); warm.value += 1; }
    profMark('walls');
    drawWindFans(c, sh, v, P, n);
    drawPower(c, P[SK.PW], true, pc, sh.power);
    const hero = imgs.hero;
    p.setAlphaf(1);
    drawHero(c, sh, v, P, n, hero);
    profMark('fans/power/hero');
    world.value = frameEnd(slotW);
    profMark('world picture handed over');
    // ---------- over any effect: you always see yourself, your power, bolts and sparks ----------
    const f = frameBegin(slotF);
    if (fxOn.value) drawHero(f, sh, v, P, n, hero);
    drawPower(f, P[SK.PW], false, pc, sh.power);
    drawMeteors(f, sh, v, P, n);
    const bp = pt(sh, 23);
    bp.setAntiAlias(true);
    const bs = pt(sh, 24);
    bs.setAntiAlias(true);
    bs.setStyle(1);
    bs.setStrokeWidth(5);
    bs.setStrokeJoin(1);
    col(bp, GEAR.gold);
    col(bs, GEAR.line);
    for (let b = 0; b < NBO; b++) {
      const j = BO0 + b * BO;
      if (!P[j + 2]) continue;
      // Sprocket's falling gears
      f.save();
      f.translate(offX + P[j] * sc - 13 * sc, sy(P[j + 1] - 720 * n.d) - 13 * sc);
      f.scale((26 * sc) / 100, (26 * sc) / 100);
      f.drawPath(sh.gear, bp);
      f.drawPath(sh.gear, bs);
      f.restore();
    }
    const ring = pt(sh, 25);
    ring.setAntiAlias(true);
    ring.setStyle(1);
    ring.setStrokeWidth(1);
    const starPath = sh.star;
    const starEdge = pt(sh, 26);
    starEdge.setAntiAlias(true);
    starEdge.setStyle(1);
    starEdge.setStrokeWidth(0.16);
    for (let q = 0; q < NPA; q++) {
      const j = PA0 + q * PA;
      const life = P[j + 6];
      if (life <= 0) continue;
      const age = P[j + 5] + n.d;
      if (age >= life) continue;
      const d = n.d;
      const x = offX + (P[j] + P[j + 2] * d) * sc;
      const y = sy(P[j + 1] + P[j + 3] * d - 300 * d * d);
      const r = P[j + 4] * sc;
      const a = 1 - age / life;
      const ci = P[j + 7];
      if (ci >= STAR) {
        // a tumbling star (the big jump): bright, with a thin brown edge so it reads on every sky
        col(p, PCOL[ci - STAR] ?? '#FFFFFF', Math.min(1, a * 1.6));
        f.save();
        f.translate(x, y);
        f.rotate(age * 420 + q * 47, 0, 0);
        f.scale(r, r);
        f.drawPath(starPath, p);
        col(starEdge, '#4A2A18', 0.55 * Math.min(1, a * 1.6));
        f.drawPath(starPath, starEdge);
        f.restore();
        continue;
      }
      col(p, PCOL[ci] ?? '#FFFFFF', a);
      f.drawCircle(x, y, r, p);
      col(ring, '#4A2A18', 0.35 * a);
      f.drawCircle(x, y, r - 0.5, ring);
    }
    // the rising screen: a soft warm glow at the bottom edge once it starts moving
    if (P[SK.DANGER]) for (let i = 0; i < 6; i++) { col(p, '#F0624D', 0.05 + i * 0.07); f.drawRect(xywh(0, H - 60 + i * 10, W, 10), p); }
    profMark('front');
    front.value = frameEnd(slotF);
    profMark('front picture handed over');
    const dr = now() - t1;
    profAdd(t1 - t0, dr);
    profSlow('sky', dr);
  }, [host, W, H, sc, offX, k, ar, imgs, sh, drive, slotW, slotF]); // eslint-disable-line react-hooks/exhaustive-deps
  useLiveFrames(onFrame);
  return { world, front };
}
