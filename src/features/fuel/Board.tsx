import { Image } from 'expo-image';
import { useFrameSlot } from '@/features/engine/liveLoop';
import { cc, frameBegin, frameEnd } from '@/features/engine/draw';
import { Canvas, Picture, Skia, type SkCanvas, type SkImage, type SkPicture } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSkImages } from '@/features/engine/images';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { FACES } from '@/features/characters/faces';
import { StampPop } from '@/features/game/StampPop';
import { CAP, mix, type FuelLevel, type Tube } from './levels';
import { isFull, type Tubes } from './model';

/**
 * Fuel Up board. The rocket is Yazan's Flow picture (2026-12-06: red + cream toy rocket, open gold rim, big black
 * window; one 26 KB webp shared by every rocket); the fuel is drawn by code inside its window: the v1 liquid (soft side
 * shading, a lighter top surface). A full rocket gets its character's face above it. Pouring: the rocket flies so its
 * rim is over the target, tilts, the fuel surface stays level and the TOP colour reaches the rim and pours first.
 */

const BG = '#F6EBD9';
export const WINDOW = '#1F1F1F';

/** The rocket picture: 256 x 829 px, its body (without fins) is x 24..231, its window x 61.5..193.8, y 154.5..742. */
export const ROCKET = require('../../../assets/images/fuel/rocket.webp');
const ART = { w: 256, h: 829, bodyX: 24, bodyW: 207, winX: 61.5, winW: 132.3, winY: 154.5, winH: 587.5 };
/** The picture's box for a rocket whose body is w wide, centred on the body (fins hang over the sides). */
const artBox = (w: number) => { const s = w / ART.bodyW; return { iw: ART.w * s, ih: ART.h * s }; };

export const boardPad = (k: number) => 9 * k;

export type Slot = { x: number; y: number; w: number; h: number };

/** Where each rocket sits on a square board of side S (1 row up to 7 capsules, then 2 rows). */
export function layoutTubes(S: number, count: number, k: number): Slot[] {
  const pad = boardPad(k);
  const inner = S - pad * 2;
  const rows = count <= 7 ? 1 : 2;
  const per = Math.ceil(count / rows);
  const rowH = inner / rows;
  const across = inner * 0.94;
  // capsules are 4 times as tall as wide, with room above for the lift and the face
  const w = Math.min(across / (per + 0.32 * (per - 1)), rowH / 5.15, S * 0.15);
  const h = w * 4;
  const out: Slot[] = [];
  for (let r = 0; r < rows; r++) {
    const inRow = r === 0 ? per : count - per;
    const gap = Math.min(w * 0.75, inRow > 1 ? (across - inRow * w) / (inRow - 1) : 0);
    const x0 = (S - (inRow * w + (inRow - 1) * gap)) / 2;
    const y = pad + r * rowH + (rowH - h * 1.2) / 2 + h * 0.2;
    for (let c = 0; c < inRow; c++) out.push({ x: x0 + c * (w + gap), y, w, h });
  }
  return out;
}

/** Window and fuel sizes, in the rocket's own coordinates (0,0 = its top-left, w = body width, h = 4w). */
const geo = (w: number, _h: number) => {
  'worklet';
  const s = w / ART.bodyW;
  const wx = (ART.winX - ART.bodyX) * s;
  const ww = ART.winW * s;
  const wy = ART.winY * s;
  const wh = ART.winH * s;
  const hin = wh * 0.94;
  return { wx, ww, wy, wh, rr: ww / 2, hin, L: hin / CAP };
};

/** The rocket picture under a rocket centred at (cx, cy), turned ang degrees (fuel is drawn over it). */
function RocketArt({ cx, cy, w, ang = 0 }: { cx: number; cy: number; w: number; ang?: number }) {
  const { iw, ih } = artBox(w);
  return <Image source={ROCKET} pointerEvents="none" style={{ position: 'absolute', left: cx - iw / 2, top: cy - ih / 2, width: iw, height: ih, transform: [{ rotate: `${ang}deg` }] }} contentFit="fill" transition={0} />;
}

/** fuel as runs: colour + amount in layers (amounts can be part layers while pouring) */
export type Run = { c: number; v: number };
export const runsOf = (t: Tube): Run[] => {
  const r: Run[] = [];
  for (const c of t) { const last = r[r.length - 1]; if (last && last.c === c) last.v += 1; else r.push({ c, v: 1 }); }
  return r;
};

// ---------- geometry for a tilted capsule (world space) ----------
type Pt = [number, number];
function clipHalf(poly: Pt[], f: (p: Pt) => number): Pt[] {
  'worklet';
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i], Q = poly[(i + 1) % poly.length];
    const a = f(P), b = f(Q);
    if (a >= 0) out.push(P);
    if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return out;
}
function area(p: Pt[]) {
  'worklet';
  let a = 0;
  for (let i = 0; i < p.length; i++) { const P = p[i], Q = p[(i + 1) % p.length]; a += P[0] * Q[1] - Q[0] * P[1]; }
  return Math.abs(a) / 2;
}
function levelFor(poly: Pt[], want: number) {
  'worklet';
  let lo = Math.min(...poly.map((p) => p[1])), hi = Math.max(...poly.map((p) => p[1]));
  if (want <= 0) return hi;
  for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (area(clipHalf(poly, (q) => q[1] - m)) > want) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** a colour's liquid looks: the side shading stops, the lighter surface, the stream's splash */
type Looks = { grad: string[][]; surf: string[]; splash: string[]; col: string[] };
const looksOf = (colors: string[]): Looks => ({
  grad: colors.map((c) => [mix(c, 0.18), c, mix(c, 0.28, 0)]),
  surf: colors.map((c) => mix(c, 0.35)),
  splash: colors.map((c) => mix(c, 0.3)),
  col: colors,
});

/** fuelParts on the UI thread (Skia): the same liquid, for the rocket that pours and the one it pours into */
function drawFuel(c: SkCanvas, cx: number, cy: number, ang: number, w: number, h: number, runs: Run[], L: Looks) {
  'worklet';
  const g = geo(w, h);
  const rad = (ang * Math.PI) / 180;
  const co = Math.cos(rad), si = Math.sin(rad);
  const P = (lx: number, ly: number): Pt => { const x = lx - w / 2, y = ly - h / 2; return [cx + x * co - y * si, cy + x * si + y * co]; };
  const poly: Pt[] = [P(g.wx, g.wy), P(g.wx + g.ww, g.wy), P(g.wx + g.ww, g.wy + g.wh), P(g.wx, g.wy + g.wh)];
  let total = 0;
  for (const r of runs) total += r.v;
  if (total <= 1e-3) return;
  const Lp = P(g.wx, 0), Rp = P(g.wx + g.ww, 0);
  const lv = levelFor(poly, total * g.L * g.ww);
  const R = clipHalf(poly, (q) => q[1] - lv);
  const base = P(w / 2, g.wy + g.wh);
  const u: Pt = [si, -co];
  const sOf = (q: Pt) => (q[0] - base[0]) * u[0] + (q[1] - base[1]) * u[1];
  let smin = Infinity, smax = -Infinity;
  for (const q of R) { const v = sOf(q); if (v < smin) smin = v; if (v > smax) smax = v; }
  smin -= 1; smax += 1;
  const sFor = (a: number) => { let lo = smin, hi = smax; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (area(clipHalf(R, (q) => m - sOf(q))) < a) lo = m; else hi = m; } return (lo + hi) / 2; };
  c.save();
  // the window, turned with the rocket
  c.translate(cx, cy);
  c.rotate(ang, 0, 0);
  c.clipRRect(Skia.RRectXY(Skia.XYWHRect(g.wx - w / 2, g.wy - h / 2, g.ww, g.wh), g.rr, g.rr), 1, true);
  c.rotate(-ang, 0, 0);
  c.translate(-cx, -cy);
  const p = Skia.Paint();
  p.setAntiAlias(true);
  let cum = 0, s0 = smin;
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    cum += r.v;
    const top = i === runs.length - 1;
    const s1 = top ? smax : sFor(cum * g.L * g.ww);
    const lo = s0 - (i ? 0.6 : 0);
    const band = clipHalf(clipHalf(R, (q) => sOf(q) - lo), (q) => s1 - sOf(q));
    if (band.length > 2) {
      const path = Skia.Path.Make();
      path.moveTo(band[0][0], band[0][1]);
      for (let j = 1; j < band.length; j++) path.lineTo(band[j][0], band[j][1]);
      path.close();
      const gr = L.grad[r.c];
      p.setShader(Skia.Shader.MakeLinearGradient({ x: Lp[0], y: Lp[1] }, { x: Rp[0], y: Rp[1] }, [cc(gr[0]), cc(gr[1]), cc(gr[2])], [0, 0.45, 1], 0));
      c.drawPath(path, p);
    }
    s0 = s1;
  }
  p.setShader(null);
  if (Math.abs(ang) < 8) {
    const ry = Math.max(2, g.ww * 0.09);
    p.setColor(cc(L.surf[runs[runs.length - 1].c]));
    c.drawOval(Skia.XYWHRect(cx - g.ww / 2, lv - ry, g.ww, ry * 2), p);
  }
  c.restore();
}

/** the layers in the two rockets of a pour at progress p (part layers moving from a to b) */
function pourRuns(an: PourAnim, p: number): [Run[], Run[]] {
  'worklet';
  const pp = Math.max(0, Math.min(1, (p - 0.25) / 0.45));
  const runs = (t: Tube) => {
    const r: Run[] = [];
    for (const c of t) { const last = r[r.length - 1]; if (last && last.c === c) last.v += 1; else r.push({ c, v: 1 }); }
    return r;
  };
  const ra = runs(an.before[an.a]);
  ra[ra.length - 1].v -= an.m * pp;
  if (ra[ra.length - 1].v <= 1e-3) ra.pop();
  const rb = runs(an.before[an.b]);
  if (pp > 0) { const top = rb[rb.length - 1]; if (top && top.c === an.c) top.v += an.m * pp; else rb.push({ c: an.c, v: an.m * pp }); }
  return [ra, rb];
}

/**
 * A pour, drawn by Skia on the UI thread (2026-12-07: smooth games): the rocket flies over the target, tilts, pours and
 * flies back; the target's fuel rises under the stream. Nothing re-renders on the app thread while it plays.
 */
function drawPour(c: SkCanvas, an: PourAnim, p: number, slots: Slot[], S: number, k: number, lifted: number, img: SkImage | null, L: Looks) {
  'worklet';
  const sa = slots[an.a], sb = slots[an.b];
  const { w, h } = sa;
  const g = geo(w, h);
  const [ra, rb] = pourRuns(an, p);
  // the target first: its whole fuel over its standing picture
  drawFuel(c, sb.x + sb.w / 2, sb.y + sb.h / 2, 0, sb.w, sb.h, rb, L);
  const home = { cx: sa.x + w / 2, cy: sa.y + h / 2 + lifted };
  const tcx = sb.x + sb.w / 2;
  const dir = tcx < S / 2 ? -1 : 1;
  const vb = an.before[an.a].length;
  const remain = an.after[an.a].length;
  const a0 = Math.min(124, 102 + (CAP - vb) * 6);
  const ang0 = dir * a0;
  const angP = dir * Math.min(134, a0 + (vb - remain) * 5);
  const LX = dir * g.ww * 0.4, LY = -h / 2;
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const target = (deg: number) => {
    const r = (deg * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
    const mx = tcx, my = sb.y - sb.w * 0.32;
    return { cx: mx - (LX * cs - LY * sn), cy: my - (LX * sn + LY * cs) };
  };
  let ang = 0, cx = home.cx, cy = home.cy;
  if (p < 0.25) { const q = ease(p / 0.25); ang = ang0 * q; const T = target(ang0); cx = lerp(home.cx, T.cx, q); cy = lerp(home.cy, T.cy, q); }
  else if (p < 0.7) { const q = (p - 0.25) / 0.45; ang = lerp(ang0, angP, ease(q)); const T = target(ang); cx = T.cx; cy = T.cy; }
  else { const q = ease((p - 0.7) / 0.3); const T = target(angP); ang = angP * (1 - q); cx = lerp(T.cx, home.cx, q); cy = lerp(T.cy, sa.y + h / 2, q); }
  // the rocket picture
  const iw = (ART.w * w) / ART.bodyW, ih = (ART.h * w) / ART.bodyW;
  c.save();
  c.translate(cx, cy);
  c.rotate(ang, 0, 0);
  // the picture may still be loading on the first pour: a missing picture inside a frame would stop the app
  if (img) c.drawImageRect(img, Skia.XYWHRect(0, 0, img.width(), img.height()), Skia.XYWHRect(-iw / 2, -ih / 2, iw, ih), Skia.Paint());
  c.restore();
  // the stream from the lip down to the fuel in the target
  if (p > 0.25 && p < 0.72) {
    const q = (p - 0.25) / 0.47;
    const r = (ang * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
    const mx = cx + (LX * cs - LY * sn), my = cy + (LX * sn + LY * cs);
    const gb = geo(sb.w, sb.h);
    const filled = an.before[an.b].length + an.m * Math.min(1, Math.max(0, q));
    const lvB = sb.y + gb.wy + gb.wh - filled * gb.L;
    const sw = Math.max(0.5, g.ww * 0.26 * (q < 0.08 ? q / 0.08 : q > 0.92 ? (1 - q) / 0.08 : 1));
    const top = q > 0.9 ? lerp(my, lvB, (q - 0.9) / 0.1) : my;
    const bot = q < 0.12 ? lerp(my, lvB, q / 0.12) : lvB;
    const path = Skia.Path.Make();
    path.moveTo(mx, top);
    path.quadTo(tcx, top, tcx, Math.min(top + 6 * k, bot));
    path.lineTo(tcx, bot);
    const st = Skia.Paint();
    st.setAntiAlias(true);
    st.setStyle(1);
    st.setStrokeCap(1);
    st.setStrokeWidth(sw);
    st.setColor(cc(L.col[an.c]));
    c.drawPath(path, st);
    const sp = Skia.Paint();
    sp.setAntiAlias(true);
    sp.setColor(cc(L.splash[an.c]));
    sp.setAlphaf(0.8);
    c.drawOval(Skia.XYWHRect(tcx - gb.ww * 0.3, lvB - 2 * k, gb.ww * 0.6, 4 * k), sp);
  }
  drawFuel(c, cx, cy, ang, w, h, ra, L);
}

/**
 * The fuel of one rocket centred at (cx, cy), tilted `ang` degrees (the picture is drawn under it by RocketArt). The fuel surface stays flat; the colours
 * keep their order along the capsule (bottom colour at the closed end, top colour toward the lip).
 */
function fuelParts(id: string, cx: number, cy: number, ang: number, w: number, h: number, runs: Run[], colors: string[]) {
  const g = geo(w, h);
  const rad = (ang * Math.PI) / 180;
  const co = Math.cos(rad), si = Math.sin(rad);
  const P = (lx: number, ly: number): Pt => { const x = lx - w / 2, y = ly - h / 2; return [cx + x * co - y * si, cy + x * si + y * co]; };
  const tf = `translate(${cx} ${cy}) rotate(${ang}) translate(${-w / 2} ${-h / 2})`;
  const poly: Pt[] = [P(g.wx, g.wy), P(g.wx + g.ww, g.wy), P(g.wx + g.ww, g.wy + g.wh), P(g.wx, g.wy + g.wh)];
  const total = runs.reduce((a, r) => a + r.v, 0);
  const Lp = P(g.wx, 0), Rp = P(g.wx + g.ww, 0);
  const fuel: { d: string; c: string; key: string }[] = [];
  let surface: { y: number; c: string } | null = null;
  if (total > 1e-3) {
    const lv = levelFor(poly, total * g.L * g.ww);
    const R = clipHalf(poly, (q) => q[1] - lv);
    const base = P(w / 2, g.wy + g.wh);
    const u: Pt = [si, -co];
    const sOf = (q: Pt) => (q[0] - base[0]) * u[0] + (q[1] - base[1]) * u[1];
    const ss = R.map(sOf);
    const smin = Math.min(...ss) - 1, smax = Math.max(...ss) + 1;
    const sFor = (a: number) => { let lo = smin, hi = smax; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (area(clipHalf(R, (q) => m - sOf(q))) < a) lo = m; else hi = m; } return (lo + hi) / 2; };
    let cum = 0, s0 = smin;
    runs.forEach((r, i) => {
      cum += r.v;
      const top = i === runs.length - 1;
      const s1 = top ? smax : sFor(cum * g.L * g.ww);
      const band = clipHalf(clipHalf(R, (q) => sOf(q) - (s0 - (i ? 0.6 : 0))), (q) => s1 - sOf(q));
      if (band.length > 2) fuel.push({ d: `M${band.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join(' L')} Z`, c: colors[r.c], key: `${i}` });
      s0 = s1;
    });
    if (Math.abs(ang) < 8) surface = { y: lv, c: colors[runs[runs.length - 1].c] };
  }
  const usedColours = [...new Set(fuel.map((f) => f.c))];
  return (
    <G key={id}>
      <Defs>
        <ClipPath id={`${id}w`}>
          <Rect transform={tf} x={g.wx} y={g.wy} width={g.ww} height={g.wh} rx={g.rr} />
        </ClipPath>
        {usedColours.map((c) => (
          <LinearGradient key={c} id={`${id}g${c.slice(1)}`} gradientUnits="userSpaceOnUse" x1={Lp[0]} y1={Lp[1]} x2={Rp[0]} y2={Rp[1]}>
            <Stop offset="0" stopColor={mix(c, 0.18)} />
            <Stop offset="0.45" stopColor={c} />
            <Stop offset="1" stopColor={mix(c, 0.28, 0)} />
          </LinearGradient>
        ))}
      </Defs>
      {fuel.map((f) => <Path key={f.key} d={f.d} fill={`url(#${id}g${f.c.slice(1)})`} clipPath={`url(#${id}w)`} />)}
      {surface ? <Ellipse cx={cx} cy={surface.y} rx={g.ww / 2} ry={Math.max(2, g.ww * 0.09)} fill={mix(surface.c, 0.35)} clipPath={`url(#${id}w)`} /> : null}
    </G>
  );
}

/** A rocket standing in its place: the picture, then its fuel on a small canvas. Redraws only when its fuel changes. */
const Capsule = memo(function Capsule({ id, w, h, runsKey, colors }: { id: string; w: number; h: number; runsKey: string; colors: string[] }) {
  const runs: Run[] = runsKey ? runsKey.split(',').map((x) => { const [c, v] = x.split(':'); return { c: Number(c), v: Number(v) }; }) : [];
  return (
    <>
      <RocketArt cx={w / 2} cy={h / 2} w={w} />
      <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        {fuelParts(id, w / 2, h / 2, 0, w, h, runs, colors)}
      </Svg>
    </>
  );
});
const runsKeyOf = (runs: Run[]) => runs.filter((r) => r.v > 1e-3).map((r) => `${r.c}:${Math.round(r.v * 1000) / 1000}`).join(',');

export type PourAnim = { a: number; b: number; m: number; c: number; before: Tubes; after: Tubes; at: number; ms: number };

type Props = {
  k: number;
  size: number;
  level: FuelLevel;
  tubes: Tubes;
  selected: number | null;
  anim: PourAnim | null;
  onAnimEnd: () => void;
  /** capsules the tutorial wants tapped */
  glow?: number[];
  /** a capsule that said no (wrong pour): it shakes */
  shake?: { i: number; at: number } | null;
  locked?: boolean;
  onTap: (i: number) => void;
  /** hidden fuel: this colour index is a hidden layer (grey with a "?"), -1 = none */
  mystery?: number;
  /** the frozen capsule (frost over it), -1 = none */
  frozen?: number;
};
const MYSTERY = '#4C5468'; // dark slate: never mistaken for Kit's grey fuel

let boardCount = 0;

export function Board({ k, size, level, tubes, selected, anim, onAnimEnd, glow, shake, locked, onTap, mystery = -1, frozen = -1 }: Props) {
  const S = size;
  const [uid] = useState(() => `fu${++boardCount}`);
  const slots = layoutTubes(S, tubes.length, k);
  const w = slots[0]?.w ?? 40;
  // a pour plays on the UI thread (drawPour); the app thread only hears when it ends
  const endRef = useRef(onAnimEnd);
  endRef.current = onAnimEnd;
  const ended = useCallback(() => endRef.current(), []);
  const img = useSkImages(useMemo(() => ({ rocket: ROCKET }), []));
  const colors = useMemo(() => (mystery >= 0 ? [...level.colors, MYSTERY] : level.colors), [level.colors, mystery]);
  const looks = useMemo(() => looksOf(colors), [colors]);
  const pour = useSharedValue<{ an: PourAnim; t0: number; done: boolean } | null>(null);
  useEffect(() => { pour.value = anim ? { an: anim, t0: -1, done: false } : null; }, [anim]); // eslint-disable-line react-hooks/exhaustive-deps
  const empty = useMemo(() => { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); return r.finishRecordingAsPicture(); }, []);
  const pic = useSharedValue<SkPicture>(empty);
  const drawn = useSharedValue(false);
  const lifted = -0.4 * w;
  const rocketImg = img?.rocket ?? null;
  const slot = useFrameSlot('fuel');
  const onFrame = useCallback((fi: { timestamp: number }) => {
    'worklet';
    const cur = pour.value;
    if (!cur || !rocketImg) {
      if (drawn.value) { drawn.value = false; pic.value = empty; }
      return;
    }
    if (cur.t0 < 0) cur.t0 = fi.timestamp;
    const p = Math.min(1, (fi.timestamp - cur.t0) / cur.an.ms);
    const c = frameBegin(slot);
    // the last frame stays (rocket home, target filled) until the board shows the new fuel itself
    drawPour(c, cur.an, p, slots, S, k, lifted, rocketImg, looks);
    pic.value = frameEnd(slot);
    drawn.value = true;
    if (p >= 1 && !cur.done) { cur.done = true; scheduleOnRN(ended); }
  }, [S, k, w, rocketImg, looks, tubes.length, slot]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrameCallback(onFrame);

  const runsNow: Run[][] = (anim ? anim.before : tubes).map((t) => runsOf(t));
  const shown = tubes;

  return (
    <View style={{ width: S, height: S, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: 9 * k, boxShadow: `0px ${4 * k}px ${14 * k}px rgba(90,52,32,0.14)` }}>
      <View style={{ position: 'absolute', left: 9 * k, top: 9 * k, right: 9 * k, bottom: 9 * k, borderRadius: 14 * k, backgroundColor: BG }} />
      {slots.map((sl, i) => {
        const moving = anim && anim.a === i;
        const full = isFull(shown[i]);
        return (
          <TubeSpot
            key={i}
            k={k}
            sl={sl}
            up={selected === i && !anim}
            hidden={!!moving}
            glow={glow?.includes(i) ?? false}
            shakeAt={shake && shake.i === i ? shake.at : 0}
            onPress={() => { if (!locked && !anim) onTap(i); }}
            face={full ? level.faces[shown[i][0]] : null}
            faceColor={full ? level.colors[shown[i][0]] : ''}
          >
            <Capsule id={`${uid}t${i}`} w={sl.w} h={sl.h} runsKey={runsKeyOf(runsNow[i])} colors={colors} />
            {mystery >= 0 ? <Marks w={sl.w} h={sl.h} n={(anim ? anim.before : tubes)[i].filter((c) => c === mystery).length} /> : null}
            {frozen === i ? <Frost w={sl.w} h={sl.h} /> : null}
          </TubeSpot>
        );
      })}
      <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: S, height: S, overflow: 'visible' }}>
        <Picture picture={pic} />
      </Canvas>
    </View>
  );
}

/** hidden fuel: a "?" on each hidden layer (they are the bottom layers) */
function Marks({ w, h, n }: { w: number; h: number; n: number }) {
  if (!n) return null;
  const g = geo(w, h);
  const bottom = g.wy + g.wh - (g.wh - g.hin) / 2;
  return (
    <>
      {Array.from({ length: n }, (_, j) => (
        <View key={j} pointerEvents="none" style={{ position: 'absolute', left: g.wx, width: g.ww, top: bottom - (j + 1) * g.L, height: g.L, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: Math.min(g.L * 0.7, g.ww * 0.7), lineHeight: g.L * 0.95, color: '#FFFFFF', includeFontPadding: false }}>?</Text>
        </View>
      ))}
    </>
  );
}
/** the frozen capsule: an icy coat with a few cracks (thaws when any capsule is full) */
function Frost({ w, h }: { w: number; h: number }) {
  const g = geo(w, h);
  return (
    <Svg pointerEvents="none" width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Rect x={g.wx - w * 0.06} y={g.wy - w * 0.06} width={g.ww + w * 0.12} height={g.wh + w * 0.12} rx={g.rr + w * 0.06} fill="#CFEFFF" opacity={0.62} stroke="#FFFFFF" strokeWidth={w * 0.05} />
      <Path d={`M${g.wx + g.ww * 0.2} ${g.wy + g.wh * 0.15} l${g.ww * 0.25} ${g.wh * 0.08} M${g.wx + g.ww * 0.75} ${g.wy + g.wh * 0.45} l${-g.ww * 0.3} ${g.wh * 0.07} M${g.wx + g.ww * 0.3} ${g.wy + g.wh * 0.75} l${g.ww * 0.3} ${g.wh * 0.06}`} stroke="#FFFFFF" strokeWidth={w * 0.05} strokeLinecap="round" />
    </Svg>
  );
}

/** A capsule's place: lift when picked, shake when a pour is refused, the face on top when it is full, the tap area. */
function TubeSpot({ k, sl, up, hidden, glow, shakeAt, onPress, face, faceColor, children }: { k: number; sl: Slot; up: boolean; hidden: boolean; glow: boolean; shakeAt: number; onPress: () => void; face: string | null; faceColor: string; children: React.ReactNode }) {
  const y = useSharedValue(0);
  const x = useSharedValue(0);
  useEffect(() => { y.value = withTiming(up ? -0.4 * sl.w : 0, { duration: 110 }); }, [up]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!shakeAt) return;
    const d = 4 * k;
    x.value = withSequence(withTiming(-d, { duration: 45 }), withTiming(d, { duration: 70 }), withTiming(-d * 0.6, { duration: 60 }), withTiming(0, { duration: 50 }));
  }, [shakeAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { translateX: x.value }] }));
  const fs = sl.w * 0.7;
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: sl.x, top: sl.y, width: sl.w, height: sl.h, opacity: hidden ? 0 : 1 }, st]}>
        {up || glow ? <View style={{ position: 'absolute', left: -3 * k, top: -3 * k, right: -3 * k, bottom: -3 * k, borderRadius: sl.w, backgroundColor: 'rgba(255,214,120,0.35)', boxShadow: `0px 0px ${14 * k}px ${glow ? 'rgba(255,180,0,0.95)' : 'rgba(255,200,90,0.85)'}` }} /> : null}
        {children}
      </Animated.View>
      {face ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: sl.x + sl.w / 2 - fs / 2 - 2, top: sl.y - sl.w * 0.36 - fs / 2 - 2 }}>
          <StampPop size={fs + 4}>
            <View style={{ width: fs + 4, height: fs + 4, borderRadius: fs, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: fs, height: fs, borderRadius: fs, backgroundColor: faceColor, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={FACES[face as keyof typeof FACES]} style={{ width: fs * 0.92, height: fs * 0.92 }} contentFit="contain" transition={0} />
              </View>
            </View>
          </StampPop>
        </View>
      ) : null}
      <Pressable accessibilityRole="button" onPress={onPress} style={{ position: 'absolute', left: sl.x - sl.w * 0.15, top: sl.y - sl.w * 0.5, width: sl.w * 1.3, height: sl.h + sl.w * 0.5 }} />
    </>
  );
}

/** A still capsule for small art (the game's card). */
export function MiniCapsule({ id, w, tube, colors }: { id: string; w: number; tube: Tube; colors: string[] }) {
  return (
    <View style={{ width: w, height: w * 4 }}>
      <Capsule id={id} w={w} h={w * 4} runsKey={runsKeyOf(runsOf(tube))} colors={colors} />
    </View>
  );
}
