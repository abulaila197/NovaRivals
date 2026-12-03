import { Image } from 'expo-image';
import { memo, useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { bits } from './model';

/**
 * Power Grid's board (approved look A "cream glow lines", Yazan 2026-12-02). A white card with a cream inner grid;
 * pipes are cream-brown and glow gold when power reaches them. Pipe ends are flat (never rounded) and every pipe stays
 * inside its own tile (Yazan 2026-12-02). A tap turns a tile with a short spring; the core and the crew pods stay
 * upright while the pipes under them turn. Grey pod = no power, full colour = powered.
 */
export const boardPad = (k: number) => 10 * k;
const GRID_BG = '#F6EBD7';
const GRID_LINE = '#E8D6B6';
const PIPE = '#D2BE9F';
const PIPE_IN = '#E6D5B8';
const GOLD = '#FFB400';
const GOLD_IN = '#FFE989';
const NO_SELECT = { userSelect: 'none' } as object;

/** what one tile shows (all plain values, so a tile only redraws when its own look changes) */
export type TileView = {
  kind: 'pipe' | 'rock' | 'bridge';
  /** solved mask (the turn is drawn by rotating the pipes) */
  mask: number;
  /** quarter turns so far (can pass 3 or go below 0: the turn always animates the way it went) */
  turns: number;
  on: boolean;
  /** bridge: which line has power */
  bv?: boolean;
  bh?: boolean;
  core?: boolean;
  pod?: CharId | null;
  locked?: boolean;
  /** marks on top: rust (Sprocket), tape (Kit), ice (Argo), bubble (Bloop) */
  rust?: boolean;
  tape?: boolean;
  ice?: boolean;
  bubble?: boolean;
  /** a ring on the tile: scan = Scan helper / wrong tile, hint = a power's pointer, guide = tutorial */
  ring?: 'scan' | 'hint' | 'guide' | 'fixed' | null;
  /** a power's pointer: taps this tile still needs */
  hintTaps?: number;
  /** Pixel's power: the solved pipes drawn faintly over the tile */
  ghost?: boolean;
  /** the win wave: ms after the win this tile flashes (-1 = none) */
  wave?: number;
  /** a tile fixed by a power or a helper flashes once (a new number = a new flash) */
  flash?: number;
  /** a shake (a locked or blocked tile was tapped); a new number = a new shake */
  shake?: number;
};

type Props = {
  k: number;
  size: number;
  n: number;
  wrap: boolean;
  tiles: TileView[];
  /** a whole row walled off (Bulwark) */
  wallRow?: number | null;
  onTap: (i: number) => void;
  onLong: (i: number) => void;
};

export function Board({ k, size, n, wrap, tiles, wallRow, onTap, onLong }: Props) {
  const pad = boardPad(k);
  const inner = size - pad * 2;
  const T = inner / n;
  return (
    <View style={{ width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', boxShadow: `0px ${6 * k}px ${18 * k}px rgba(90,52,32,0.16)`, ...NO_SELECT }}>
      <View style={{ position: 'absolute', left: pad, top: pad, width: inner, height: inner, borderRadius: 14 * k, backgroundColor: GRID_BG, overflow: 'hidden' }}>
        <Svg width={inner} height={inner} style={{ position: 'absolute', left: 0, top: 0 }}>
          {Array.from({ length: n - 1 }, (_, j) => (
            <G key={j}>
              <Line x1={(j + 1) * T} y1={4} x2={(j + 1) * T} y2={inner - 4} stroke={GRID_LINE} strokeWidth={1.4 * k} />
              <Line x1={4} y1={(j + 1) * T} x2={inner - 4} y2={(j + 1) * T} stroke={GRID_LINE} strokeWidth={1.4 * k} />
            </G>
          ))}
        </Svg>
        {tiles.map((v, i) => (
          <Tile key={i} i={i} T={T} x={(i % n) * T} y={Math.floor(i / n) * T} v={v} onTap={onTap} onLong={onLong} />
        ))}
        {wallRow !== null && wallRow !== undefined ? <Wall k={k} y={wallRow * T} w={inner} h={T} /> : null}
      </View>
      {/* a wrapping board: a dashed gold line round the grid says pipes come back in on the other side */}
      {wrap ? (
        <Svg width={size} height={size} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Rect x={pad - 4 * k} y={pad - 4 * k} width={inner + 8 * k} height={inner + 8 * k} rx={16 * k} fill="none" stroke="#F2B640" strokeWidth={2.5 * k} strokeDasharray={`${8 * k} ${6 * k}`} />
        </Svg>
      ) : null}
    </View>
  );
}

/** pipe ends of a mask, from the centre to the edges (flat ends) */
function Pipes({ mask, w, color, opacity = 1, joint = true }: { mask: number; w: number; color: string; opacity?: number; joint?: boolean }) {
  const ends = [[50, 0], [100, 50], [50, 100], [0, 50]];
  return (
    <G opacity={opacity}>
      {ends.map(([x, y], d) => (mask & (1 << d) ? <Line key={d} x1={50} y1={50} x2={x} y2={y} stroke={color} strokeWidth={w} strokeLinecap="butt" /> : null))}
      {joint && bits(mask) !== 2 ? <Rect x={50 - w / 2} y={50 - w / 2} width={w} height={w} fill={color} /> : null}
      {joint && bits(mask) === 2 && !(mask === 5 || mask === 10) ? <Circle cx={50} cy={50} r={w / 2} fill={color} /> : null}
    </G>
  );
}
/** one pipe drawing in the approved colours: unpowered cream-brown, powered gold with a soft glow and a light core */
function PipeArt({ mask, on }: { mask: number; on: boolean }) {
  return on ? (
    <>
      <Pipes mask={mask} w={40} color={GOLD} opacity={0.28} />
      <Pipes mask={mask} w={24} color={GOLD} />
      <Pipes mask={mask} w={8} color={GOLD_IN} />
    </>
  ) : (
    <>
      <Pipes mask={mask} w={24} color={PIPE} />
      <Pipes mask={mask} w={8} color={PIPE_IN} />
    </>
  );
}

const Tile = memo(function Tile({ i, T, x, y, v, onTap, onLong }: { i: number; T: number; x: number; y: number; v: TileView; onTap: (i: number) => void; onLong: (i: number) => void }) {
  const ang = useSharedValue(v.turns * 90);
  const glow = useSharedValue(v.on ? 1 : 0);
  const flash = useSharedValue(0);
  const shake = useSharedValue(0);
  useEffect(() => { ang.value = withTiming(v.turns * 90, { duration: 170, easing: Easing.out(Easing.back(1.6)) }); }, [v.turns]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { glow.value = withTiming(v.on ? 1 : 0, { duration: v.on ? 200 : 120 }); }, [v.on]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (v.wave === undefined || v.wave < 0) return;
    flash.value = withDelay(v.wave, withSequence(withTiming(1, { duration: 160 }), withTiming(0, { duration: 360 })));
  }, [v.wave]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!v.flash) return;
    flash.value = withSequence(withTiming(1, { duration: 120 }), withTiming(0, { duration: 420 }));
  }, [v.flash]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!v.shake) return;
    shake.value = withSequence(withTiming(1, { duration: 50 }), withTiming(-1, { duration: 70 }), withTiming(0.6, { duration: 60 }), withTiming(0, { duration: 60 }));
  }, [v.shake]); // eslint-disable-line react-hooks/exhaustive-deps
  const turnSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${ang.value}deg` }] }));
  const glowSt = useAnimatedStyle(() => ({ opacity: glow.value }));
  const flashSt = useAnimatedStyle(() => ({ opacity: flash.value }));
  const shakeSt = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value * T * 0.07 }] }));
  const box = { position: 'absolute' as const, left: 0, top: 0, width: T, height: T };
  const isPipe = v.kind === 'pipe';
  return (
    <Pressable onPress={() => onTap(i)} onLongPress={() => onLong(i)} delayLongPress={380} style={{ position: 'absolute', left: x, top: y, width: T, height: T }}>
      <Animated.View style={[{ width: T, height: T, overflow: 'hidden' }, shakeSt]}>
        {v.locked ? <View style={[box, { backgroundColor: '#EBD8B6' }]} /> : null}
        {v.kind === 'rock' ? <Rock T={T} /> : null}
        {isPipe ? (
          <Animated.View style={[box, turnSt]}>
            <Svg width={T} height={T} viewBox="0 0 100 100" style={box}><PipeArt mask={v.mask} on={false} /></Svg>
            <Animated.View style={[box, glowSt]}>
              <Svg width={T} height={T} viewBox="0 0 100 100" style={box}><PipeArt mask={v.mask} on /></Svg>
            </Animated.View>
            <Animated.View style={[box, flashSt]}>
              <Svg width={T} height={T} viewBox="0 0 100 100" style={box}><Pipes mask={v.mask} w={26} color="#FFFFFF" /></Svg>
            </Animated.View>
          </Animated.View>
        ) : null}
        {v.kind === 'bridge' ? <Bridge T={T} bv={!!v.bv} bh={!!v.bh} /> : null}
        {v.ghost ? (
          <Svg width={T} height={T} viewBox="0 0 100 100" style={box} pointerEvents="none"><Pipes mask={v.mask} w={16} color="#4FC8FF" opacity={0.75} /></Svg>
        ) : null}
        {v.core ? <Core T={T} /> : null}
        {v.pod ? (
          v.on ? (
            <Animated.View key="on" entering={ZoomIn.springify().damping(9)} style={[box, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
              <Image source={CHAR_BY_ID[v.pod].stamp} style={{ width: T * 0.84, height: T * 0.84 }} contentFit="contain" transition={0} />
            </Animated.View>
          ) : (
            <View style={[box, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
              <Image source={CHAR_BY_ID[v.pod].grey} style={{ width: T * 0.84, height: T * 0.84 }} contentFit="contain" transition={0} />
            </View>
          )
        ) : null}
        {v.rust ? <Rust T={T} /> : null}
        {v.ice ? <Ice T={T} /> : null}
        {v.tape ? <Tape T={T} /> : null}
        {v.bubble ? <Bubble T={T} /> : null}
        {v.locked ? <LockBadge T={T} /> : null}
      </Animated.View>
      {v.ring ? <Ring T={T} kind={v.ring} taps={v.hintTaps} /> : null}
    </Pressable>
  );
});

/** the Nova core: an upright gold disc with a white star that slowly turns */
function Core({ T }: { T: number }) {
  const s = useSharedValue(0);
  useEffect(() => { s.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.linear }), -1); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${s.value * 360}deg` }] }));
  const pulse = useSharedValue(0);
  useEffect(() => { pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const halo = useAnimatedStyle(() => ({ opacity: 0.25 + pulse.value * 0.25, transform: [{ scale: 1 + pulse.value * 0.08 }] }));
  const d = T * 0.72;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: T, height: T, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: d * 1.22, height: d * 1.22, borderRadius: d, backgroundColor: '#FFD25A' }, halo]} />
      <View style={{ width: d, height: d, borderRadius: d, backgroundColor: GOLD, borderWidth: Math.max(2, T * 0.06), borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 2px 6px rgba(184,122,0,0.45)` }}>
        <Animated.View style={st}>
          <Svg width={d * 0.68} height={d * 0.68} viewBox="-10 -10 20 20"><Path d={starPath(9, 4)} fill="#FFFFFF" /></Svg>
        </Animated.View>
      </View>
    </View>
  );
}
export function starPath(R: number, r: number) {
  let p = '';
  for (let j = 0; j < 10; j++) {
    const rr = j % 2 ? r : R;
    const a = (j * Math.PI) / 5 - Math.PI / 2;
    p += `${j ? 'L' : 'M'}${(rr * Math.cos(a)).toFixed(2)} ${(rr * Math.sin(a)).toFixed(2)}`;
  }
  return `${p}Z`;
}

/** a bridge: the N-S line runs under, the W-E line crosses over it on a little deck */
function Bridge({ T, bv, bh }: { T: number; bv: boolean; bh: boolean }) {
  return (
    <Svg width={T} height={T} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <PipeArt mask={5} on={bv} />
      <Rect x={22} y={30} width={56} height={40} rx={6} fill="#C9A77E" />
      <Rect x={22} y={30} width={56} height={4} fill="#A9865E" />
      <Rect x={22} y={66} width={56} height={4} fill="#A9865E" />
      <PipeArt mask={10} on={bh} />
    </Svg>
  );
}

function Rock({ T }: { T: number }) {
  return (
    <Svg width={T} height={T} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Path d="M18 70 L26 38 L44 22 L66 26 L82 44 L84 70 L70 82 L34 84 Z" fill="#9C8670" />
      <Path d="M26 38 L44 22 L66 26 L58 40 L38 46 Z" fill="#B7A189" />
      <Path d="M58 40 L82 44 L84 70 L66 62 Z" fill="#86705B" />
      <Circle cx={40} cy={62} r={4} fill="#86705B" />
      <Circle cx={60} cy={72} r={3} fill="#86705B" />
    </Svg>
  );
}
function Rust({ T }: { T: number }) {
  const wob = useSharedValue(0);
  useEffect(() => { wob.value = withRepeat(withTiming(1, { duration: 700 }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.75 + wob.value * 0.2 }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, st]}>
      <Svg width={T} height={T} viewBox="0 0 100 100">
        <Path d="M30 20 Q44 10 56 22 Q70 18 72 34 Q86 44 74 58 Q80 76 60 76 Q50 90 36 78 Q18 80 22 62 Q8 50 22 40 Q16 24 30 20Z" fill="#B5651D" opacity={0.55} />
        <Circle cx={40} cy={40} r={6} fill="#8E4A14" opacity={0.7} />
        <Circle cx={62} cy={58} r={5} fill="#8E4A14" opacity={0.7} />
        <Circle cx={56} cy={32} r={3.5} fill="#D88A3A" />
        <Circle cx={36} cy={64} r={3} fill="#D88A3A" />
      </Svg>
    </Animated.View>
  );
}
function Ice({ T }: { T: number }) {
  return (
    <Svg width={T} height={T} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <Rect x={4} y={4} width={92} height={92} rx={14} fill="#BDE9FF" opacity={0.72} stroke="#FFFFFF" strokeWidth={4} />
      <Path d="M20 30 L40 18 M60 82 L84 64 M70 20 L84 34" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
    </Svg>
  );
}
function Tape({ T }: { T: number }) {
  return (
    <Svg width={T} height={T} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <G rotation={-35} origin="50, 50">
        <Rect x={-20} y={38} width={140} height={24} fill="#F7C948" />
        {Array.from({ length: 8 }, (_, j) => <Path key={j} d={`M${-20 + j * 20} 62 L${-8 + j * 20} 38 L${2 + j * 20} 38 L${-10 + j * 20} 62Z`} fill="#3A1E10" />)}
      </G>
    </Svg>
  );
}
function Bubble({ T }: { T: number }) {
  const b = useSharedValue(0);
  useEffect(() => { b.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 0.96 + b.value * 0.06 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, st]}>
      <Svg width={T} height={T} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={44} fill="#AEE3F7" opacity={0.6} stroke="#FFFFFF" strokeWidth={4} />
        <Circle cx={34} cy={32} r={10} fill="#FFFFFF" opacity={0.85} />
      </Svg>
    </Animated.View>
  );
}
function LockBadge({ T }: { T: number }) {
  const s = T * 0.34;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: T * 0.04, top: T * 0.04, width: s, height: s, borderRadius: s / 2, backgroundColor: '#5A3420', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={s * 0.62} height={s * 0.62} viewBox="0 0 24 24">
        <Path d="M7 10V8a5 5 0 0 1 10 0v2" stroke="#FFE9B8" strokeWidth={3} fill="none" />
        <Rect x={4.5} y={10} width={15} height={11} rx={2.5} fill="#FFE9B8" />
      </Svg>
    </View>
  );
}
function Ring({ T, kind, taps }: { T: number; kind: 'scan' | 'hint' | 'guide' | 'fixed'; taps?: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.55 + p.value * 0.45 }));
  const col = kind === 'scan' ? '#E8454F' : kind === 'hint' ? '#4FC8FF' : kind === 'fixed' ? '#3FBF5A' : '#FFB400';
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 2, top: 2, width: T - 4, height: T - 4, borderRadius: T * 0.2, borderWidth: Math.max(2.5, T * 0.08), borderColor: col }, st]}>
      {taps ? (
        <View style={{ position: 'absolute', left: -T * 0.08, top: -T * 0.08, width: T * 0.4, height: T * 0.4, borderRadius: T, backgroundColor: col, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}>
          <Svg width={T * 0.3} height={T * 0.3} viewBox="0 0 24 24">
            <Path d="M19 12a7 7 0 1 1-2.05-4.95" stroke="#FFFFFF" strokeWidth={3.2} fill="none" />
            <Path d="M19.5 3.5v5h-5" stroke="#FFFFFF" strokeWidth={3.2} fill="none" />
            {taps > 1 ? <Rect x={9} y={9} width={6} height={6} rx={3} fill="#FFFFFF" /> : null}
          </Svg>
        </View>
      ) : null}
    </Animated.View>
  );
}
/** Bulwark's wall: a row of stone blocks you cannot tap through */
function Wall({ k, y, w, h }: { k: number; y: number; w: number; h: number }) {
  const n = Math.max(3, Math.round(w / (h * 1.3)));
  return (
    <Animated.View entering={ZoomIn.springify().damping(12)} style={{ position: 'absolute', left: 0, top: y, width: w, height: h, flexDirection: 'row', backgroundColor: 'rgba(90,52,32,0.35)' }}>
      {Array.from({ length: n }, (_, j) => (
        <View key={j} style={{ flex: 1, margin: 2 * k, borderRadius: 6 * k, backgroundColor: '#A08A74', borderBottomWidth: 4 * k, borderColor: '#7B6650' }} />
      ))}
    </Animated.View>
  );
}
