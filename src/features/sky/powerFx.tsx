import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { CharId } from '@/features/characters/data';
import { POWER_IDS, POWER_OF, type PowerId, type Snap } from './engine';
import { HERO_K } from './tune';

/**
 * The 15 climb powers' own pictures (Yazan 2026-12-02: each power looks like its character, in its colours). You
 * only ever have your own character's power, so only that one is mounted. Each follows the character (or covers the
 * screen) and plays while the engine says the power is live (snap.pw[0] = power index + 1, pw[1] = progress).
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

/** cam: the camera as drawn (glided on the UI thread, Field.tsx); the snapshot's camera if not given */
type P = { sv: SharedValue<Snap>; sc: number; offX: number; W: number; H: number; k: number; cam?: SharedValue<number> };

/** Angel Wings and the Bubble sit BEHIND the character (`behind` layer, drawn before it); every other power in front */
const BEHIND: PowerId[] = ['wings'];
export function PowerFx({ char, behind, ...p }: P & { char: CharId; behind?: boolean }) {
  const id = POWER_OF[char];
  if (BEHIND.includes(id) !== !!behind) return null;
  const Comp = FX[id];
  return <Comp {...p} id={id} />;
}

/** a box centred on the character, shown only while its power plays */
function useOnHero(p: P, id: PowerId, size: number, dy = 0) {
  const idx = POWER_IDS.indexOf(id) + 1;
  const { sv, sc, offX, H, cam } = p;
  return useAnimatedStyle(() => {
    const on = sv.value.pw[0] === idx;
    const c = sv.value.ch;
    return { opacity: on ? 1 : 0, transform: [{ translateX: offX + c[0] * sc - size / 2 }, { translateY: H - (c[1] - (cam ? cam.value : sv.value.cam)) * sc - 37 * HERO_K * sc - size / 2 + dy * HERO_K * sc }] };
  });
}
function useSpin(sv: SharedValue<Snap>, speed: number) {
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${sv.value.t * speed}rad` }] }));
}
const abs = { position: 'absolute' as const, left: 0, top: 0 };

function Visor(p: P & { id: PowerId }) {
  const s = 130 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s);
  const spin = useSpin(p.sv, 2.5);
  const L = POWER_LOOK.visor;
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={[{ width: s, height: s }, spin]}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} stroke={L.b} strokeWidth={4} strokeDasharray="14 9" fill="none" />
          <Circle cx={50} cy={50} r={36} stroke={L.a} strokeWidth={2} strokeDasharray="4 6" fill="none" />
          <Path d="M50 2 v10 M50 88 v10 M2 50 h10 M88 50 h10" stroke={L.b} strokeWidth={4} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Zap(p: P & { id: PowerId }) {
  const s = 120 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s, 55);
  const L = POWER_LOOK.zap;
  const flick = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * Math.abs(Math.sin(p.sv.value.t * 40)) }));
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={flick}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          {[[30, -14], [50, 0], [70, 14]].map(([x, r], i) => (
            <G key={i} transform={`rotate(${r} ${x} 10)`}>
              <Path d={`M${x} 6 l-9 22 h8 l-8 24 l22 -30 h-9 l8 -16 z`} fill={L.b} stroke={L.a} strokeWidth={2.5} strokeLinejoin="round" />
            </G>
          ))}
          <Ellipse cx={50} cy={12} rx={30} ry={6} fill={L.b} opacity={0.6} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Bubble(p: P & { id: PowerId }) {
  const s = 120 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s);
  const L = POWER_LOOK.bubble;
  const wob = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + 0.05 * Math.sin(p.sv.value.t * 7) }, { scaleY: 1 - 0.05 * Math.sin(p.sv.value.t * 7) }] }));
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={wob}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={46} fill={L.a} opacity={0.22} stroke={L.a} strokeWidth={3} />
          <Path d="M22 34 A32 32 0 0 1 44 14" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.9} />
          {[0, 90, 180, 270].map((r) => <Circle key={r} cx={50 + 46 * Math.cos((r * Math.PI) / 180)} cy={50 + 46 * Math.sin((r * Math.PI) / 180)} r={3.5} fill={L.b} stroke={BROWN} strokeWidth={1} />)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Bridge(p: P & { id: PowerId }) {
  const s = 150 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s, -30);
  const L = POWER_LOOK.bridge;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: -(p.sv.value.pw[1] * 60) * p.sc }] }));
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={rise}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          {Array.from({ length: 14 }, (_, i) => <Rect key={i} x={(i * 37) % 90 + 2} y={(i * 53) % 80 + 6} width={8} height={8} fill={i % 2 ? L.a : L.b} stroke={BROWN} strokeWidth={1} />)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function GearFx(p: P & { id: PowerId }) {
  const s = 100 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s, 34);
  const L = POWER_LOOK.gear;
  const spin = useSpin(p.sv, 9);
  const back = useAnimatedStyle(() => ({ transform: [{ rotate: `${-p.sv.value.t * 9}rad` }] }));
  const gear = (c: string) => (
    <Svg width={34 * p.sc} height={34 * p.sc} viewBox="0 0 40 40">
      {Array.from({ length: 8 }, (_, i) => <Rect key={i} x={17} y={1} width={6} height={9} rx={1.5} fill={c} stroke={BROWN} strokeWidth={1.2} transform={`rotate(${i * 45} 20 20)`} />)}
      <Circle cx={20} cy={20} r={12} fill={c} stroke={BROWN} strokeWidth={2} />
      <Circle cx={20} cy={20} r={4.5} fill="#FFF8EC" stroke={BROWN} strokeWidth={1.5} />
    </Svg>
  );
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={[{ position: 'absolute', left: 4 * p.sc, top: s * 0.45 }, spin]}>{gear(L.b)}</Animated.View>
      <Animated.View style={[{ position: 'absolute', right: 4 * p.sc, top: s * 0.45 }, back]}>{gear(L.a)}</Animated.View>
    </Animated.View>
  );
}

function Claw(p: P & { id: PowerId }) {
  const { sv, sc, offX, H, cam } = p;
  const L = POWER_LOOK.claw;
  const idx = POWER_IDS.indexOf(p.id) + 1;
  const st = useAnimatedStyle(() => {
    const c = sv.value.ch;
    const y = H - (c[1] - (cam ? cam.value : sv.value.cam)) * sc - 70 * HERO_K * sc;
    return { opacity: sv.value.pw[0] === idx ? 1 : 0, height: Math.max(0, y), transform: [{ translateX: offX + c[0] * sc - 30 * sc }] };
  });
  return (
    <Animated.View style={[abs, { width: 60 * sc }, st]}>
      <View style={{ position: 'absolute', left: 26 * sc, top: 0, bottom: 20 * sc, width: 8 * sc, backgroundColor: L.b, borderLeftWidth: 2 * sc, borderRightWidth: 2 * sc, borderColor: BROWN }} />
      <View style={{ position: 'absolute', left: 0, bottom: 0, width: 60 * sc, height: 34 * sc }}>
        <Svg width={60 * sc} height={34 * sc} viewBox="0 0 60 34">
          <Rect x={14} y={0} width={32} height={14} rx={4} fill={L.a} stroke={BROWN} strokeWidth={2} />
          <Path d="M16 12 Q4 20 12 33" stroke={BROWN} strokeWidth={6} fill="none" strokeLinecap="round" />
          <Path d="M44 12 Q56 20 48 33" stroke={BROWN} strokeWidth={6} fill="none" strokeLinecap="round" />
          <Path d="M16 12 Q4 20 12 33" stroke={L.b} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Path d="M44 12 Q56 20 48 33" stroke={L.b} strokeWidth={3} fill="none" strokeLinecap="round" />
        </Svg>
      </View>
    </Animated.View>
  );
}

/** Bulwark: a hazard-striped shield wall along the bottom of the screen; you bounce off it */
function Wall(p: P & { id: PowerId }) {
  const { sv, W, H, sc } = p;
  const L = POWER_LOOK.wall;
  const idx = POWER_IDS.indexOf(p.id) + 1;
  const st = useAnimatedStyle(() => ({ opacity: sv.value.pw[0] === idx ? 0.75 + 0.25 * Math.sin(sv.value.t * 8) : 0 }));
  const h = 26 * sc;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: H - h - 8 * sc, width: W, height: h, borderTopWidth: 3 * sc, borderBottomWidth: 3 * sc, borderColor: BROWN, flexDirection: 'row', overflow: 'hidden', boxShadow: `0px 0px ${16 * sc}px ${L.b}` }, st]}>
      {Array.from({ length: Math.ceil(W / (18 * sc)) + 2 }, (_, i) => <View key={i} style={{ width: 18 * sc, height: h * 1.6, marginTop: -h * 0.3, backgroundColor: i % 2 ? L.b : '#2A2A2A', transform: [{ skewX: '-30deg' }] }} />)}
      <View style={{ position: 'absolute', left: W / 2 - 16 * sc, top: -3 * sc, width: 32 * sc, height: h, alignItems: 'center', justifyContent: 'center', backgroundColor: L.a, borderRadius: 6 * sc, borderWidth: 2 * sc, borderColor: BROWN }}>
        <Svg width={16 * sc} height={18 * sc} viewBox="0 0 16 18"><Path d="M9 0 L2 10 h5 l-2 8 l9 -11 h-5 z" fill={L.b} stroke={BROWN} strokeWidth={1.2} /></Svg>
      </View>
    </Animated.View>
  );
}

function ZeroG(p: P & { id: PowerId }) {
  const s = 140 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s);
  const L = POWER_LOOK.zerog;
  const spin = useSpin(p.sv, 2.2);
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={spin}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx={50} cy={50} rx={46} ry={20} stroke={L.a} strokeWidth={2} strokeDasharray="3 5" fill="none" />
          {[0, 90, 180, 270].map((r, i) => (
            <G key={r} transform={`rotate(${r} 50 50)`}>
              <Path d="M50 2 l6 9 -6 9 -6 -9z" fill={i % 2 ? L.a : L.b} stroke={BROWN} strokeWidth={1.4} />
            </G>
          ))}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Tailwind(p: P & { id: PowerId }) {
  const s = 150 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s, 10);
  const L = POWER_LOOK.tailwind;
  const spin = useSpin(p.sv, -6);
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={spin}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          {[0, 72, 144, 216, 288].map((r, i) => (
            <Path key={r} transform={`rotate(${r} 50 50)`} d="M50 8 A42 42 0 0 1 86 32" stroke={i % 2 ? L.b : L.a} strokeWidth={5} strokeLinecap="round" fill="none" />
          ))}
          {[0, 120, 240].map((r) => <Path key={r} transform={`rotate(${r} 50 50)`} d="M50 24 A26 26 0 0 1 72 38" stroke={L.b} strokeWidth={3} strokeLinecap="round" fill="none" />)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Rocket(p: P & { id: PowerId }) {
  const s = 110 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s, 70);
  const L = POWER_LOOK.rocket;
  const flick = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.85 + 0.25 * Math.abs(Math.sin(p.sv.value.t * 26)) }] }));
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={[{ transformOrigin: 'top' }, flick]}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx={22} cy={70} r={12} fill={L.a} opacity={0.5} />
          <Circle cx={78} cy={78} r={10} fill={L.a} opacity={0.45} />
          <Path d="M28 0 Q50 110 72 0 Z" fill={L.b} stroke={BROWN} strokeWidth={2} />
          <Path d="M38 0 Q50 70 62 0 Z" fill="#FFD27A" />
          <Path d="M45 0 Q50 36 55 0 Z" fill="#FFF6D8" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Auto(p: P & { id: PowerId }) {
  const s = 130 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s);
  const L = POWER_LOOK.auto;
  const spin = useSpin(p.sv, 3);
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={spin}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={42} stroke={L.b} strokeWidth={3} fill="none" />
          <Circle cx={50} cy={50} r={30} stroke={L.a} strokeWidth={2} strokeDasharray="6 5" fill="none" />
          {[0, 90, 180, 270].map((r) => <Path key={r} transform={`rotate(${r} 50 50)`} d="M50 2 v16 M44 8 h12" stroke={L.b} strokeWidth={3} strokeLinecap="round" />)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Warp(p: P & { id: PowerId }) {
  const s = 170 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s);
  const L = POWER_LOOK.warp;
  const grow = useAnimatedStyle(() => { const q = p.sv.value.pw[1]; return { opacity: 1 - q * 0.8, transform: [{ scale: 0.4 + q * 1.1 }, { rotate: `${q * 4}rad` }] }; });
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={grow}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} stroke={L.b} strokeWidth={5} fill="none" />
          <Circle cx={50} cy={50} r={32} stroke="#FFD84D" strokeWidth={4} fill="none" strokeDasharray="10 6" />
          <Circle cx={50} cy={50} r={20} fill={L.a} opacity={0.5} />
          <Path d="M50 30 l5 11 12 1.5 -9 8 2.5 12 -10.5 -6 -10.5 6 2.5 -12 -9 -8 12 -1.5z" fill="#FFD84D" stroke={BROWN} strokeWidth={1.5} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** Argo: frost creeps over the screen edges and a clock stops at the top */
function TimeFreeze(p: P & { id: PowerId }) {
  const { sv, W, H, sc, k } = p;
  const L = POWER_LOOK.timefreeze;
  const idx = POWER_IDS.indexOf(p.id) + 1;
  const st = useAnimatedStyle(() => ({ opacity: sv.value.pw[0] === idx ? 1 : 0 }));
  const e = 22 * sc;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H }, st]}>
      {[{ left: 0, top: 0, width: W, height: e }, { left: 0, top: H - e, width: W, height: e }, { left: 0, top: 0, width: e, height: H }, { left: W - e, top: 0, width: e, height: H }].map((b, i) => (
        <View key={i} style={{ position: 'absolute', ...b, backgroundColor: 'rgba(159,231,255,0.42)', borderColor: L.b, borderWidth: 1.5 * sc }} />
      ))}
      <View style={{ position: 'absolute', left: W / 2 - 34 * k, top: H * 0.2, width: 68 * k, height: 68 * k }}>
        <Svg width={68 * k} height={68 * k} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={44} fill="rgba(36,54,94,0.85)" stroke={L.b} strokeWidth={6} />
          {Array.from({ length: 12 }, (_, i) => <Rect key={i} x={48} y={10} width={4} height={9} fill={L.b} transform={`rotate(${i * 30} 50 50)`} />)}
          <Path d="M50 50 V22 M50 50 L68 60" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
          <Path d="M20 20 l8 8 M80 20 l-8 8" stroke={L.b} strokeWidth={4} strokeLinecap="round" />
        </Svg>
      </View>
    </Animated.View>
  );
}

function Stairs(p: P & { id: PowerId }) {
  const s = 130 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s, -20);
  const L = POWER_LOOK.stairs;
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: 0.6 + p.sv.value.pw[1] * 0.7 }], opacity: 1 - p.sv.value.pw[1] * 0.6 }));
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={pop}>
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M28 40 L34 18 L44 32 L50 12 L56 32 L66 18 L72 40 Z" fill={L.b} stroke={BROWN} strokeWidth={2.5} strokeLinejoin="round" />
          <Rect x={28} y={38} width={44} height={8} rx={2} fill={L.b} stroke={BROWN} strokeWidth={2.5} />
          <Circle cx={50} cy={42} r={3} fill="#C8343B" />
          {[[12, 60], [88, 56], [20, 86], [80, 88], [50, 70]].map(([x, y], i) => <Path key={i} d={`M${x} ${y - 6} l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z`} fill={i % 2 ? '#FFF2B8' : L.b} />)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

function Wings(p: P & { id: PowerId }) {
  const s = 170 * p.sc * HERO_K;
  const on = useOnHero(p, p.id, s, -4);
  const L = POWER_LOOK.wings;
  const flapL = useAnimatedStyle(() => ({ transform: [{ rotate: `${-0.35 * Math.sin(p.sv.value.t * 10)}rad` }] }));
  const flapR = useAnimatedStyle(() => ({ transform: [{ rotate: `${0.35 * Math.sin(p.sv.value.t * 10)}rad` }] }));
  const wing = (flip: boolean) => (
    <Svg width={s * 0.5} height={s * 0.6} viewBox="0 0 50 60" style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d="M48 30 Q30 0 2 6 Q14 14 8 20 Q20 22 12 30 Q24 32 16 40 Q30 40 26 50 Q40 44 48 34 Z" fill={L.a} stroke={BROWN} strokeWidth={2} />
      <Path d="M46 32 Q34 14 14 12" stroke={L.b} strokeWidth={3} fill="none" strokeLinecap="round" />
    </Svg>
  );
  return (
    <Animated.View style={[abs, { width: s, height: s }, on]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: s * 0.2, transformOrigin: 'right' }, flapL]}>{wing(false)}</Animated.View>
      <Animated.View style={[{ position: 'absolute', right: 0, top: s * 0.2, transformOrigin: 'left' }, flapR]}>{wing(true)}</Animated.View>
      <View style={{ position: 'absolute', left: s / 2 - 22 * p.sc, top: s * 0.12, width: 44 * p.sc, height: 12 * p.sc, borderRadius: 22 * p.sc, borderWidth: 3.5 * p.sc, borderColor: '#F5C542', boxShadow: `0px 0px ${10 * p.sc}px #F5C542` }} />
    </Animated.View>
  );
}

const FX: Record<PowerId, (p: P & { id: PowerId }) => React.ReactElement> = {
  visor: Visor, zap: Zap, bubble: Bubble, bridge: Bridge, gear: GearFx, claw: Claw, wall: Wall, zerog: ZeroG, tailwind: Tailwind, rocket: Rocket, auto: Auto, warp: Warp, timefreeze: TimeFreeze, stairs: Stairs, wings: Wings,
};
