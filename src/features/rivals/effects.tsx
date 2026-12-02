import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { CharId } from '@/features/characters/data';

/**
 * The 15 rival special effects, built to match the approved preview (newapp/previews/effects-v1, Yazan 2026-11-27;
 * rebuilt 2026-12-02 after Yazan saw the app versions had drifted). Each covers the WHOLE board, is the same in every
 * game, and while it plays the board is locked. Some act on the board itself (Bulwark splits it in 4, Bloop waves it,
 * Cortex blurs it, Pixel pixelates it), so a game passes its board as `children` of BoardFx, not under an overlay.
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
 * A board with its effect. `children` is the board; effects that change the board itself draw copies of it (never
 * touchable). `colorAt` gives the colour under a point of the board (for Pixel).
 */
export function BoardFx({ fx, S, radius, grid, colorAt, children, copy, unit }: {
  fx: BoardEffect | null; S: number; radius: number; grid: BoardGrid; colorAt: (x: number, y: number) => string; children: ReactNode;
  /** optional: what the board's copies draw instead of the board itself (Meteor Slash: a light copy of its field) */
  copy?: ReactNode;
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
  const p = { S, u, ms: fx.ms, radius, grid, board: copy ?? children };
  const onBoard = fx.id === 'groundPound' || fx.id === 'underwater' || fx.id === 'mindBlur';
  return (
    <View style={{ width: S, height: S }} onTouchStart={fx.id === 'blackout' ? onTouch : undefined} onTouchMove={fx.id === 'blackout' ? onTouch : undefined}>
      <View style={onBoard ? { opacity: 0 } : undefined}>{children}</View>
      <View key={fx.at} pointerEvents="none" style={onBoard ? fill : [fill, { borderRadius: radius, overflow: 'hidden' }]}>
        {fx.id === 'visorFog' ? <VisorFog {...p} /> : null}
        {fx.id === 'static' ? <Static {...p} /> : null}
        {fx.id === 'underwater' ? <Underwater {...p} /> : null}
        {fx.id === 'pixelate' ? <Pixelate {...p} colorAt={colorAt} live={!!copy} /> : null}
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

type FX = { S: number; u: number; ms: number; radius: number; grid: BoardGrid; board: ReactNode };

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
/** A copy of the board, never touchable. */
function Copy({ board, style, S }: { board: ReactNode; style?: object; S: number }) {
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: S, height: S }, style]}>{board}</Animated.View>;
}
const cellCenters = (g: BoardGrid) => {
  const out: { x: number; y: number }[] = [];
  for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) out.push({ x: g.pad + c * (g.tile + g.gap) + g.tile / 2, y: g.pad + r * (g.tile + g.gap) + g.tile / 2 });
  return out;
};

// ---------- the 15 effects ----------

/** Bibo: thick fog on the visor; it blurs the board and slowly clears. */
function VisorFog({ S, ms, board }: FX) {
  const o = useSharedValue(1);
  useEffect(() => { o.value = withDelay(300, withTiming(0, { duration: Math.max(600, ms - 300), easing: Easing.in(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  const B = S * 1.2;
  return (
    <Animated.View style={[fill, st]}>
      <Ghosts board={board} S={S} r={S * 0.014} />
      <Svg width={B} height={B} style={{ position: 'absolute', left: -S * 0.1, top: -S * 0.1 }}>
        <Defs>
          <RadialGradient id="fb" cx="50%" cy="50%" rx="60%" ry="50%"><Stop offset="0" stopColor="#F0F6FA" stopOpacity={0.85} /><Stop offset="1" stopColor="#F0F6FA" stopOpacity={0.55} /></RadialGradient>
          <RadialGradient id="f1" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} /><Stop offset="0.7" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient>
          <RadialGradient id="f2" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.92} /><Stop offset="0.7" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={B} height={B} fill="url(#fb)" />
        <Ellipse cx={B * 0.3} cy={B * 0.35} rx={B * 0.4} ry={B * 0.3} fill="url(#f1)" />
        <Ellipse cx={B * 0.7} cy={B * 0.6} rx={B * 0.45} ry={B * 0.35} fill="url(#f2)" />
      </Svg>
    </Animated.View>
  );
}

/** A blurred look of the board: copies in a small ring (no blur filter on phones). */
function Ghosts({ board, S, r }: { board: ReactNode; S: number; r: number }) {
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return <Copy key={i} board={board} S={S} style={{ opacity: 0.36, transform: [{ translateX: Math.cos(a) * r }, { translateY: Math.sin(a) * r }] }} />;
      })}
    </>
  );
}

const NOISE = [
  require('../../../assets/fx/noise-0.webp'), require('../../../assets/fx/noise-1.webp'), require('../../../assets/fx/noise-2.webp'),
  require('../../../assets/fx/noise-3.webp'), require('../../../assets/fx/noise-4.webp'), require('../../../assets/fx/noise-5.webp'),
];
/** Linky: TV static; the snow flickers on (0.42 s) and off (0.26 s), so the board shows through in flashes. */
function Static({ S }: FX) {
  const [f, setF] = useState(0);
  const [on, setOn] = useState(true);
  useEffect(() => {
    const a = setInterval(() => setF((x) => (x + 1) % NOISE.length), 50);
    let t: ReturnType<typeof setTimeout>;
    const flip = (v: boolean) => { setOn(v); t = setTimeout(() => flip(!v), v ? 420 : 260); };
    flip(true);
    return () => { clearInterval(a); clearTimeout(t); };
  }, []);
  return <Image source={NOISE[f]} style={{ width: S, height: S, opacity: on ? 0.92 : 0 }} contentFit="fill" transition={0} />;
}

/** Bloop: the board goes underwater: it wobbles like seen through water, a blue tint, bubbles rise. */
function Underwater({ S, u, board, radius }: FX) {
  const t = useLoop(1400);
  const strips = 5;
  const h = S / strips;
  const r = rnd(3);
  const bubbles = useMemo(() => Array.from({ length: 14 }, () => ({ x: r() * S * 0.95, z: u * (8 + r() * 16), d: 2000 + r() * 2000, ph: r() })), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {Array.from({ length: strips }, (_, i) => <Strip key={i} i={i} h={h} S={S} u={u} t={t} board={board} />)}
      <View style={[fill, { borderRadius: radius, overflow: 'hidden' }]}>
        <View style={[fill, { backgroundColor: 'rgba(60,160,210,0.22)' }]} />
        {bubbles.map((b, i) => (
          <Fall key={i} x0={b.x} y0={S + 20 * u} x1={b.x + 12 * u} y1={S + 20 * u - 480 * u} dur={b.d} phase={b.ph}>
            <View style={{ width: b.z, height: b.z, borderRadius: b.z, borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(170,222,245,0.3)' }}>
              <View style={{ position: 'absolute', left: b.z * 0.2, top: b.z * 0.18, width: b.z * 0.3, height: b.z * 0.3, borderRadius: b.z, backgroundColor: 'rgba(255,255,255,0.75)' }} />
            </View>
          </Fall>
        ))}
      </View>
    </>
  );
}
function Strip({ i, h, S, u, t, board }: { i: number; h: number; S: number; u: number; t: SharedValue<number>; board: ReactNode }) {
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: Math.sin(t.value * Math.PI * 2 + i * 0.9) * 7 * u }, { translateY: Math.cos(t.value * Math.PI * 2 + i * 1.3) * 2 * u }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: i * h, width: S, height: h + 1, overflow: 'hidden' }, st]}>
      <View style={{ position: 'absolute', left: 0, top: -i * h, width: S, height: S }}>{board}</View>
    </Animated.View>
  );
}

/** Pixel: the board itself turns into big pixels. A live board (Meteor Slash) is sampled again 6 times a second, so
 * the meteors move on as blocks. */
function Pixelate({ S, u, colorAt, live }: FX & { colorAt: (x: number, y: number) => string; live?: boolean }) {
  // at most about 34 pixels across (26 on a live board), so a big (full-screen) field stays light
  const b = Math.max(11 * u, S / (live ? 26 : 34));
  const N = Math.ceil(S / b);
  const sample = () => {
    const out: { x: number; y: number; c: string }[] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) out.push({ x: c * b, y: r * b, c: colorAt(Math.min(S - 1, c * b + b / 2), Math.min(S - 1, r * b + b / 2)) });
    return out;
  };
  const [rects, setRects] = useState(sample);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setRects(sample()), 160);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Svg width={S} height={S}>
      {rects.map((q, i) => <Rect key={i} x={q.x} y={q.y} width={b + 0.6} height={b + 0.6} fill={q.c} />)}
    </Svg>
  );
}

/** Sprocket: nuts, bolts and springs pour in and pile up to the top, then get swept off to the side. */
function BoltRain({ S, ms }: FX) {
  const r = rnd(7);
  // 100 parts fill the board (the preview had 150; fewer keeps older phones smooth)
  const N = 100;
  const items = useMemo(() => Array.from({ length: N }, (_, k) => {
    const z = S * (0.09 + r() * 0.06);
    const lvl = k / N;
    return { z, x: r() * (S - z), fy: S * (1 - lvl) - z * 0.9 + (r() - 0.5) * z * 0.6, kind: Math.floor(r() * 5), delay: lvl * 1700 + r() * 120, r1: (r() * 2 - 1) * 300, r2: (r() * 2 - 1) * 300 };
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const sweep = useSharedValue(0);
  useEffect(() => { sweep.value = withDelay(Math.max(0, ms - 500), withTiming(1, { duration: 450, easing: Easing.in(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 1 - sweep.value, transform: [{ translateX: sweep.value * S * 1.1 }] }));
  return (
    <Animated.View style={[fill, st]}>
      {items.map((it, i) => <Part key={i} {...it} />)}
    </Animated.View>
  );
}
function Part({ z, x, fy, kind, delay, r1, r2 }: { z: number; x: number; fy: number; kind: number; delay: number; r1: number; r2: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: 420, easing: Easing.bezier(0.5, 0, 1, 1) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => {
    const a = Math.min(1, p.value / 0.85);
    const b = p.value > 0.85 ? (p.value - 0.85) / 0.15 : 0;
    const y = -z - 20 + (fy + z + 20) * a - 6 * b;
    return { opacity: p.value > 0 ? 1 : 0, transform: [{ translateX: x }, { translateY: y }, { rotate: `${r1 * a + (r2 - r1) * b}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: z, height: z }, st]}>
      <Svg width={z} height={z} viewBox="0 0 24 24">
        {kind < 2 ? (
          <><Path d="M12 2l8.7 5v10L12 22l-8.7-5V7z" fill="#B8C2CA" stroke="#4E5A63" strokeWidth={1.6} /><Circle cx={12} cy={12} r={4} fill="#6E7B84" stroke="#4E5A63" strokeWidth={1.4} /></>
        ) : kind < 4 ? (
          <><Rect x={5} y={2} width={14} height={6} rx={1.5} fill="#D9A441" stroke="#6B4A1E" strokeWidth={1.4} /><Rect x={9} y={8} width={6} height={14} rx={1} fill="#C9CFD4" stroke="#4E5A63" strokeWidth={1.4} /><Path d="M9 11h6M9 14h6M9 17h6" stroke="#4E5A63" strokeWidth={1} /></>
        ) : (
          <Path d="M6 3h12M6 21h12M7 3c10 2 10 4 0 6s10 4 0 6 10 4 0 6" fill="none" stroke="#E0B252" strokeWidth={2} strokeLinecap="round" />
        )}
      </Svg>
    </Animated.View>
  );
}

/** Kit: two long strips of caution tape slap across the board in an X, then get torn off. */
function CautionTape({ S, u, ms }: FX) {
  return (
    <>
      <Tape S={S} u={u} ms={ms} angle={-38} delay={0} />
      <Tape S={S} u={u} ms={ms} angle={38} delay={180} />
    </>
  );
}
function Tape({ S, u, ms, angle, delay }: { S: number; u: number; ms: number; angle: number; delay: number }) {
  const w = S * 1.5;
  const h = S * 0.15;
  const sc = useSharedValue(0);
  const off = useSharedValue(0);
  useEffect(() => {
    sc.value = withDelay(delay, withSequence(withTiming(1.05, { duration: 196, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 84 })));
    off.value = withDelay(Math.max(0, ms - 600 + delay / 2), withTiming(1, { duration: 450 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({
    opacity: 1 - off.value,
    transform: [{ translateX: off.value * w * 0.4 }, { translateY: -off.value * h * 1.6 }, { rotate: `${angle}deg` }, { scaleX: sc.value }, { scale: 1 - off.value * 0.4 }],
  }));
  const s = 18 * u;
  return (
    <Animated.View style={[{ position: 'absolute', left: (S - w) / 2, top: (S - h) / 2, width: w, height: h, overflow: 'hidden', backgroundColor: '#F6C33B', borderTopWidth: 4 * u, borderBottomWidth: 4 * u, borderColor: '#2B2118', boxShadow: `0px ${6 * u}px ${12 * u}px rgba(0,0,0,0.3)` }, st]}>
      <Svg width={w} height={h}>
        {Array.from({ length: Math.ceil((w + h) / (s * 2 * Math.SQRT2)) + 2 }, (_, i) => {
          const x = i * s * 2 * Math.SQRT2 - h;
          return <Path key={i} d={`M${x} 0 l${h} ${h} h${s * Math.SQRT2} l${-h} ${-h} z`} fill="#2B2118" />;
        })}
      </Svg>
    </Animated.View>
  );
}

/** Bulwark: a ground pound; the board jolts, then cracks into 4 pieces that jump apart, tilt, and snap back. */
function GroundPound({ S, ms, board }: FX) {
  const r = rnd(11);
  const quads = useMemo(() => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => ({ dx, dy, rot: (r() * 10 + 6) * dx * dy })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const jolt = useSharedValue(0);
  const split = useSharedValue(0);
  useEffect(() => {
    jolt.value = withSequence(withTiming(1, { duration: 90 }), withTiming(0, { duration: 90 }));
    const D = Math.max(800, ms - 250);
    const ease = Easing.bezier(0.3, 1.4, 0.5, 1);
    split.value = withDelay(180, withSequence(withTiming(1, { duration: D * 0.12, easing: ease }), withDelay(D * 0.7, withTiming(0, { duration: D * 0.18, easing: ease }))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{quads.map((q, i) => <Quad key={i} q={q} S={S} board={board} jolt={jolt} split={split} />)}</>;
}
function Quad({ q, S, board, jolt, split }: { q: { dx: number; dy: number; rot: number }; S: number; board: ReactNode; jolt: SharedValue<number>; split: SharedValue<number> }) {
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: q.dx * 0.09 * S * split.value }, { translateY: (q.dy * 0.09 + 0.06) * S * split.value + jolt.value * 10 * (S / 340) }, { rotate: `${q.rot * split.value}deg` }] }));
  const x = q.dx < 0 ? 0 : S / 2;
  const y = q.dy < 0 ? 0 : S / 2;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: S, height: S }, st]}>
      <View style={{ position: 'absolute', left: x, top: y, width: S / 2, height: S / 2, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: -x, top: -y, width: S, height: S }}>{board}</View>
      </View>
    </Animated.View>
  );
}

/** Vex: night falls in deep purple; a star twinkles on every tile. */
function StarryNight({ S, u, ms, grid }: FX) {
  const fade = useFade(ms, 500, 400);
  const r = rnd(13);
  // one star per tile; on big boards (over 10x10) every other tile, so it stays smooth on older phones
  const stars = useMemo(() => cellCenters(grid).filter((_, i) => grid.n <= 10 || (Math.floor(i / grid.n) + (i % grid.n)) % 2 === 0).map((c) => ({ ...c, d: 1200 + r() * 1400, ph: r() })), []); // eslint-disable-line react-hooks/exhaustive-deps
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
  const flakes = useMemo(() => Array.from({ length: 60 }, () => ({ x: r() * S, z: u * (3 + r() * 6), d: 1600 + r() * 1600, ph: r() })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const p = useSharedValue(0);
  useEffect(() => {
    const e = Easing.inOut(Easing.quad);
    p.value = withSequence(withTiming(1, { duration: ms * 0.62, easing: e }), withDelay(ms * 0.23, withTiming(2, { duration: ms * 0.15, easing: e })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const H = S * 1.08;
  const pile = useAnimatedStyle(() => {
    const y = p.value <= 1 ? H * (1 - p.value) - H * 0.04 * p.value : -H * 0.04 + (H * 1.04) * (p.value - 1);
    return { opacity: p.value <= 1 ? 1 : 1 - 0.4 * (p.value - 1), transform: [{ translateY: y }] };
  });
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H }, pile]}>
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

const APath = Animated.createAnimatedComponent(Path);
const CLAWS = ['M22 8 C40 32 58 60 74 90', 'M40 6 C58 30 74 56 90 82', 'M8 24 C26 46 42 72 56 94', 'M78 8 C60 32 42 60 26 90', 'M60 6 C42 30 26 56 10 82', 'M92 24 C74 46 58 72 44 94'];
/** Length of "Mx y C a b c d e f" (sampled). */
const cubicLen = (d: string) => {
  const v = d.replace(/[MC]/g, ' ').trim().split(/\s+/).map(Number);
  let L = 0;
  let [px, py] = [v[0], v[1]];
  for (let i = 1; i <= 40; i++) {
    const t = i / 40, m = 1 - t;
    const x = m * m * m * v[0] + 3 * m * m * t * v[2] + 3 * m * t * t * v[4] + t * t * t * v[6];
    const y = m * m * m * v[1] + 3 * m * m * t * v[3] + 3 * m * t * t * v[5] + t * t * t * v[7];
    L += Math.hypot(x - px, y - py);
    [px, py] = [x, y];
  }
  return L;
};
/** Ember: two swipes of claws rip three dark, glowing gashes each across the board; they fade slowly. */
function ClawSlash({ S, ms }: FX) {
  const o = useSharedValue(1);
  useEffect(() => { o.value = withDelay(1600, withTiming(0, { duration: Math.max(400, ms - 1600), easing: Easing.in(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[fill, st]}>
      <Svg width={S} height={S} viewBox="0 0 100 100" preserveAspectRatio="none">
        {CLAWS.map((d, i) => <Claw key={i} d={d} delay={i * 90 + (i > 2 ? 260 : 0)} />)}
      </Svg>
    </Animated.View>
  );
}
function Claw({ d, delay }: { d: string; delay: number }) {
  const L = useMemo(() => cubicLen(d), [d]);
  const p = useSharedValue(L);
  useEffect(() => { p.value = withDelay(delay, withTiming(0, { duration: 180, easing: Easing.out(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const props = useAnimatedProps(() => ({ strokeDashoffset: p.value }));
  return (
    <G strokeLinecap="round" fill="none">
      <APath d={d} stroke="rgba(255,120,40,0.55)" strokeWidth={10} strokeDasharray={`${L} ${L}`} animatedProps={props} />
      <APath d={d} stroke="#2A1208" strokeWidth={6} strokeDasharray={`${L} ${L}`} animatedProps={props} />
    </G>
  );
}

/** Cortex: the whole board goes out of focus. */
function MindBlur({ S, u, board, ms }: FX) {
  const fade = useFade(ms, 220, 300);
  return (
    <>
      <Copy board={board} S={S} style={{ opacity: 0.35 }} />
      <Animated.View style={[fill, fade]}><Ghosts board={board} S={S} r={4.5 * u} /></Animated.View>
    </>
  );
}

const DISCO = ['#ff3b6b', '#ffd23b', '#3bff9d', '#3bb8ff', '#b03bff', '#ff3b6b'];
const mixHex = (a: string, b: string, t: number) => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)).join(',')})`;
};
/** Zenith: a spinning rainbow disco light floods the board with a white strobe. */
function Disco({ S, ms }: FX) {
  const fade = useFade(ms, 200, 300);
  const spin = useLoop(2200);
  const spinSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const [flash, setFlash] = useState(false);
  useEffect(() => { const id = setInterval(() => setFlash((f) => !f), 225); return () => clearInterval(id); }, []);
  const B = S * 2.2;
  const wedges = useMemo(() => Array.from({ length: 72 }, (_, i) => {
    const a0 = (i / 72) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1.15) / 72) * Math.PI * 2 - Math.PI / 2;
    const seg = (i / 72) * 5, k = Math.floor(seg);
    const R = B * 0.75, c = B / 2;
    return { d: `M${c} ${c} L${c + R * Math.cos(a0)} ${c + R * Math.sin(a0)} L${c + R * Math.cos(a1)} ${c + R * Math.sin(a1)} Z`, col: mixHex(DISCO[k], DISCO[k + 1], seg - k) };
  }), [B]);
  return (
    <Animated.View style={[fill, fade]}>
      <Animated.View style={[{ position: 'absolute', left: -S * 0.6, top: -S * 0.6, width: B, height: B, opacity: 0.55 }, spinSt]}>
        <Svg width={B} height={B}>{wedges.map((w, i) => <Path key={i} d={w.d} fill={w.col} />)}</Svg>
      </Animated.View>
      <View style={[fill, { backgroundColor: '#FFFFFF', opacity: flash ? 0.35 : 0 }]} />
    </Animated.View>
  );
}

/** Argo: the board freezes solid under ice; at the end the ice cracks and shatters. */
function Freeze({ S, u, ms }: FX) {
  const p = useSharedValue(0);
  const crack = useSharedValue(0);
  const shatter = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, { duration: 300 });
    crack.value = withDelay(Math.max(300, ms - 900), withTiming(1, { duration: 200 }));
    shatter.value = withDelay(Math.max(500, ms - 450), withTiming(1, { duration: 350 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: p.value * (1 - shatter.value), transform: [{ scale: 1.06 - 0.06 * p.value + 0.08 * shatter.value }] }));
  const cs = useAnimatedStyle(() => ({ opacity: crack.value }));
  return (
    <Animated.View style={[fill, st]}>
      <LinearGradient colors={['rgba(220,244,255,0.86)', 'rgba(170,220,245,0.78)', 'rgba(225,247,255,0.88)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={fill} />
      <Svg width={S} height={S} style={{ position: 'absolute' }}>
        <Defs>
          <Pattern id="i1" width={34 * u} height={34 * u} patternUnits="userSpaceOnUse"><Circle cx={34 * u * 0.2} cy={34 * u * 0.25} r={2 * u} fill="rgba(255,255,255,0.9)" /></Pattern>
          <Pattern id="i2" width={26 * u} height={26 * u} patternUnits="userSpaceOnUse"><Circle cx={26 * u * 0.7} cy={26 * u * 0.6} r={1.5 * u} fill="rgba(255,255,255,0.8)" /></Pattern>
        </Defs>
        <Rect x={0} y={0} width={S} height={S} fill="url(#i1)" />
        <Rect x={0} y={0} width={S} height={S} fill="url(#i2)" />
      </Svg>
      <Animated.View style={[fill, cs]}>
        <Svg width={S} height={S} viewBox="0 0 100 100" preserveAspectRatio="none">
          <Path d="M50 48 L30 10 M50 48 L88 22 M50 48 L80 90 M50 48 L14 70 M50 48 L52 96 M30 10 L18 4 M88 22 L96 30 M14 70 L4 62" stroke="#FFFFFF" strokeWidth={0.9} fill="none" />
        </Svg>
      </Animated.View>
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

/** Halo: a storm of white feathers tumbles down over the whole board. */
function FeatherStorm({ S, u, ms }: FX) {
  const fade = useFade(ms, 0, 800);
  const r = rnd(29);
  const f = useMemo(() => Array.from({ length: 70 }, () => ({ x: (r() * 1.04 - 0.04) * S, z: u * (20 + r() * 24), d: 1600 + r() * 1800, ph: r(), rot: (r() * 2 - 1) * 220, dx: (r() * 2 - 1) * 60 * u })), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={[fill, fade]}>
      {f.map((x, i) => (
        <Fall key={i} x0={x.x} y0={-0.14 * S} x1={x.x + x.dx} y1={-0.14 * S + 460 * u} dur={x.d} phase={x.ph} spin={x.rot}>
          <Svg width={x.z} height={x.z * 2} viewBox="0 0 20 40">
            <Path d="M10 1C16 8 17 22 10 39 3 22 4 8 10 1z" fill="#FFFDF8" stroke="#E8D9C4" strokeWidth={1} />
            <Path d="M10 4V38" stroke="#E2CDB0" strokeWidth={1} />
          </Svg>
        </Fall>
      ))}
    </Animated.View>
  );
}
