import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, type ReactNode } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { CharId } from '@/features/characters/data';

/**
 * The 15 rival special effects, built to match the approved preview (newapp/previews/effects-v1, Yazan 2026-11-27;
 * rebuilt 2026-12-02; made light 2026-12-05/06: every effect is one layer over the board, never a copy of it, and
 * Sprocket, Kit, Bulwark, Cortex, Zenith and Halo got new effects). Each covers the WHOLE board, is the same in every
 * game, and while it plays the board is locked. The ids stay as they were (games read them for what stays behind).
 * Base time 3 s (Yazan 2026-11-28); stars, skins and weapons change it.
 */
export type EffectId =
  | 'visorFog' | 'static' | 'underwater' | 'pixelate' | 'boltRain' | 'cautionTape' | 'groundPound' | 'starryNight'
  | 'snowDrift' | 'clawSlash' | 'mindBlur' | 'disco' | 'freeze' | 'blackout' | 'featherStorm';

export const EFFECT_OF: Record<CharId, EffectId> = {
  bibo: 'visorFog', linky: 'static', bloop: 'underwater', pixel: 'pixelate', sprocket: 'boltRain', kit: 'cautionTape',
  bulwark: 'groundPound', vex: 'starryNight', nimbus: 'snowDrift', ember: 'clawSlash', cortex: 'mindBlur', zenith: 'disco',
  argo: 'freeze', sovereign: 'blackout', halo: 'featherStorm',
};
export const BASE_EFFECT_MS = 3000;

/** The effect playing on a board: which, how long, and when it started (a new `at` restarts it). */
export type BoardEffect = { id: EffectId; ms: number; at: number };
/** Where the tiles are, so effects can sit on them (Vex's stars) or sample them (Pixel). */
export type BoardGrid = { n: number; pad: number; tile: number; gap: number };

const rnd = (seed: number) => {
  let a = seed >>> 0;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
};
const fill = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };

/**
 * A board with its effect. `children` is the board, drawn once; every effect is a layer on top of it (copies of the
 * board made phones lag and one crashed, Yazan 2026-12-05).
 * `colorAt` gives the colour under a point of the board (for Pixel).
 */
export function BoardFx({ fx, S, radius, grid, colorAt, children, unit }: {
  fx: BoardEffect | null; S: number; radius: number; grid: BoardGrid; colorAt: (x: number, y: number) => string; children: ReactNode;
  /** optional: the effects' size unit (default S / 340); a full-screen game keeps the pieces at a phone board's size */
  unit?: number;
}) {
  // Sovereign: the light follows your finger when you move it on the board
  const fx_ = useSharedValue(-1);
  const fy_ = useSharedValue(-1);
  const onTouch = (e: GestureResponderEvent) => { fx_.value = e.nativeEvent.locationX; fy_.value = e.nativeEvent.locationY; };
  useEffect(() => { fx_.value = -1; fy_.value = -1; }, [fx?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!fx) return <View style={{ width: S, height: S }}>{children}</View>;
  const u = unit ?? S / 340;
  const p = { S, u, ms: fx.ms, radius, grid };
  return (
    <View style={{ width: S, height: S }} onTouchStart={fx.id === 'blackout' ? onTouch : undefined} onTouchMove={fx.id === 'blackout' ? onTouch : undefined}>
      {children}
      <View key={fx.at} pointerEvents="none" style={[fill, { borderRadius: radius, overflow: 'hidden' }]}>
        {fx.id === 'visorFog' ? <VisorFog {...p} /> : null}
        {fx.id === 'static' ? <Static {...p} /> : null}
        {fx.id === 'underwater' ? <Underwater {...p} /> : null}
        {fx.id === 'pixelate' ? <Pixelate {...p} colorAt={colorAt} /> : null}
        {fx.id === 'boltRain' ? <BoltRain {...p} /> : null}
        {fx.id === 'cautionTape' ? <CautionTape {...p} /> : null}
        {fx.id === 'groundPound' ? <GroundPound {...p} /> : null}
        {fx.id === 'starryNight' ? <StarryNight {...p} /> : null}
        {fx.id === 'snowDrift' ? <SnowDrift {...p} /> : null}
        {fx.id === 'clawSlash' ? <ClawSlash {...p} /> : null}
        {fx.id === 'mindBlur' ? <MindBlur {...p} /> : null}
        {fx.id === 'disco' ? <Disco {...p} /> : null}
        {fx.id === 'freeze' ? <Freeze {...p} /> : null}
        {fx.id === 'blackout' ? <Blackout {...p} fx={fx_} fy={fy_} /> : null}
        {fx.id === 'featherStorm' ? <FeatherStorm {...p} /> : null}
      </View>
    </View>
  );
}

type FX = { S: number; u: number; ms: number; radius: number; grid: BoardGrid };

const APath = Animated.createAnimatedComponent(Path);

// ---------- small motion helpers ----------

/** 0..1 over `dur`, repeating; `phase` starts it part way (like a negative CSS delay, so the effect starts full). */
function useLoop(dur: number, phase = 0) {
  const p = useSharedValue(phase);
  useEffect(() => {
    p.value = withSequence(
      withTiming(1, { duration: dur * (1 - phase), easing: Easing.linear }),
      withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: dur, easing: Easing.linear })), -1, false),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return p;
}
/** Opacity of a whole layer: in over `inMs`, out over `outMs` at the end of the effect. */
function useFade(ms: number, inMs: number, outMs: number) {
  const o = useSharedValue(inMs > 0 ? 0 : 1);
  useEffect(() => {
    o.value = withSequence(withTiming(1, { duration: inMs }), withDelay(Math.max(0, ms - inMs - outMs), withTiming(0, { duration: outMs })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return useAnimatedStyle(() => ({ opacity: o.value }));
}
/** Something that falls/rises from (x0,y0) to (x1,y1), spinning, on a loop. */
function Fall({ x0, y0, x1, y1, dur, phase, spin = 0, children }: { x0: number; y0: number; x1: number; y1: number; dur: number; phase: number; spin?: number; children: ReactNode }) {
  const p = useLoop(dur, phase);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x0 + (x1 - x0) * p.value }, { translateY: y0 + (y1 - y0) * p.value }, { rotate: `${spin * p.value}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, st]}>{children}</Animated.View>;
}
const cellCenters = (g: BoardGrid) => {
  const out: { x: number; y: number }[] = [];
  for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) out.push({ x: g.pad + c * (g.tile + g.gap) + g.tile / 2, y: g.pad + r * (g.tile + g.gap) + g.tile / 2 });
  return out;
};

// ---------- the 15 effects ----------

/** Bibo: thick fog on the visor; the board can't be seen at all, then it clears in the last 40%. One overlay, two fog clouds drifting
 * (no copies of the board: they made phones lag, Yazan 2026-12-05). */
function VisorFog({ S, ms }: FX) {
  const o = useSharedValue(1);
  useEffect(() => { o.value = withDelay(ms * 0.6, withTiming(0, { duration: ms * 0.4, easing: Easing.in(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  const drift = useLoop(4000);
  const d1 = useAnimatedStyle(() => ({ transform: [{ translateX: Math.sin(drift.value * Math.PI * 2) * S * 0.06 }] }));
  const d2 = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.sin(drift.value * Math.PI * 2) * S * 0.07 }] }));
  const B = S * 1.3;
  return (
    <Animated.View style={[fill, st]}>
      <View style={[fill, { backgroundColor: '#EAF1F6' }]} />
      <Animated.View style={[{ position: 'absolute', left: -S * 0.15, top: -S * 0.15, width: B, height: B }, d1]}>
        <Svg width={B} height={B}>
          <Defs><RadialGradient id="f1" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient></Defs>
          <Ellipse cx={B * 0.32} cy={B * 0.36} rx={B * 0.36} ry={B * 0.28} fill="url(#f1)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: -S * 0.15, top: -S * 0.15, width: B, height: B }, d2]}>
        <Svg width={B} height={B}>
          <Defs><RadialGradient id="f2" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.9} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient></Defs>
          <Ellipse cx={B * 0.66} cy={B * 0.64} rx={B * 0.4} ry={B * 0.3} fill="url(#f2)" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const NOISE = [
  require('../../../assets/fx/noise-0.webp'), require('../../../assets/fx/noise-1.webp'), require('../../../assets/fx/noise-2.webp'),
  require('../../../assets/fx/noise-3.webp'), require('../../../assets/fx/noise-4.webp'), require('../../../assets/fx/noise-5.webp'),
];
/** Linky: TV static; the snow flickers on (0.42 s) and off (0.26 s), so the board shows through in flashes. The 6 noise
 * frames are stacked once and switched on the UI thread (no re-renders, Yazan 2026-12-05). */
function Static({ S, ms }: FX) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withTiming(ms, { duration: ms, easing: Easing.linear }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {NOISE.map((src, i) => <NoiseFrame key={i} i={i} src={src} S={S} t={t} />)}
    </>
  );
}
function NoiseFrame({ i, src, S, t }: { i: number; src: number; S: number; t: SharedValue<number> }) {
  const st = useAnimatedStyle(() => {
    const on = t.value % 680 < 420;
    return { opacity: on && Math.floor(t.value / 60) % NOISE.length === i ? 0.92 : 0 };
  });
  return <Animated.View style={[fill, st]}><Image source={src} style={{ width: S, height: S }} contentFit="fill" transition={0} /></Animated.View>;
}

/** Bloop: the board goes deep underwater: thick blue water you can hardly see through, light ripples sliding across, bubbles rising. All drawn on top of
 * the board (no copies of the board, Yazan 2026-12-05). */
function Underwater({ S, u, ms }: FX) {
  const fade = useFade(ms, 250, 350);
  const t = useLoop(2600);
  const r = rnd(3);
  const bubbles = useMemo(() => Array.from({ length: 10 }, () => ({ x: r() * S * 0.95, z: u * (9 + r() * 16), d: 2200 + r() * 1800, ph: r() })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const W2 = S * 2;
  const wave = (y: number, a: number) => {
    let d = `M0 ${y}`;
    for (let x = 0; x <= W2; x += S / 8) d += ` Q${x + S / 16} ${y - a} ${x + S / 8} ${y}`;
    return d;
  };
  const ripples = useMemo(() => [0.2, 0.42, 0.64, 0.86].map((f, i) => wave(S * f, (i % 2 ? 7 : 5) * u)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -t.value * S }] }));
  return (
    <Animated.View style={[fill, fade]}>
      <LinearGradient colors={['rgba(110,200,238,0.9)', 'rgba(30,110,185,0.94)']} style={fill} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W2, height: S }, slide]}>
        <Svg width={W2} height={S}>
          {ripples.map((d, i) => <Path key={i} d={d} stroke="rgba(255,255,255,0.45)" strokeWidth={3 * u} fill="none" strokeLinecap="round" />)}
        </Svg>
      </Animated.View>
      {bubbles.map((b, i) => (
        <Fall key={i} x0={b.x} y0={S + 20 * u} x1={b.x + 12 * u} y1={S + 20 * u - 480 * u} dur={b.d} phase={b.ph}>
          <View style={{ width: b.z, height: b.z, borderRadius: b.z, borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(170,222,245,0.3)' }}>
            <View style={{ position: 'absolute', left: b.z * 0.2, top: b.z * 0.18, width: b.z * 0.3, height: b.z * 0.3, borderRadius: b.z, backgroundColor: 'rgba(255,255,255,0.75)' }} />
          </View>
        </Fall>
      ))}
    </Animated.View>
  );
}

/** Pixel: the board turns into big pixels. Sampled once when it starts (at most 24 across), so it is light even on a
 * live board (Yazan 2026-12-05). */
function Pixelate({ S, u, ms, colorAt }: FX & { colorAt: (x: number, y: number) => string }) {
  const fade = useFade(ms, 120, 300);
  const b = Math.max(10 * u, S / 24);
  const N = Math.ceil(S / b);
  const rects = useMemo(() => {
    const out: { x: number; y: number; c: string }[] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) out.push({ x: c * b, y: r * b, c: colorAt(Math.min(S - 1, c * b + b / 2), Math.min(S - 1, r * b + b / 2)) });
    return out;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={[fill, fade]}>
      <Svg width={S} height={S}>
        {rects.map((q, i) => <Rect key={i} x={q.x} y={q.y} width={b} height={b} fill={q.c} stroke="rgba(40,20,10,0.12)" strokeWidth={1} />)}
      </Svg>
    </Animated.View>
  );
}

/** Sprocket: a wall of big gears rolls over the board and turns, hiding it, then rolls off. 7 gears, each one view
 * turning on the UI thread. */
const gearPath = (teeth: number) => {
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 ? 40 : 48;
    d += `${i ? 'L' : 'M'}${50 + r * Math.cos(a0)} ${50 + r * Math.sin(a0)} L${50 + r * Math.cos(a1)} ${50 + r * Math.sin(a1)} `;
  }
  return `${d}Z M64 50 A14 14 0 1 0 36 50 A14 14 0 1 0 64 50 Z`;
};
const GEARS = [
  { x: 0.2, y: 0.22, r: 0.36, t: 10, c: '#C9A24A', dir: 1 }, { x: 0.74, y: 0.18, r: 0.32, t: 9, c: '#9AA6AE', dir: -1 },
  { x: 0.5, y: 0.52, r: 0.4, t: 12, c: '#B98A3A', dir: -1 }, { x: 0.12, y: 0.74, r: 0.3, t: 8, c: '#8E9AA3', dir: 1 },
  { x: 0.86, y: 0.62, r: 0.34, t: 10, c: '#D0B060', dir: 1 }, { x: 0.42, y: 0.92, r: 0.3, t: 8, c: '#A7B2BA', dir: 1 },
  { x: 0.82, y: 0.96, r: 0.26, t: 8, c: '#B98A3A', dir: -1 },
];
function BoltRain({ S, ms }: FX) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withSequence(withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }), withDelay(Math.max(0, ms - 800), withTiming(2, { duration: 420, easing: Easing.in(Easing.cubic) })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const spin = useLoop(2600);
  const wall = useAnimatedStyle(() => ({ transform: [{ translateX: p.value <= 1 ? -S * 1.1 * (1 - p.value) : S * 1.1 * (p.value - 1) }] }));
  return (
    <Animated.View style={[fill, wall]}>
      <View style={[fill, { backgroundColor: '#4A3A2E' }]} />
      {GEARS.map((g, i) => <Gear key={i} g={g} S={S} spin={spin} />)}
    </Animated.View>
  );
}
function Gear({ g, S, spin }: { g: (typeof GEARS)[number]; S: number; spin: SharedValue<number> }) {
  const z = g.r * 2 * S;
  const d = useMemo(() => gearPath(g.t), [g.t]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360 * g.dir * (10 / g.t)}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: g.x * S - z / 2, top: g.y * S - z / 2, width: z, height: z }, st]}>
      <Svg width={z} height={z} viewBox="0 0 100 100">
        <Path d={d} fill={g.c} fillRule="evenodd" stroke="#2E2218" strokeWidth={2.5} strokeLinejoin="round" />
        <Circle cx={50} cy={50} r={28} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={3} />
      </Svg>
    </Animated.View>
  );
}

/** Kit: big paint splats slap onto the board one after another and cover it, then fade. */
const SPLAT = 'M50 8 C58 8 60 22 68 20 C78 17 84 8 90 16 C96 24 82 32 86 40 C90 48 99 50 96 60 C93 70 80 64 76 72 C72 80 82 92 72 96 C62 100 58 86 50 88 C42 90 38 100 28 96 C18 92 26 80 22 72 C18 64 4 70 3 60 C2 50 14 48 14 40 C14 32 2 26 9 17 C16 8 24 20 32 19 C40 18 42 8 50 8 Z';
const SPLATS = [
  { x: 0.28, y: 0.3, z: 0.75, c: '#E8574A', rot: 10 }, { x: 0.74, y: 0.26, z: 0.7, c: '#F2B33D', rot: -30 },
  { x: 0.5, y: 0.6, z: 0.85, c: '#3FA7D6', rot: 45 }, { x: 0.22, y: 0.78, z: 0.68, c: '#6CC04A', rot: -15 },
  { x: 0.8, y: 0.78, z: 0.7, c: '#A86CD9', rot: 70 },
];
function CautionTape({ S, ms }: FX) {
  const fade = useFade(ms, 0, 450);
  return (
    <Animated.View style={[fill, fade]}>
      {SPLATS.map((q, i) => <Splat key={i} q={q} S={S} delay={i * 140} />)}
    </Animated.View>
  );
}
function Splat({ q, S, delay }: { q: (typeof SPLATS)[number]; S: number; delay: number }) {
  const sc = useSharedValue(0);
  useEffect(() => { sc.value = withDelay(delay, withSequence(withTiming(1.12, { duration: 110, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 90 }))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const z = q.z * S;
  const st = useAnimatedStyle(() => ({ opacity: sc.value > 0 ? 1 : 0, transform: [{ rotate: `${q.rot}deg` }, { scale: sc.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: q.x * S - z / 2, top: q.y * S - z / 2, width: z, height: z }, st]}>
      <Svg width={z} height={z} viewBox="0 0 100 100">
        <Path d={SPLAT} fill={q.c} />
        <Circle cx={38} cy={36} r={7} fill="rgba(255,255,255,0.35)" />
      </Svg>
    </Animated.View>
  );
}

/** Bulwark: a brick wall builds up row by row over the board, holds, then crumbles away (rows drop and fade). */
function GroundPound({ S, ms }: FX) {
  const rows = 6;
  const h = S / rows;
  const build = 520;
  return (
    <>
      {Array.from({ length: rows }, (_, i) => <BrickRow key={i} i={i} rows={rows} h={h} S={S} inAt={((rows - 1 - i) / rows) * build} outAt={Math.max(build + 200, ms - 600) + (i % 3) * 70} />)}
    </>
  );
}
function BrickRow({ i, h, S, inAt, outAt }: { i: number; rows: number; h: number; S: number; inAt: number; outAt: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withSequence(withDelay(inAt, withTiming(1, { duration: 110, easing: Easing.out(Easing.quad) })), withDelay(Math.max(0, outAt - inAt - 110), withTiming(2, { duration: 380, easing: Easing.in(Easing.quad) })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({
    opacity: p.value <= 1 ? (p.value > 0 ? 1 : 0) : 2 - p.value,
    transform: [{ translateY: p.value <= 1 ? -h * 0.5 * (1 - p.value) : h * 1.5 * (p.value - 1) }, { rotate: `${p.value > 1 ? (i % 2 ? 6 : -6) * (p.value - 1) : 0}deg` }],
  }));
  const bw = S / 4;
  const off = i % 2 ? -bw / 2 : 0;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: i * h, width: S, height: h + 1, backgroundColor: '#E6D7C3' }, st]}>
      <Svg width={S} height={h + 1}>
        {Array.from({ length: 6 }, (_, j) => (
          <Rect key={j} x={off + j * bw + 2} y={2} width={bw - 4} height={h - 3} rx={3} fill={j % 2 ? '#B5573A' : '#C2643F'} stroke="#7E3A24" strokeWidth={1.5} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Vex: night falls in deep purple; a star twinkles on every tile. */
function StarryNight({ S, u, ms, grid }: FX) {
  const fade = useFade(ms, 500, 400);
  const r = rnd(13);
  // at most about 30 stars, spread over the tiles, so it stays smooth on phones
  const stars = useMemo(() => { const all = cellCenters(grid); const step = Math.max(1, Math.ceil(all.length / 30)); return all.filter((_, i) => i % step === 0).map((c) => ({ ...c, d: 1200 + r() * 1400, ph: r() })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const z = 6 * u;
  return (
    <Animated.View style={[fill, fade]}>
      <Svg width={S} height={S} style={{ position: 'absolute' }}>
        <Defs><RadialGradient id="nt" cx="30%" cy="20%" rx="120%" ry="90%" fx="30%" fy="20%"><Stop offset="0" stopColor="#3B2A6E" /><Stop offset="0.7" stopColor="#160E2E" /><Stop offset="1" stopColor="#160E2E" /></RadialGradient></Defs>
        <Rect x={0} y={0} width={S} height={S} fill="url(#nt)" />
      </Svg>
      {stars.map((s, i) => <Twinkle key={i} x={s.x} y={s.y} z={z} d={s.d} ph={s.ph} />)}
    </Animated.View>
  );
}
function Twinkle({ x, y, z, d, ph }: { x: number; y: number; z: number; d: number; ph: number }) {
  const p = useLoop(d, ph);
  const st = useAnimatedStyle(() => {
    const k = 1 - Math.abs(Math.sin(p.value * Math.PI)); // 1 at the ends, 0 half way
    return { opacity: 0.2 + 0.8 * k, transform: [{ scale: 0.5 + 0.5 * k }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: x - z / 2, top: y - z / 2, width: z, height: z, borderRadius: z, backgroundColor: '#F3E9FF', boxShadow: `0px 0px ${z * 1.3}px ${z / 3}px rgba(200,180,255,0.8)` }, st]} />;
}

/** Nimbus: snow pours down and a snow drift rises over the board, holds, then slides away. */
function SnowDrift({ S, u, ms }: FX) {
  const r = rnd(17);
  const flakes = useMemo(() => Array.from({ length: 24 }, () => ({ x: r() * S, z: u * (4 + r() * 7), d: 1600 + r() * 1600, ph: r() })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const p = useSharedValue(0);
  useEffect(() => {
    const e = Easing.inOut(Easing.quad);
    p.value = withSequence(withTiming(1, { duration: ms * 0.62, easing: e }), withDelay(ms * 0.23, withTiming(2, { duration: ms * 0.15, easing: e })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const H = S * 1.2;
  const pile = useAnimatedStyle(() => {
    // risen fully it reaches past the bottom and the top, so no tile shows anywhere (Yazan 2026-12-06)
    const y = p.value <= 1 ? H * (1 - p.value) : H * (p.value - 1);
    return { opacity: p.value <= 1 ? 1 : 1 - 0.4 * (p.value - 1), transform: [{ translateY: y }] };
  });
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: -S * 0.06, height: H }, pile]}>
        <Svg width={S} height={20 * u} viewBox="0 0 100 20" preserveAspectRatio="none" style={{ position: 'absolute', top: -18 * u }}><Path d="M0 12 Q10 4 20 10 T40 9 T60 11 T80 8 T100 11 V20 H0z" fill="#FBFDFF" /></Svg>
        <LinearGradient colors={['#FBFDFF', '#FBFDFF', '#E6F0F8']} locations={[0, 0.14, 1]} style={{ flex: 1 }} />
      </Animated.View>
      {flakes.map((f, i) => (
        <Fall key={i} x0={f.x} y0={-10 * u} x1={f.x - 20 * u} y1={-10 * u + 420 * u} dur={f.d} phase={f.ph}>
          <View style={{ width: f.z, height: f.z, borderRadius: f.z, backgroundColor: '#FFFFFF', boxShadow: `0px 0px ${4 * u}px rgba(120,160,200,0.6)` }} />
        </Fall>
      ))}
    </>
  );
}

/** Ember: three big blade cuts slash through the board: each opens a dark gash with glowing molten edges, then
 * slowly closes and fades. */
const CUTS = [
  { x1: 8, y1: 14, x2: 92, y2: 58, w: 9 }, { x1: 4, y1: 52, x2: 96, y2: 30, w: 8 }, { x1: 14, y1: 92, x2: 88, y2: 60, w: 10 },
];
const cutPath = (c: (typeof CUTS)[number]) => {
  const dx = c.x2 - c.x1, dy = c.y2 - c.y1, L = Math.hypot(dx, dy);
  const nx = -dy / L, ny = dx / L;
  const mx = (c.x1 + c.x2) / 2, my = (c.y1 + c.y2) / 2;
  return `M${c.x1} ${c.y1} Q${mx + nx * c.w} ${my + ny * c.w} ${c.x2} ${c.y2} Q${mx - nx * c.w} ${my - ny * c.w} ${c.x1} ${c.y1} Z`;
};
function ClawSlash({ S, ms }: FX) {
  const fade = useFade(ms, 0, Math.min(1200, ms * 0.4));
  return (
    <Animated.View style={[fill, fade]}>
      {CUTS.map((c, i) => <Cut key={i} c={c} S={S} delay={i * 170} />)}
    </Animated.View>
  );
}
function Cut({ c, S, delay }: { c: (typeof CUTS)[number]; S: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const d = useMemo(() => cutPath(c), [c]);
  const blade = useMemo(() => `M${c.x1} ${c.y1} L${c.x2} ${c.y2}`, [c]);
  const len = Math.hypot(c.x2 - c.x1, c.y2 - c.y1);
  const open = useAnimatedStyle(() => ({ opacity: p.value }));
  const swipe = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value), strokeOpacity: 1 - p.value * 0.6 }));
  return (
    <>
      <Animated.View style={[fill, open]}>
        <Svg width={S} height={S} viewBox="0 0 100 100" preserveAspectRatio="none">
          <Path d={d} fill="#FF8A2A" stroke="#FFD27A" strokeWidth={1.6} />
          <Path d={d} fill="#1A0A04" transform={`translate(${(c.x1 + c.x2) / 2} ${(c.y1 + c.y2) / 2}) scale(1 0.62) translate(${-(c.x1 + c.x2) / 2} ${-(c.y1 + c.y2) / 2})`} />
        </Svg>
      </Animated.View>
      <Svg width={S} height={S} viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute' }}>
        <APath d={blade} stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" strokeDasharray={`${len} ${len}`} animatedProps={swipe} />
      </Svg>
    </>
  );
}

/** Cortex: a big hypnotic spiral spins over the board and hides it. One SVG, turned on the UI thread. */
const spiralPath = () => {
  let d = 'M50 50';
  for (let i = 1; i <= 220; i++) {
    const a = i * 0.12, r = i * 0.34;
    d += ` L${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  }
  return d;
};
function MindBlur({ S, ms }: FX) {
  const fade = useFade(ms, 220, 350);
  const t = useLoop(1600);
  const d = useMemo(spiralPath, []);
  const B = S * 1.5;
  const sw = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * 360}deg` }] }));
  return (
    <Animated.View style={[fill, fade]}>
      <View style={[fill, { backgroundColor: '#F4ECFF' }]} />
      <Animated.View style={[{ position: 'absolute', left: (S - B) / 2, top: (S - B) / 2, width: B, height: B }, sw]}>
        <Svg width={B} height={B} viewBox="0 0 100 100">
          <Path d={d} stroke="#7B4FC8" strokeWidth={5.5} fill="none" strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <View style={{ position: 'absolute', left: S / 2 - S * 0.06, top: S / 2 - S * 0.06, width: S * 0.12, height: S * 0.12, borderRadius: S, backgroundColor: '#7B4FC8' }} />
    </Animated.View>
  );
}

/** Zenith: show time! Red stage curtains swing shut over the board under a spotlight, then open again. */
function Disco({ S, ms }: FX) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withSequence(withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }), withDelay(Math.max(0, ms - 900), withTiming(0, { duration: 480, easing: Easing.in(Easing.cubic) })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: -S * 0.55 * (1 - p.value) }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: S * 0.55 * (1 - p.value) }] }));
  const light = useAnimatedStyle(() => ({ opacity: p.value }));
  const half = S * 0.55;
  const folds = (w: number) => Array.from({ length: 5 }, (_, i) => <Rect key={i} x={(i * w) / 5} y={0} width={w / 10} height={S} fill="rgba(0,0,0,0.16)" />);
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: half, height: S }, left]}>
        <LinearGradient colors={['#C8243A', '#8E1426']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={fill} />
        <Svg width={half} height={S} style={{ position: 'absolute' }}>{folds(half)}</Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', right: 0, top: 0, width: half, height: S }, right]}>
        <LinearGradient colors={['#8E1426', '#C8243A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={fill} />
        <Svg width={half} height={S} style={{ position: 'absolute' }}>{folds(half)}</Svg>
      </Animated.View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: S * 0.1, backgroundColor: '#7A1020', borderBottomWidth: 3, borderColor: '#E7B53C' }} />
      <Animated.View style={[fill, light]}>
        <Svg width={S} height={S}>
          <Defs><RadialGradient id="spot" cx="50%" cy="55%" r="40%"><Stop offset="0" stopColor="#FFF4C8" stopOpacity={0.55} /><Stop offset="1" stopColor="#FFF4C8" stopOpacity={0} /></RadialGradient></Defs>
          <Ellipse cx={S / 2} cy={S * 0.55} rx={S * 0.4} ry={S * 0.42} fill="url(#spot)" />
        </Svg>
      </Animated.View>
    </>
  );
}

/** Argo: the board freezes into one solid block of ice you can't see through; it melts away at the end. */
function Freeze({ S, u, ms }: FX) {
  const fade = useFade(ms, 300, 500);
  return (
    <Animated.View style={[fill, fade]}>
      <LinearGradient colors={['#E4F6FF', '#B5E0F5', '#D6F0FC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={fill} />
      <Svg width={S} height={S} style={{ position: 'absolute' }}>
        <Defs>
          <Pattern id="i1" width={34 * u} height={34 * u} patternUnits="userSpaceOnUse"><Circle cx={34 * u * 0.2} cy={34 * u * 0.25} r={2 * u} fill="rgba(255,255,255,0.9)" /></Pattern>
          <Pattern id="i2" width={26 * u} height={26 * u} patternUnits="userSpaceOnUse"><Circle cx={26 * u * 0.7} cy={26 * u * 0.6} r={1.5 * u} fill="rgba(255,255,255,0.8)" /></Pattern>
        </Defs>
        <Rect x={0} y={0} width={S} height={S} fill="url(#i1)" />
        <Rect x={0} y={0} width={S} height={S} fill="url(#i2)" />
        <Path d={`M${S * 0.08} ${S * 0.3} L${S * 0.3} ${S * 0.08} M${S * 0.08} ${S * 0.42} L${S * 0.42} ${S * 0.08}`} stroke="rgba(255,255,255,0.85)" strokeWidth={5 * u} strokeLinecap="round" />
        <Rect x={3 * u} y={3 * u} width={S - 6 * u} height={S - 6 * u} rx={14 * u} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth={4 * u} />
      </Svg>
    </Animated.View>
  );
}

/** Sovereign: blackout; only a small light is left. It wanders on its own, or follows your finger on the board. */
function Blackout({ S, ms, fx, fy }: FX & { fx: SharedValue<number>; fy: SharedValue<number> }) {
  const fade = useFade(ms, 200, 300);
  const t = useSharedValue(0);
  useEffect(() => { t.value = withTiming(ms / 1000, { duration: ms, easing: Easing.linear }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const B = S * 4;
  const R = S * 0.2;
  const st = useAnimatedStyle(() => {
    const auto = fx.value < 0;
    const x = auto ? S * (0.5 + 0.32 * Math.cos(t.value * 1.3)) : fx.value;
    const y = auto ? S * (0.5 + 0.3 * Math.sin(t.value * 2.1)) : fy.value;
    return { transform: [{ translateX: x - B / 2 }, { translateY: y - B / 2 }] };
  });
  return (
    <Animated.View style={[fill, fade]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, st]}>
        {/* dark everywhere except a hole; the hole's edge goes soft from 60% of its radius (no gradients: they paint
            wrong on some platforms) */}
        <Svg width={B} height={B}>
          <Path d={`M0 0H${B}V${B}H0Z M${B / 2 - R} ${B / 2} a${R} ${R} 0 1 0 ${R * 2} 0 a${R} ${R} 0 1 0 ${-R * 2} 0Z`} fill="#0A0604" fillOpacity={0.97} fillRule="evenodd" />
          {Array.from({ length: 8 }, (_, j) => {
            const w = (R * 0.4) / 8;
            return <Circle key={j} cx={B / 2} cy={B / 2} r={R * 0.6 + w * (j + 0.5)} stroke="#0A0604" strokeOpacity={0.97 * ((j + 0.5) / 8) ** 1.4} strokeWidth={w + 0.5} fill="none" />;
          })}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** Halo: a blinding holy light: a white-gold glare with turning rays floods the board, then dims. */
function FeatherStorm({ S, ms }: FX) {
  const fade = useFade(ms, 250, 600);
  const t = useLoop(6000);
  const B = S * 1.8;
  const rays = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const a0 = (i / 12) * Math.PI * 2, a1 = a0 + Math.PI / 18;
    return `M50 50 L${50 + 70 * Math.cos(a0)} ${50 + 70 * Math.sin(a0)} L${50 + 70 * Math.cos(a1)} ${50 + 70 * Math.sin(a1)} Z`;
  }).join(' '), []);
  const rot = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * 360}deg` }] }));
  return (
    <Animated.View style={[fill, fade]}>
      <View style={[fill, { backgroundColor: '#FFF6DC' }]} />
      <Animated.View style={[{ position: 'absolute', left: (S - B) / 2, top: (S - B) / 2, width: B, height: B }, rot]}>
        <Svg width={B} height={B} viewBox="0 0 100 100"><Path d={rays} fill="#FFE08A" fillOpacity={0.7} /></Svg>
      </Animated.View>
      <Svg width={S} height={S} style={{ position: 'absolute' }}>
        <Defs><RadialGradient id="hl" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} /><Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0.7} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient></Defs>
        <Circle cx={S / 2} cy={S / 2} r={S * 0.5} fill="url(#hl)" />
        <Ellipse cx={S / 2} cy={S * 0.5} rx={S * 0.2} ry={S * 0.06} fill="none" stroke="#E8B93C" strokeWidth={S * 0.022} />
      </Svg>
    </Animated.View>
  );
}
