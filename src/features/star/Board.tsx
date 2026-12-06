import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { FACES } from '@/features/characters/faces';
import { StampPop } from '@/features/game/StampPop';
import { type StarLevel } from './levels';
import type { Paths } from './model';

/** Web only: dragging must not select text. */
const NO_SELECT = { userSelect: 'none' } as object;
const GRID_BG = '#F6EBD7';
const GRID_LINE = '#E4D2B4';

/** White frame around the grid: thinner on big boards so the tiles get the room. */
export const boardPad = (k: number, n: number) => Math.max(4, (n >= 11 ? 5 : 9) * k);

type Props = {
  k: number;
  size: number;
  level: StarLevel;
  /** what is on the board now (during a drag: the drag's view) */
  paths: Paths;
  /** trail being drawn and its end tile (a soft halo under the finger) */
  head: { k: number; cell: number } | null;
  /** pairs linked now: their faces get the stamp motion */
  linked?: boolean[];
  /** every pair is linked but tiles are still empty: they pulse (no text, Yazan 2026-11-28 plan point 5) */
  pulseEmpty: boolean;
  locked?: boolean;
  onDown: (cell: number) => void;
  onMove: (cell: number) => void;
  onUp: () => void;
};

/**
 * Star Links board (approved look B, Yazan 2026-11-28): one joined cream grid with thin lines on a white rounded card.
 * Each pair of faces sits on a full circle of its character's colour. Trails are thick rounded lines in that colour, and
 * the tiles they cover take one even, solid tint of it drawn over the grid lines, so a trail that folds back and forth
 * reads as one smooth band (Yazan 2026-12-06: no halo, no light cuts between parallel strands).
 */
export function Board({ k, size, level, paths, linked, head, pulseEmpty, locked, onDown, onMove, onUp }: Props) {
  const { n } = level;
  const pad = boardPad(k, n);
  const inn = size - pad * 2;
  const t = inn / n;
  const ref = useRef<View>(null);
  const origin = useRef({ x: 0, y: 0 });
  const down = useRef(false);
  // the finger's spot on the grid, for the short line from the trail's end to the finger (only that line redraws)
  const finger = useRef<((p: { x: number; y: number } | null) => void) | null>(null);
  const fingerAt = (e: GestureResponderEvent) => finger.current?.({ x: e.nativeEvent.pageX - origin.current.x - pad, y: e.nativeEvent.pageY - origin.current.y - pad });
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
        fingerAt(e);
      }}
      onResponderMove={(e) => {
        fingerAt(e);
        if (!down.current) { const c = cellAt(e); if (c !== null) { down.current = true; onDown(c); } return; }
        const c = cellAt(e);
        if (c !== null) onMove(c);
      }}
      onResponderRelease={() => { finger.current?.(null); if (down.current) onUp(); down.current = false; }}
      onResponderTerminate={() => { finger.current?.(null); if (down.current) onUp(); down.current = false; }}
      style={{ width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: pad, ...NO_SELECT, boxShadow: `0px ${6 * k}px ${18 * k}px rgba(90,52,32,0.16)` }}
    >
      <View pointerEvents="none" style={{ width: inn, height: inn, borderRadius: 12 * k, overflow: 'hidden', backgroundColor: GRID_BG }}>
        <Svg width={inn} height={inn}>
          <Grid n={n} t={t} inn={inn} k={k} />
          {/* tiles a trail covers take an even tint of its colour, over the grid lines */}
          <Tints own={owner.join(',')} n={n} t={t} colors={level.colors} />
          {head ? <Circle cx={cx(head.cell)} cy={cy(head.cell)} r={t * 0.62} fill={level.colors[head.k]} opacity={0.25} /> : null}
          {paths.map((p, j) =>
            p.length > 1 ? (
              <Trail key={`p${j}`} pts={p.map((c) => `${cx(c)},${cy(c)}`).join(' ')} color={level.colors[j]} w={w} />
            ) : null,
          )}
        </Svg>
        {head ? <FingerTail bind={finger} x={cx(head.cell)} y={cy(head.cell)} t={t} w={w} inn={inn} color={level.colors[head.k]} /> : null}
        {pulseEmpty ? owner.map((o, i) => (o < 0 && !faceAt.has(i) ? <EmptyPulse key={`e${i}`} x={(i % n) * t} y={Math.floor(i / n) * t} t={t} /> : null)) : null}
        {/* the faces on a full circle of the character's colour; a linked pair's faces pop like Moon Camp's stamps */}
        {[...faceAt.entries()].map(([i, j]) => (
          <Face key={`f${i}-${linked?.[j] ? 1 : 0}`} x={cx(i)} y={cy(i)} r={t * 0.44} color={level.colors[j]} face={FACES[level.faces[j]]} pop={!!linked?.[j]} />
        ))}
      </View>
    </View>
  );
}

/** The solid tile colour under a trail: 16% of the trail's colour over the grid's cream. */
const tintOf = (c: string) => {
  const h = (x: string, i: number) => parseInt(x.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(h(GRID_BG, i) + (h(c, i) - h(GRID_BG, i)) * 0.16).toString(16).padStart(2, '0')).join('')}`;
};

const Tints = memo(function Tints({ own, n, t, colors }: { own: string; n: number; t: number; colors: string[] }) {
  const fill = colors.map(tintOf);
  // a hair bigger than the tile so neighbours of the same colour meet without a seam
  return <>{own.split(',').map((v, i) => (v !== '-1' ? <Rect key={`t${i}`} x={(i % n) * t - 0.5} y={Math.floor(i / n) * t - 0.5} width={t + 1} height={t + 1} fill={fill[+v]} /> : null))}</>;
});

const Grid = memo(function Grid({ n, t, inn, k }: { n: number; t: number; inn: number; k: number }) {
  const sw = Math.max(1, 1.5 * k);
  return (
    <>
      {Array.from({ length: n - 1 }, (_, i) => <Line key={`v${i}`} x1={(i + 1) * t} y1={0} x2={(i + 1) * t} y2={inn} stroke={GRID_LINE} strokeWidth={sw} />)}
      {Array.from({ length: n - 1 }, (_, i) => <Line key={`h${i}`} x1={0} y1={(i + 1) * t} x2={inn} y2={(i + 1) * t} stroke={GRID_LINE} strokeWidth={sw} />)}
    </>
  );
});

/**
 * The live end of the trail: a short line from the last tile to the finger, so the trail follows the finger smoothly
 * between tiles (it is never longer than one tile and stays on the board). Only this redraws while the finger moves.
 */
function FingerTail({ bind, x, y, t, w, inn, color }: { bind: { current: ((p: { x: number; y: number } | null) => void) | null }; x: number; y: number; t: number; w: number; inn: number; color: string }) {
  const [p, setP] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => { bind.current = setP; return () => { bind.current = null; }; }, [bind]);
  if (!p) return null;
  let dx = Math.min(inn, Math.max(0, p.x)) - x;
  let dy = Math.min(inn, Math.max(0, p.y)) - y;
  // trails only go up/down/left/right: the line follows the finger's main direction
  if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0;
  const len = Math.hypot(dx, dy);
  if (len < 2) return null;
  const s = Math.min(1, (t * 0.9) / len);
  return (
    <Svg pointerEvents="none" width={inn} height={inn} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Line x1={x} y1={y} x2={x + dx * s} y2={y + dy * s} stroke={color} strokeWidth={w} strokeLinecap="round" />
    </Svg>
  );
}

const Trail = memo(function Trail({ pts, color, w }: { pts: string; color: string; w: number }) {
  return (
    <Polyline points={pts} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  );
});

const Face = memo(function Face({ x, y, r, color, face, pop }: { x: number; y: number; r: number; color: string; face: number; pop: boolean }) {
  const disc = (
    <View style={{ width: r * 2, height: r * 2, borderRadius: r, backgroundColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Image source={face} style={{ width: r * 1.6, height: r * 1.6 }} contentFit="contain" transition={0} />
    </View>
  );
  return <View style={{ position: 'absolute', left: x - r, top: y - r }}>{pop ? <StampPop size={r * 2} sparks={4}>{disc}</StampPop> : disc}</View>;
});

function EmptyPulse({ x, y, t }: { x: number; y: number; t: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 600, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.15 + p.value * 0.45, transform: [{ scale: 0.7 + p.value * 0.15 }] }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: t, height: t, borderRadius: t * 0.25, backgroundColor: '#FFB400' }, st]} />;
}
