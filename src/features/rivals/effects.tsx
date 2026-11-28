import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Polygon, Rect } from 'react-native-svg';
import type { CharId } from '@/features/characters/data';

/**
 * The 15 rival special effects (approved preview v4, Yazan 2026-11-27). Each covers the WHOLE board, is the same in
 * every game, and while it plays the board is locked: you may see through some of them, but you can never solve
 * (Argo's ice cannot be seen through at all). Base time 3 s (Yazan 2026-11-28); stars, skins and weapons change it.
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

const rnd = (seed: number) => {
  let a = seed >>> 0;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
};

/** Fades the whole effect in and out around its time on the board. */
function Shell({ ms, children, bg }: { ms: number; children?: ReactNode; bg?: string }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withSequence(withTiming(1, { duration: 260 }), withDelay(Math.max(0, ms - 560), withTiming(0, { duration: 300 })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: bg, overflow: 'hidden' }, st]}>{children}</Animated.View>;
}

/** A thing that loops from one spot to another (falling, rising, drifting). */
function Drift({ x0, y0, x1, y1, dur, delay, spin = 0, children }: { x0: number; y0: number; x1: number; y1: number; dur: number; delay: number; spin?: number; children: ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withRepeat(withTiming(1, { duration: dur, easing: Easing.linear }), -1, false)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x0 + (x1 - x0) * p.value }, { translateY: y0 + (y1 - y0) * p.value }, { rotate: `${spin * p.value}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, st]}>{children}</Animated.View>;
}

function Pulse({ from, to, dur, delay = 0, children, style }: { from: number; to: number; dur: number; delay?: number; children?: ReactNode; style?: object }) {
  const p = useSharedValue(from);
  useEffect(() => { p.value = withDelay(delay, withRepeat(withTiming(to, { duration: dur, easing: Easing.inOut(Easing.sin) }), -1, true)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: p.value }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}

export function EffectOverlay({ id, size, ms }: { id: EffectId; size: number; ms: number }) {
  const S = size;
  switch (id) {
    case 'visorFog': return <VisorFog S={S} ms={ms} />;
    case 'static': return <Static S={S} ms={ms} />;
    case 'underwater': return <Underwater S={S} ms={ms} />;
    case 'pixelate': return <Pixelate S={S} ms={ms} />;
    case 'boltRain': return <BoltRain S={S} ms={ms} />;
    case 'cautionTape': return <CautionTape S={S} ms={ms} />;
    case 'groundPound': return <GroundPound S={S} ms={ms} />;
    case 'starryNight': return <StarryNight S={S} ms={ms} />;
    case 'snowDrift': return <SnowDrift S={S} ms={ms} />;
    case 'clawSlash': return <ClawSlash S={S} ms={ms} />;
    case 'mindBlur': return <MindBlur S={S} ms={ms} />;
    case 'disco': return <Disco S={S} ms={ms} />;
    case 'freeze': return <Freeze S={S} ms={ms} />;
    case 'blackout': return <Blackout S={S} ms={ms} />;
    case 'featherStorm': return <FeatherStorm S={S} ms={ms} />;
  }
}

type FX = { S: number; ms: number };

/** Bibo: the visor fogs up; thick white clouds roll over the board. */
function VisorFog({ S, ms }: FX) {
  const r = rnd(1);
  const puffs = Array.from({ length: 9 }, () => ({ x: r() * S - S * 0.25, y: r() * S - S * 0.25, s: S * (0.45 + r() * 0.35), d: 2600 + r() * 1800 }));
  return (
    <Shell ms={ms} bg="rgba(236,244,250,0.86)">
      {puffs.map((p, i) => (
        <Drift key={i} x0={p.x - S * 0.1} y0={p.y} x1={p.x + S * 0.12} y1={p.y - S * 0.05} dur={p.d} delay={0}>
          <View style={{ width: p.s, height: p.s, borderRadius: p.s / 2, backgroundColor: 'rgba(255,255,255,0.75)', boxShadow: `0px 0px ${p.s * 0.25}px rgba(255,255,255,0.9)` }} />
        </Drift>
      ))}
    </Shell>
  );
}

/** Linky: the signal drops; the board turns into flickering TV static. */
function Static({ S, ms }: FX) {
  const rows = 28;
  const [seed, setSeed] = useState(1);
  useEffect(() => { const id = setInterval(() => setSeed((s) => s + 1), 70); return () => clearInterval(id); }, []);
  const r = rnd(seed);
  return (
    <Shell ms={ms} bg="#6E7380">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: (i * S) / rows, height: S / rows + 1, flexDirection: 'row' }}>
          {Array.from({ length: 14 }, (_, j) => {
            const v = Math.floor(70 + r() * 185);
            return <View key={j} style={{ flex: 1, backgroundColor: `rgb(${v},${v},${v})` }} />;
          })}
        </View>
      ))}
      <View style={{ position: 'absolute', left: 0, right: 0, top: ((seed * 37) % 100) / 100 * S, height: S * 0.06, backgroundColor: 'rgba(255,255,255,0.5)' }} />
    </Shell>
  );
}

/** Bloop: the board sinks underwater; deep blue water with bubbles rising and light waves. */
function Underwater({ S, ms }: FX) {
  const r = rnd(3);
  const bubbles = Array.from({ length: 22 }, () => ({ x: r() * S, s: S * (0.03 + r() * 0.07), d: 1400 + r() * 1600, dl: r() * 1200 }));
  return (
    <Shell ms={ms}>
      <LinearGradient colors={['rgba(64,170,220,0.9)', 'rgba(20,70,150,0.96)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      {[0, 1, 2].map((i) => (
        <Drift key={`w${i}`} x0={-S} y0={S * (0.15 + i * 0.3)} x1={0} y1={S * (0.15 + i * 0.3)} dur={2400 + i * 500} delay={0}>
          <Svg width={S * 2} height={S * 0.12} viewBox="0 0 200 12"><Path d="M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6" stroke="rgba(255,255,255,0.35)" strokeWidth={2} fill="none" /></Svg>
        </Drift>
      ))}
      {bubbles.map((b, i) => (
        <Drift key={i} x0={b.x} y0={S + b.s} x1={b.x + S * 0.05} y1={-b.s * 2} dur={b.d} delay={b.dl}>
          <View style={{ width: b.s, height: b.s, borderRadius: b.s, borderWidth: Math.max(1.5, b.s * 0.12), borderColor: 'rgba(255,255,255,0.8)', backgroundColor: 'rgba(255,255,255,0.15)' }} />
        </Drift>
      ))}
    </Shell>
  );
}

/** Pixel: the board breaks into big shifting game pixels. */
function Pixelate({ S, ms }: FX) {
  const N = 9;
  const pal = ['#3FBFB8', '#9A72D0', '#6FAE4F', '#F0A030', '#5FA3E0', '#E66E4A', '#E38CC6', '#D4B52E', '#7F8EA8', '#FFFFFF'];
  const [seed, setSeed] = useState(5);
  useEffect(() => { const id = setInterval(() => setSeed((s) => s + 1), 260); return () => clearInterval(id); }, []);
  const r = rnd(seed);
  return (
    <Shell ms={ms} bg="#FFFFFF">
      {Array.from({ length: N }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', height: S / N }}>
          {Array.from({ length: N }, (_, j) => <View key={j} style={{ flex: 1, backgroundColor: pal[Math.floor(r() * pal.length)] }} />)}
        </View>
      ))}
    </Shell>
  );
}

/** Sprocket: a heavy rain of bolts and nuts pours over the board. */
function BoltRain({ S, ms }: FX) {
  const r = rnd(7);
  const items = Array.from({ length: 34 }, () => ({ x: r() * S, s: S * (0.07 + r() * 0.07), d: 700 + r() * 700, dl: r() * 900, nut: r() > 0.5, spin: 180 + r() * 360 }));
  return (
    <Shell ms={ms} bg="rgba(70,62,58,0.72)">
      {items.map((b, i) => (
        <Drift key={i} x0={b.x - b.s / 2} y0={-b.s * 1.5} x1={b.x - b.s / 2 + S * 0.04} y1={S + b.s} dur={b.d} delay={b.dl} spin={b.spin}>
          <Svg width={b.s} height={b.s} viewBox="0 0 24 24">
            {b.nut ? (
              <>
                <Polygon points="12,1 21.5,6.5 21.5,17.5 12,23 2.5,17.5 2.5,6.5" fill="#B9C2CC" stroke="#4E5661" strokeWidth={1.6} />
                <Circle cx={12} cy={12} r={4.5} fill="#5B636E" />
              </>
            ) : (
              <>
                <Rect x={9} y={8} width={6} height={15} rx={1.5} fill="#AEB7C2" stroke="#4E5661" strokeWidth={1.4} />
                <Rect x={4} y={2} width={16} height={7} rx={2} fill="#C9D1DA" stroke="#4E5661" strokeWidth={1.6} />
              </>
            )}
          </Svg>
        </Drift>
      ))}
    </Shell>
  );
}

/** Kit: yellow-and-black caution tape slaps across the board in every direction. */
function CautionTape({ S, ms }: FX) {
  const tapes = [
    { a: -32, y: 0.18 }, { a: 28, y: 0.34 }, { a: -12, y: 0.5 }, { a: 40, y: 0.62 }, { a: -38, y: 0.78 }, { a: 8, y: 0.9 }, { a: 62, y: 0.45 }, { a: -60, y: 0.55 },
  ];
  return (
    <Shell ms={ms} bg="rgba(58,40,20,0.35)">
      {tapes.map((t, i) => <Tape key={i} S={S} angle={t.a} y={t.y} delay={i * 70} />)}
    </Shell>
  );
}
function Tape({ S, angle, y, delay }: { S: number; angle: number; y: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: 220, easing: Easing.out(Easing.back(1.6)) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const h = S * 0.13;
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle}deg` }, { scaleX: p.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: -S * 0.4, top: S * y - h / 2, width: S * 1.8, height: h, overflow: 'hidden', backgroundColor: '#F5C518', borderTopWidth: 2, borderBottomWidth: 2, borderColor: '#2B2B2B', boxShadow: '0px 3px 6px rgba(0,0,0,0.35)' }, st]}>
      <Svg width={S * 1.8} height={h}>
        {Array.from({ length: 40 }, (_, i) => <Path key={i} d={`M${i * h * 1.1} ${h} l${h * 0.55} ${-h} h${h * 0.5} l${-h * 0.55} ${h} z`} fill="#2B2B2B" />)}
      </Svg>
    </Animated.View>
  );
}

/** Bulwark: a ground pound; the board jolts, cracks spread and a dust cloud swallows it. */
function GroundPound({ S, ms }: FX) {
  const sh = useSharedValue(0);
  useEffect(() => {
    sh.value = withRepeat(withSequence(withTiming(1, { duration: 50 }), withTiming(-1, { duration: 70 }), withTiming(0.5, { duration: 60 }), withTiming(0, { duration: 60 }), withDelay(500, withTiming(0, { duration: 1 }))), -1, false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: sh.value * S * 0.025 }, { translateY: -sh.value * S * 0.02 }] }));
  const r = rnd(11);
  const dust = Array.from({ length: 10 }, () => ({ x: r() * S, y: S * (0.4 + r() * 0.7), s: S * (0.35 + r() * 0.3), d: 1600 + r() * 1000 }));
  return (
    <Shell ms={ms} bg="rgba(150,118,84,0.82)">
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, st]}>
        <Svg width={S} height={S} viewBox="0 0 100 100">
          <G stroke="#4A2F1A" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <Path d="M50 52 L38 40 L30 42 L18 28 L8 30" />
            <Path d="M50 52 L62 38 L60 28 L74 16 L90 14" />
            <Path d="M50 52 L56 66 L70 72 L78 88 L94 92" />
            <Path d="M50 52 L40 64 L42 78 L28 90 L12 94" />
            <Path d="M50 52 L66 54 L80 50 L96 56" />
            <Path d="M50 52 L34 54 L20 60 L4 58" />
          </G>
          <Circle cx={50} cy={52} r={6} fill="#4A2F1A" />
        </Svg>
      </Animated.View>
      {dust.map((d, i) => (
        <Drift key={i} x0={d.x - d.s / 2} y0={d.y - d.s / 2} x1={d.x - d.s / 2 + (i % 2 ? 1 : -1) * S * 0.15} y1={d.y - d.s} dur={d.d} delay={0}>
          <View style={{ width: d.s, height: d.s, borderRadius: d.s, backgroundColor: 'rgba(196,164,124,0.7)' }} />
        </Drift>
      ))}
    </Shell>
  );
}

/** Vex: night falls; a deep starry sky covers the board. */
function StarryNight({ S, ms }: FX) {
  const r = rnd(13);
  const stars = Array.from({ length: 40 }, () => ({ x: r() * S, y: r() * S, s: S * (0.012 + r() * 0.03), d: 400 + r() * 900, dl: r() * 600 }));
  return (
    <Shell ms={ms}>
      <LinearGradient colors={['#0B1130', '#1C2357', '#2E2A6B']} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <View style={{ position: 'absolute', right: S * 0.1, top: S * 0.08, width: S * 0.16, height: S * 0.16, borderRadius: S, backgroundColor: '#F6EFCF', boxShadow: `0px 0px ${S * 0.08}px rgba(246,239,207,0.7)` }} />
      {stars.map((s, i) => (
        <Pulse key={i} from={0.25} to={1} dur={s.d} delay={s.dl} style={{ position: 'absolute', left: s.x, top: s.y }}>
          <Svg width={s.s * 2} height={s.s * 2} viewBox="0 0 20 20"><Path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z" fill="#FFF7D6" /></Svg>
        </Pulse>
      ))}
    </Shell>
  );
}

/** Nimbus: a snow drift; flakes pour down and snow piles up over the board. */
function SnowDrift({ S, ms }: FX) {
  const r = rnd(17);
  const flakes = Array.from({ length: 40 }, () => ({ x: r() * S, s: S * (0.02 + r() * 0.04), d: 1200 + r() * 1400, dl: r() * 1400 }));
  const pile = useSharedValue(0.35);
  useEffect(() => { pile.value = withTiming(1, { duration: Math.max(600, ms * 0.5), easing: Easing.out(Easing.quad) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pileSt = useAnimatedStyle(() => ({ height: S * pile.value }));
  return (
    <Shell ms={ms} bg="rgba(214,232,246,0.7)">
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, pileSt]}>
        <LinearGradient colors={['rgba(255,255,255,0.75)', '#FFFFFF']} style={{ flex: 1, borderTopLeftRadius: S * 0.3, borderTopRightRadius: S * 0.2 }} />
      </Animated.View>
      {flakes.map((f, i) => (
        <Drift key={i} x0={f.x} y0={-f.s * 2} x1={f.x + (i % 2 ? 1 : -1) * S * 0.08} y1={S} dur={f.d} delay={f.dl} spin={90}>
          <Svg width={f.s * 2} height={f.s * 2} viewBox="0 0 20 20"><G stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round"><Path d="M10 1v18M2.2 5.5l15.6 9M2.2 14.5l15.6-9" /></G></Svg>
        </Drift>
      ))}
    </Shell>
  );
}

/** Ember: two sets of burning claw marks rip across the board, crossing each other. */
function ClawSlash({ S, ms }: FX) {
  return (
    <Shell ms={ms} bg="rgba(60,16,8,0.62)">
      <Claws S={S} flip={false} delay={0} />
      <Claws S={S} flip delay={260} />
    </Shell>
  );
}
function Claws({ S, flip, delay }: { S: number; flip: boolean; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scaleX: flip ? -1 : 1 }, { scale: 0.7 + 0.3 * p.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: S, height: S }, st]}>
      <Svg width={S} height={S} viewBox="0 0 100 100">
        {[-16, 0, 16].map((o, i) => (
          <G key={i}>
            <Path d={`M${8 + o} ${2} Q ${44 + o} ${46} ${88 + o} ${98}`} stroke="#FF7A2E" strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.55} />
            <Path d={`M${8 + o} ${2} Q ${44 + o} ${46} ${88 + o} ${98}`} stroke="#FFD27A" strokeWidth={4} strokeLinecap="round" fill="none" />
          </G>
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Cortex: mind blur; swirling psychic rings wash over the board. */
function MindBlur({ S, ms }: FX) {
  const rot = useSharedValue(0);
  useEffect(() => { rot.value = withRepeat(withTiming(360, { duration: 2400, easing: Easing.linear }), -1, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  return (
    <Shell ms={ms} bg="rgba(120,80,190,0.86)">
      <Animated.View style={[{ position: 'absolute', left: -S * 0.25, top: -S * 0.25, width: S * 1.5, height: S * 1.5 }, st]}>
        <Svg width={S * 1.5} height={S * 1.5} viewBox="0 0 150 150">
          {[10, 22, 34, 46, 58, 70].map((r, i) => (
            <Circle key={r} cx={75} cy={75} r={r} stroke={i % 2 ? '#F2C6FF' : '#B993F0'} strokeWidth={6} fill="none" strokeDasharray="18 10" opacity={0.85} />
          ))}
        </Svg>
      </Animated.View>
      <Pulse from={0.3} to={0.8} dur={500} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(230,200,255,0.35)' }} />
    </Shell>
  );
}

/** Zenith: disco lights; spinning coloured spots and a glitter ball flood the board. */
function Disco({ S, ms }: FX) {
  const r = rnd(23);
  const cols = ['#FF4FA3', '#4FD1FF', '#FFE04F', '#7CFF6B', '#B36BFF', '#FF8A3D'];
  const spots = Array.from({ length: 12 }, (_, i) => ({ c: cols[i % cols.length], s: S * (0.35 + r() * 0.3), x0: r() * S - S * 0.2, y0: r() * S - S * 0.2, x1: r() * S - S * 0.2, y1: r() * S - S * 0.2, d: 900 + r() * 900 }));
  return (
    <Shell ms={ms} bg="rgba(24,12,40,0.8)">
      {spots.map((s, i) => (
        <Drift key={i} x0={s.x0} y0={s.y0} x1={s.x1} y1={s.y1} dur={s.d} delay={0}>
          <View style={{ width: s.s, height: s.s, borderRadius: s.s, backgroundColor: s.c, opacity: 0.55, boxShadow: `0px 0px ${s.s * 0.3}px ${s.c}` }} />
        </Drift>
      ))}
      <View style={{ position: 'absolute', left: S * 0.42, top: -S * 0.02, width: 2, height: S * 0.1, backgroundColor: '#ccc' }} />
      <Pulse from={0.75} to={1} dur={220} style={{ position: 'absolute', left: S * 0.35, top: S * 0.06, width: S * 0.16, height: S * 0.16, borderRadius: S, backgroundColor: '#D9DEE8', borderWidth: 2, borderColor: '#FFFFFF', boxShadow: `0px 0px ${S * 0.06}px #FFFFFF` }} />
    </Shell>
  );
}

/** Argo: the board freezes into a solid block of ice. Nothing shows through. */
function Freeze({ S, ms }: FX) {
  return (
    <Shell ms={ms}>
      <LinearGradient colors={['#E9F7FF', '#A9DDF5', '#7CC6EA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <Svg width={S} height={S} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <G stroke="#FFFFFF" strokeWidth={1.4} fill="none" opacity={0.9}>
          <Path d="M0 20 L18 26 L30 18 L46 30 M30 18 L34 4" />
          <Path d="M100 62 L80 58 L70 70 L54 64 M70 70 L74 90" />
          <Path d="M20 100 L26 80 L44 76 L50 60" />
        </G>
        <Path d="M10 10 L40 4 L28 30 Z" fill="#FFFFFF" opacity={0.35} />
        <Path d="M66 20 L92 12 L84 40 Z" fill="#FFFFFF" opacity={0.25} />
      </Svg>
      <Pulse from={0.15} to={0.45} dur={900} style={{ position: 'absolute', left: -S * 0.2, top: 0, width: S * 0.25, height: S * 1.4, backgroundColor: '#FFFFFF', transform: [{ rotate: '25deg' }] }} />
    </Shell>
  );
}

/** Sovereign: blackout; the lights go out over the board. */
function Blackout({ S, ms }: FX) {
  return (
    <Shell ms={ms} bg="#07060A">
      <Pulse from={0.0} to={0.18} dur={700} style={{ position: 'absolute', left: S * 0.3, top: S * 0.3, width: S * 0.4, height: S * 0.4, borderRadius: S, backgroundColor: '#C8102E', boxShadow: `0px 0px ${S * 0.25}px #C8102E` }} />
    </Shell>
  );
}

/** Halo: a storm of white feathers whirls over the board. */
function FeatherStorm({ S, ms }: FX) {
  const r = rnd(29);
  const f = Array.from({ length: 30 }, () => ({ y: r() * S, s: S * (0.1 + r() * 0.1), d: 900 + r() * 900, dl: r() * 900, spin: 200 + r() * 400, up: (r() - 0.5) * S * 0.6 }));
  return (
    <Shell ms={ms} bg="rgba(255,250,240,0.72)">
      {f.map((x, i) => (
        <Drift key={i} x0={-x.s * 1.5} y0={x.y} x1={S + x.s} y1={x.y + x.up} dur={x.d} delay={x.dl} spin={x.spin}>
          <Svg width={x.s} height={x.s} viewBox="0 0 24 24">
            <Path d="M4 21 C6 12 12 5 21 3 C20 10 14 17 4 21 Z" fill="#FFFFFF" stroke="#E7D8C8" strokeWidth={1} />
            <Path d="M4 21 L16 9" stroke="#D9C7B4" strokeWidth={1.2} />
          </Svg>
        </Drift>
      ))}
    </Shell>
  );
}

