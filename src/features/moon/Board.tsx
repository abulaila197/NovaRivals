import { Image } from 'expo-image';
import { memo, useEffect, useRef } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { CharId } from '@/features/characters/data';
import { HEART, RED } from '@/features/game/ui';
import { FACES } from '@/features/characters/faces';
import { StampPop } from '@/features/game/StampPop';
import { line, type Cell, type Mark } from './logic';

/** Web only: a quick double tap must not select (highlight) the tile. */
const NO_SELECT = { userSelect: 'none' } as object;

/** Quick double tap window (ms). */
const DOUBLE_MS = 300;

export type Mistake = { id: number; r: number; c: number; face: CharId };

type Props = {
  k: number;
  size: number;
  n: number;
  reg: number[][];
  colors: string[];
  faces: CharId[];
  marks: Mark[][];
  /** wrong placement playing its little motion */
  mistake: Mistake | null;
  /** input is ignored (rival effect playing, sheet open, level over) */
  locked?: boolean;
  onToggle: (cell: Cell) => void;
  onPlace: (cell: Cell) => void;
  /** slide: set these cells to X (1) or clear them (0) */
  onPaint: (cells: Cell[], to: 0 | 1) => void;
  /** fog cells (r*n+c): grey until a face is placed next to them */
  fog?: number[];
};

/**
 * Moon Camp board (approved look v2.3): separate vivid tiles on a white rounded card, bold white X marks, placed
 * tiles keep their sector colour and show the character face only (no circle, no ring).
 * Controls (Yazan 2026-11-27): tap = X (tap again clears it), quick double tap = place, keep sliding = X marks in any
 * direction, including diagonals. A slide that starts on an X clears X marks instead.
 */
export function Board({ k, size, n, reg, colors, faces, marks, mistake, locked, onToggle, onPlace, onPaint, fog }: Props) {
  const pad = Math.max(6, 9 * k);
  const gap = Math.max(2, (n <= 6 ? 6 : n <= 8 ? 5 : 4) * k);
  const inner = size - pad * 2;
  const tile = (inner - gap * (n - 1)) / n;
  const ref = useRef<View>(null);
  const origin = useRef({ x: 0, y: 0 });
  const g = useRef({ start: null as Cell | null, last: null as Cell | null, drag: false, to: 1 as 0 | 1, tapAt: 0, tapCell: null as Cell | null });
  const marksRef = useRef(marks);
  marksRef.current = marks;

  const measure = () => ref.current?.measureInWindow((x, y) => { origin.current = { x, y }; });
  const cellAt = (e: GestureResponderEvent): Cell | null => {
    const x = e.nativeEvent.pageX - origin.current.x - pad;
    const y = e.nativeEvent.pageY - origin.current.y - pad;
    const step = tile + gap;
    const c = Math.floor(x / step);
    const r = Math.floor(y / step);
    if (r < 0 || c < 0 || r >= n || c >= n) return null;
    return [r, c];
  };
  const paint = (cells: Cell[]) => {
    const m = marksRef.current;
    const want = g.current.to;
    const todo = cells.filter(([r, c]) => m[r][c] < 2 && m[r][c] !== want);
    if (todo.length) onPaint(todo, want);
  };

  return (
    <View
      ref={ref}
      testID="board"
      onLayout={measure}
      onStartShouldSetResponder={() => !locked}
      onMoveShouldSetResponder={() => !locked}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        measure();
        const cell = cellAt(e);
        g.current.start = cell;
        g.current.last = cell;
        g.current.drag = false;
      }}
      onResponderMove={(e) => {
        const st = g.current;
        if (!st.start) { st.start = cellAt(e); st.last = st.start; return; }
        const cell = cellAt(e);
        if (!cell || !st.last || (cell[0] === st.last[0] && cell[1] === st.last[1])) return;
        const cells = line(st.last, cell);
        if (!st.drag) {
          st.drag = true;
          st.to = marksRef.current[st.start[0]][st.start[1]] === 1 ? 0 : 1;
          cells.unshift(st.start);
        }
        paint(cells);
        st.last = cell;
      }}
      onResponderRelease={() => {
        const st = g.current;
        const cell = st.start;
        if (!cell || st.drag) { st.start = null; return; }
        const now = Date.now();
        const twice = st.tapCell && st.tapCell[0] === cell[0] && st.tapCell[1] === cell[1] && now - st.tapAt < DOUBLE_MS;
        if (twice) {
          st.tapCell = null;
          if (marksRef.current[cell[0]][cell[1]] < 2) onPlace(cell);
        } else {
          st.tapCell = cell;
          st.tapAt = now;
          if (marksRef.current[cell[0]][cell[1]] < 2) onToggle(cell);
        }
        st.start = null;
      }}
      style={{ width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: pad, ...NO_SELECT, boxShadow: `0px ${6 * k}px ${18 * k}px rgba(90,52,32,0.16)` }}
    >
      <View pointerEvents="none" style={{ flex: 1, gap }}>
        {reg.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap, height: tile }}>
            {row.map((g2, c) => (
              <Tile key={c} k={k} size={tile} color={colors[g2]} mark={marks[r][c]} face={faces[g2]} fogged={!!fog?.includes(r * n + c) && !faceNear(marks, r, c)} />
            ))}
          </View>
        ))}
        {mistake ? <MistakeFx key={mistake.id} k={k} size={tile} x={mistake.c * (tile + gap)} y={mistake.r * (tile + gap)} face={mistake.face} color={colors[reg[mistake.r][mistake.c]]} /> : null}
      </View>
    </View>
  );
}

/** a face placed on one of the 8 tiles around (clears the fog on this tile) */
export const faceNear = (m: Mark[][], r: number, c: number) => {
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && m[r + dr]?.[c + dc] === 2) return true;
  return false;
};

const Tile = memo(function Tile({ k, size, color, mark, face, fogged }: { k: number; size: number; color: string; mark: Mark; face: CharId; fogged?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: Math.max(5, size * 0.17), backgroundColor: fogged ? '#B9BFCB' : color, alignItems: 'center', justifyContent: 'center', boxShadow: `inset 0px ${-Math.max(2, size * 0.06)}px 0px rgba(0,0,0,0.13)` }}>
      {fogged ? <Cloud size={size} /> : null}
      {mark === 3 ? <Boulder size={size} /> : null}
      {mark === 1 ? <XMark size={size} /> : null}
      {mark === 2 ? <FaceIn size={size} face={face} /> : null}
    </View>
  );
});

/** Moon Camp's boulder (Yazan 2026-12-13): a grey moon rock, no face can go here */
export function Boulder({ size }: { size: number }) {
  const w = size * 0.74;
  return (
    <Svg width={w} height={w} viewBox="0 0 40 40">
      <Path d="M6 27 C4 18 10 9 19 8 C28 6 36 13 35 22 C35 31 27 35 19 34 C12 34 7 32 6 27 Z" fill="#8C8F99" stroke="#4A2A18" strokeWidth={2.2} strokeLinejoin="round" />
      <Path d="M11 21 C13 15 18 13 23 13" fill="none" stroke="#B5B8C1" strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M22 25 a3 3 0 1 0 0.1 0 M28 17 a2 2 0 1 0 0.1 0" fill="#6E717B" />
    </Svg>
  );
}
/** a fog tile: a soft cloud over the hidden colour */
export function Cloud({ size }: { size: number }) {
  const w = size * 0.7;
  return (
    <Svg width={w} height={w * 0.7} viewBox="0 0 40 28">
      <Path d="M9 24 C3 24 2 16 8 15 C8 8 17 6 20 12 C23 6 33 8 32 15 C38 15 38 24 31 24 Z" fill="#FFFFFF" opacity={0.9} />
    </Svg>
  );
}

function XMark({ size }: { size: number }) {
  const sc = useSharedValue(0.4);
  useEffect(() => { sc.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: sc.value }] }));
  const w = size * 0.56;
  return (
    <Animated.View style={st}>
      <Svg width={w} height={w} viewBox="0 0 20 20">
        <Path d="M5 5L15 15M15 5L5 15" stroke="#FFFFFF" strokeWidth={3.6} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

function FaceIn({ size, face }: { size: number; face: CharId }) {
  return (
    <View style={{ position: 'absolute', width: size * 1.04, height: size * 1.04 }}>
      <StampPop size={size * 1.04}>
        <Image source={FACES[face]} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={0} />
      </StampPop>
    </View>
  );
}

/**
 * Wrong placement (Yazan 2026-11-28: no red flash): the face pops in, shakes "no", and shrinks away, while a small
 * heart cracks in two and floats up out of the tile. Sound + vibration come from the screen.
 */
function MistakeFx({ k, size, x, y, face, color }: { k: number; size: number; x: number; y: number; face: CharId; color: string }) {
  const sc = useSharedValue(0.3);
  const sh = useSharedValue(0);
  const op = useSharedValue(1);
  const hy = useSharedValue(0);
  const split = useSharedValue(0);
  const hop = useSharedValue(0);
  useEffect(() => {
    sc.value = withSequence(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }), withDelay(330, withTiming(0.2, { duration: 220, easing: Easing.in(Easing.quad) })));
    sh.value = withDelay(150, withSequence(...[1, -1, 0.8, -0.8, 0.4, 0].map((v) => withTiming(v, { duration: 55 }))));
    op.value = withDelay(560, withTiming(0, { duration: 200 }));
    hop.value = withSequence(withTiming(1, { duration: 120 }), withDelay(480, withTiming(0, { duration: 220 })));
    hy.value = withTiming(1, { duration: 820, easing: Easing.out(Easing.quad) });
    split.value = withDelay(260, withTiming(1, { duration: 300, easing: Easing.out(Easing.back(2)) }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const faceSt = useAnimatedStyle(() => ({ opacity: op.value, transform: [{ translateX: sh.value * size * 0.12 }, { scale: sc.value }] }));
  const heartSt = useAnimatedStyle(() => ({ opacity: hop.value, transform: [{ translateY: -hy.value * size * 0.9 }] }));
  const leftSt = useAnimatedStyle(() => ({ transform: [{ translateX: -split.value * 3 * k }, { rotate: `${-split.value * 14}deg` }] }));
  const rightSt = useAnimatedStyle(() => ({ transform: [{ translateX: split.value * 3 * k }, { rotate: `${split.value * 14}deg` }] }));
  const hs = Math.max(16, size * 0.46);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: Math.max(5, size * 0.17), backgroundColor: color }, { opacity: 1 }]} />
      <Animated.View style={[{ width: size * 1.04, height: size * 1.04 }, faceSt]}>
        <Image source={FACES[face]} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={0} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: -hs * 0.2, width: hs, height: hs * 0.92, flexDirection: 'row' }, heartSt]}>
        <Animated.View style={[{ width: hs / 2, height: hs * 0.92, overflow: 'hidden' }, leftSt]}>
          <Svg width={hs} height={hs * 0.92} viewBox="0 0 24 22"><Path d={HEART} fill={RED} stroke="#FFFFFF" strokeWidth={1.6} /></Svg>
        </Animated.View>
        <Animated.View style={[{ width: hs / 2, height: hs * 0.92, overflow: 'hidden' }, rightSt]}>
          <Svg width={hs} height={hs * 0.92} viewBox="0 0 24 22" style={{ marginLeft: -hs / 2 }}><Path d={HEART} fill={RED} stroke="#FFFFFF" strokeWidth={1.6} /></Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
