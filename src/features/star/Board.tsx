import { Image } from 'expo-image';
import { memo, useEffect, useRef } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { FACES } from '@/features/characters/faces';
import { inner, type StarLevel } from './levels';
import type { Paths } from './model';

/** Web only: dragging must not select text. */
const NO_SELECT = { userSelect: 'none' } as object;
const GRID_BG = '#F6EBD7';
const GRID_LINE = '#E4D2B4';

type Props = {
  k: number;
  size: number;
  level: StarLevel;
  /** what is on the board now (during a drag: the drag's view) */
  paths: Paths;
  /** trail being drawn and its end tile (a soft halo under the finger) */
  head: { k: number; cell: number } | null;
  /** every pair is linked but tiles are still empty: they pulse (no text, Yazan 2026-11-28 plan point 5) */
  pulseEmpty: boolean;
  locked?: boolean;
  onDown: (cell: number) => void;
  onMove: (cell: number) => void;
  onUp: () => void;
};

/**
 * Star Links board (approved look B, Yazan 2026-11-28): one joined cream grid with thin lines on a white rounded card.
 * Each pair of faces sits in circles of its character's colour (inside: a light shade of it). Trails are thick
 * rounded lines in that colour with a soft glow, and the tiles they cover take a faint tint of it.
 */
export function Board({ k, size, level, paths, head, pulseEmpty, locked, onDown, onMove, onUp }: Props) {
  const { n } = level;
  const pad = Math.max(6, 9 * k);
  const inn = size - pad * 2;
  const t = inn / n;
  const ref = useRef<View>(null);
  const origin = useRef({ x: 0, y: 0 });
  const down = useRef(false);
  const measure = () => ref.current?.measureInWindow((x, y) => { origin.current = { x, y }; });
  const cellAt = (e: GestureResponderEvent): number | null => {
    const x = e.nativeEvent.pageX - origin.current.x - pad;
    const y = e.nativeEvent.pageY - origin.current.y - pad;
    const c = Math.floor(x / t);
    const r = Math.floor(y / t);
    if (r < 0 || c < 0 || r >= n || c >= n) return null;
    return r * n + c;
  };
  const cx = (i: number) => (i % n) * t + t / 2;
  const cy = (i: number) => Math.floor(i / n) * t + t / 2;
  const owner = new Array<number>(n * n).fill(-1);
  paths.forEach((p, j) => { for (const c of p) owner[c] = j; });
  const faceAt = new Map<number, number>();
  level.ends.forEach(([a, b], j) => { faceAt.set(a, j); faceAt.set(b, j); });
  const w = t * 0.4;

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
        const c = cellAt(e);
        down.current = c !== null;
        if (c !== null) onDown(c);
      }}
      onResponderMove={(e) => {
        if (!down.current) { const c = cellAt(e); if (c !== null) { down.current = true; onDown(c); } return; }
        const c = cellAt(e);
        if (c !== null) onMove(c);
      }}
      onResponderRelease={() => { if (down.current) onUp(); down.current = false; }}
      onResponderTerminate={() => { if (down.current) onUp(); down.current = false; }}
      style={{ width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: pad, ...NO_SELECT, boxShadow: `0px ${6 * k}px ${18 * k}px rgba(90,52,32,0.16)` }}
    >
      <View pointerEvents="none" style={{ width: inn, height: inn, borderRadius: 12 * k, overflow: 'hidden', backgroundColor: GRID_BG }}>
        <Svg width={inn} height={inn}>
          {/* tiles a trail covers take a faint tint of its colour */}
          {owner.map((o, i) => (o >= 0 ? <Rect key={`t${i}`} x={(i % n) * t} y={Math.floor(i / n) * t} width={t} height={t} fill={level.colors[o]} opacity={0.16} /> : null))}
          {Array.from({ length: n - 1 }, (_, i) => (
            <Line key={`v${i}`} x1={(i + 1) * t} y1={0} x2={(i + 1) * t} y2={inn} stroke={GRID_LINE} strokeWidth={Math.max(1, 1.5 * k)} />
          ))}
          {Array.from({ length: n - 1 }, (_, i) => (
            <Line key={`h${i}`} x1={0} y1={(i + 1) * t} x2={inn} y2={(i + 1) * t} stroke={GRID_LINE} strokeWidth={Math.max(1, 1.5 * k)} />
          ))}
          {head ? <Circle cx={cx(head.cell)} cy={cy(head.cell)} r={t * 0.62} fill={level.colors[head.k]} opacity={0.25} /> : null}
          {paths.map((p, j) =>
            p.length > 1 ? (
              <Trail key={`p${j}`} pts={p.map((c) => `${cx(c)},${cy(c)}`).join(' ')} color={level.colors[j]} w={w} />
            ) : null,
          )}
        </Svg>
        {pulseEmpty ? owner.map((o, i) => (o < 0 && !faceAt.has(i) ? <EmptyPulse key={`e${i}`} x={(i % n) * t} y={Math.floor(i / n) * t} t={t} /> : null)) : null}
        {/* the faces: a circle of the character's colour, a light shade inside, the face on top */}
        {[...faceAt.entries()].map(([i, j]) => (
          <Face key={`f${i}`} x={cx(i)} y={cy(i)} r={t * 0.44} color={level.colors[j]} face={FACES[level.faces[j]]} />
        ))}
      </View>
    </View>
  );
}

const Trail = memo(function Trail({ pts, color, w }: { pts: string; color: string; w: number }) {
  return (
    <>
      <Polyline points={pts} fill="none" stroke={color} strokeWidth={w * 1.7} strokeLinecap="round" strokeLinejoin="round" opacity={0.22} />
      <Polyline points={pts} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
});

const Face = memo(function Face({ x, y, r, color, face }: { x: number; y: number; r: number; color: string; face: number }) {
  return (
    <View style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: r * 1.6, height: r * 1.6, borderRadius: r, backgroundColor: inner(color), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <Image source={face} style={{ width: r * 1.6, height: r * 1.6 }} contentFit="contain" transition={0} />
      </View>
    </View>
  );
});

function EmptyPulse({ x, y, t }: { x: number; y: number; t: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 600, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.15 + p.value * 0.45, transform: [{ scale: 0.7 + p.value * 0.15 }] }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: t, height: t, borderRadius: t * 0.25, backgroundColor: '#FFB400' }, st]} />;
}
