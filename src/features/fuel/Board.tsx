import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { appear } from '@/theme/motion';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { FACES } from '@/features/characters/faces';
import { CAP, mix, type FuelLevel, type Tube } from './levels';
import { isFull, type Tubes } from './model';

/**
 * Fuel Up board (approved look: fuel capsules v5 + pour motion v2, Yazan 2026-12-02). Cream capsules with brass bands,
 * orange fins and a dark window; the fuel layers are the v1 liquid (soft side shading, a lighter top surface), no
 * shine strip, no tick marks. A full capsule gets its character's face on top. Pouring: the capsule flies so its lip
 * is over the target, tilts, the fuel surface stays level and the TOP colour reaches the lip and pours first.
 */

const BG = '#F6EBD9';
const HULL = '#F7EEE0';
const LINE = '#9C7A5A';
const BAND = '#E8C98F';
const FIN = '#D9774A';
const FIN_LINE = '#9C4E2C';
export const WINDOW = '#2E2140';

export const boardPad = (k: number) => 9 * k;

export type Slot = { x: number; y: number; w: number; h: number };

/** Where each capsule sits on a square board of side S (1 row up to 7 capsules, then 2 rows). */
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

/** Capsule parts, in the capsule's own coordinates (0,0 = its top-left). */
const geo = (w: number, h: number) => {
  const cap = w * 0.3;
  const bot = w * 0.3;
  const wx = w * 0.1;
  const ww = w * 0.8;
  const wy = cap;
  const wh = h - cap - bot;
  const hin = wh * 0.92;
  return { cap, bot, wx, ww, wy, wh, rr: ww * 0.42, hin, L: hin / CAP };
};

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
  let a = 0;
  for (let i = 0; i < p.length; i++) { const P = p[i], Q = p[(i + 1) % p.length]; a += P[0] * Q[1] - Q[0] * P[1]; }
  return Math.abs(a) / 2;
}
function levelFor(poly: Pt[], want: number) {
  let lo = Math.min(...poly.map((p) => p[1])), hi = Math.max(...poly.map((p) => p[1]));
  if (want <= 0) return hi;
  for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (area(clipHalf(poly, (q) => q[1] - m)) > want) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/**
 * One capsule drawn at centre (cx, cy), tilted `ang` degrees, with its fuel. The fuel surface stays flat; the colours
 * keep their order along the capsule (bottom colour at the closed end, top colour toward the lip).
 */
function capsuleParts(id: string, cx: number, cy: number, ang: number, w: number, h: number, runs: Run[], colors: string[], finK = 0.22) {
  const g = geo(w, h);
  const rad = (ang * Math.PI) / 180;
  const co = Math.cos(rad), si = Math.sin(rad);
  const P = (lx: number, ly: number): Pt => { const x = lx - w / 2, y = ly - h / 2; return [cx + x * co - y * si, cy + x * si + y * co]; };
  const tf = `translate(${cx} ${cy}) rotate(${ang}) translate(${-w / 2} ${-h / 2})`;
  const fy = h - g.bot - h * 0.14;
  const fw = w * finK;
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
      <G transform={tf}>
        <Rect x={1.5} y={2.5} width={w} height={h} rx={w * 0.42} fill="#5A3420" opacity={0.12} />
        <Path d={`M2 ${fy} L${-fw} ${h - 2} L2 ${h - g.bot * 0.6} Z`} fill={FIN} stroke={FIN_LINE} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d={`M${w - 2} ${fy} L${w + fw} ${h - 2} L${w - 2} ${h - g.bot * 0.6} Z`} fill={FIN} stroke={FIN_LINE} strokeWidth={1.5} strokeLinejoin="round" />
        <Rect x={0} y={0} width={w} height={h} rx={w * 0.42} fill={HULL} stroke={LINE} strokeWidth={Math.max(1.4, w * 0.045)} />
        <Rect x={g.wx} y={g.wy} width={g.ww} height={g.wh} rx={g.rr} fill={WINDOW} />
      </G>
      {fuel.map((f) => <Path key={f.key} d={f.d} fill={`url(#${id}g${f.c.slice(1)})`} clipPath={`url(#${id}w)`} />)}
      {surface ? <Ellipse cx={cx} cy={surface.y} rx={g.ww / 2} ry={Math.max(2, g.ww * 0.09)} fill={mix(surface.c, 0.35)} clipPath={`url(#${id}w)`} /> : null}
      <G transform={tf}>
        <Rect x={g.wx} y={g.wy} width={g.ww} height={g.wh} rx={g.rr} fill="none" stroke={LINE} strokeWidth={Math.max(1.2, w * 0.036)} />
        <Rect x={w * 0.06} y={g.cap * 0.28} width={w * 0.88} height={g.cap * 0.38} rx={g.cap * 0.19} fill={BAND} stroke={LINE} strokeWidth={Math.max(1, w * 0.028)} />
        <Rect x={w * 0.06} y={h - g.bot * 0.72} width={w * 0.88} height={g.bot * 0.38} rx={g.bot * 0.19} fill={BAND} stroke={LINE} strokeWidth={Math.max(1, w * 0.028)} />
      </G>
    </G>
  );
}

/** A capsule standing in its place (its own small canvas). Redraws only when its fuel changes. */
const Capsule = memo(function Capsule({ id, w, h, runsKey, colors, finK }: { id: string; w: number; h: number; runsKey: string; colors: string[]; finK: number }) {
  const runs: Run[] = runsKey ? runsKey.split(',').map((x) => { const [c, v] = x.split(':'); return { c: Number(c), v: Number(v) }; }) : [];
  const fw = w * finK;
  return (
    <Svg width={w + fw * 2 + 4} height={h + 4} style={{ position: 'absolute', left: -fw - 2, top: -2 }} pointerEvents="none">
      <G transform={`translate(${fw + 2} 2)`}>{capsuleParts(id, w / 2, h / 2, 0, w, h, runs, colors, finK)}</G>
    </Svg>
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
};

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
let boardCount = 0;

export function Board({ k, size, level, tubes, selected, anim, onAnimEnd, glow, shake, locked, onTap }: Props) {
  const S = size;
  const [uid] = useState(() => `fu${++boardCount}`);
  const slots = layoutTubes(S, tubes.length, k);
  const w = slots[0]?.w ?? 40;
  const finK = Math.min(0.22, ((slots[1]?.x ?? S) - (slots[0]?.x ?? 0) - w) / w / 2 + 0.06);
  // pour animation: one frame per screen refresh while a pour plays
  const [now, setNow] = useState(0);
  const raf = useRef<number | null>(null);
  const endRef = useRef(onAnimEnd);
  endRef.current = onAnimEnd;
  useEffect(() => {
    if (!anim) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t - anim.at >= anim.ms) { raf.current = null; endRef.current(); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current !== null) cancelAnimationFrame(raf.current); };
  }, [anim]);

  const p = anim ? clamp((Math.max(now, anim.at) - anim.at) / anim.ms) : 0;
  // fuel in every capsule this frame (during a pour: part layers moving from a to b)
  const pp = anim ? clamp((p - 0.25) / 0.45) : 0;
  const runsNow: Run[][] = (anim ? anim.before : tubes).map((t) => runsOf(t));
  if (anim) {
    const ra = runsNow[anim.a];
    ra[ra.length - 1].v -= anim.m * pp;
    if (ra[ra.length - 1].v <= 1e-3) ra.pop();
    const rb = runsNow[anim.b];
    if (pp > 0) { const top = rb[rb.length - 1]; if (top && top.c === anim.c) top.v += anim.m * pp; else rb.push({ c: anim.c, v: anim.m * pp }); }
  }
  const shown = anim && p >= 1 ? anim.after : tubes;

  return (
    <View style={{ width: S, height: S, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: 9 * k, boxShadow: `0px ${4 * k}px ${14 * k}px rgba(90,52,32,0.14)` }}>
      <View style={{ position: 'absolute', left: 9 * k, top: 9 * k, right: 9 * k, bottom: 9 * k, borderRadius: 14 * k, backgroundColor: BG }} />
      {slots.map((sl, i) => {
        const moving = anim && anim.a === i && p < 1;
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
            <Capsule id={`${uid}t${i}`} w={sl.w} h={sl.h} runsKey={runsKeyOf(runsNow[i])} colors={level.colors} finK={finK} />
          </TubeSpot>
        );
      })}
      {anim && p < 1 ? <Flying uid={uid} k={k} S={S} slots={slots} anim={anim} p={p} runs={runsNow[anim.a]} colors={level.colors} finK={finK} lifted={-0.4 * w} /> : null}
    </View>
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
        <Animated.View entering={appear()} pointerEvents="none" style={{ position: 'absolute', left: sl.x + sl.w / 2 - fs / 2 - 2, top: sl.y - sl.w * 0.36 - fs / 2 - 2, width: fs + 4, height: fs + 4, borderRadius: fs, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: fs, height: fs, borderRadius: fs, backgroundColor: mix(faceColor, 0.55), alignItems: 'center', justifyContent: 'center' }}>
            <Image source={FACES[face as keyof typeof FACES]} style={{ width: fs * 0.92, height: fs * 0.92 }} contentFit="contain" transition={0} />
          </View>
        </Animated.View>
      ) : null}
      <Pressable accessibilityRole="button" onPress={onPress} style={{ position: 'absolute', left: sl.x - sl.w * 0.15, top: sl.y - sl.w * 0.5, width: sl.w * 1.3, height: sl.h + sl.w * 0.5 }} />
    </>
  );
}

/** The capsule that is pouring: flies over the target, tilts, pours, flies back. Drawn over the whole board. */
function Flying({ uid, k, S, slots, anim, p, runs, colors, finK, lifted }: { uid: string; k: number; S: number; slots: Slot[]; anim: PourAnim; p: number; runs: Run[]; colors: string[]; finK: number; lifted: number }) {
  const sa = slots[anim.a], sb = slots[anim.b];
  const { w, h } = sa;
  const g = geo(w, h);
  const home = { cx: sa.x + w / 2, cy: sa.y + h / 2 + lifted };
  const tcx = sb.x + sb.w / 2;
  // the capsule leans toward the side with more room
  const dir = tcx < S / 2 ? -1 : 1;
  const vb = anim.before[anim.a].length;
  const remain = anim.after[anim.a].length;
  const a0 = Math.min(124, 102 + (CAP - vb) * 6);
  const ang0 = dir * a0;
  const angP = dir * Math.min(134, a0 + (vb - remain) * 5);
  const LX = dir * g.ww * 0.4, LY = -h / 2;
  const target = (deg: number) => {
    const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const mx = tcx, my = sb.y - sb.w * 0.32;
    return { cx: mx - (LX * c - LY * s), cy: my - (LX * s + LY * c) };
  };
  let ang = 0, cx = home.cx, cy = home.cy;
  if (p < 0.25) { const q = ease(p / 0.25); ang = ang0 * q; const T = target(ang0); cx = lerp(home.cx, T.cx, q); cy = lerp(home.cy, T.cy, q); }
  else if (p < 0.7) { const q = (p - 0.25) / 0.45; ang = lerp(ang0, angP, ease(q)); const T = target(ang); cx = T.cx; cy = T.cy; }
  else { const q = ease((p - 0.7) / 0.3); const T = target(angP); ang = angP * (1 - q); cx = lerp(T.cx, home.cx, q); cy = lerp(T.cy, sa.y + h / 2, q); }
  // the stream from the lip down to the fuel in the target
  let stream: React.ReactNode = null;
  if (p > 0.25 && p < 0.72) {
    const q = (p - 0.25) / 0.47;
    const r = (ang * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const mx = cx + (LX * c - LY * s), my = cy + (LX * s + LY * c);
    const gb = geo(sb.w, sb.h);
    const filled = anim.before[anim.b].length + anim.m * clamp(q);
    const lvB = sb.y + gb.wy + gb.wh - filled * gb.L;
    const sw = Math.max(0.5, g.ww * 0.26 * (q < 0.08 ? q / 0.08 : q > 0.92 ? (1 - q) / 0.08 : 1));
    const top = q > 0.9 ? lerp(my, lvB, (q - 0.9) / 0.1) : my;
    const bot = q < 0.12 ? lerp(my, lvB, q / 0.12) : lvB;
    stream = (
      <>
        <Path d={`M${mx} ${top} Q${tcx} ${top} ${tcx} ${Math.min(top + 6 * k, bot)} L${tcx} ${bot}`} stroke={colors[anim.c]} strokeWidth={sw} strokeLinecap="round" fill="none" />
        <Ellipse cx={tcx} cy={lvB} rx={gb.ww * 0.3} ry={2 * k} fill={mix(colors[anim.c], 0.3)} opacity={0.8} />
      </>
    );
  }
  return (
    <Svg width={S} height={S} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} pointerEvents="none">
      {stream}
      {capsuleParts(`${uid}fly`, cx, cy, ang, w, h, runs, colors, finK)}
    </Svg>
  );
}

/** A still capsule for small art (the game's card). */
export function MiniCapsule({ id, w, tube, colors }: { id: string; w: number; tube: Tube; colors: string[] }) {
  return (
    <View style={{ width: w, height: w * 4 }}>
      <Capsule id={id} w={w} h={w * 4} runsKey={runsKeyOf(runsOf(tube))} colors={colors} finK={0.22} />
    </View>
  );
}
