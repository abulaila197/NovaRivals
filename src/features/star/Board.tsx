import { Image } from 'expo-image';
import { Canvas, Picture, Skia } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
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
 * Since 2026-12-07 (smooth games) the grid, tints and trails are one Skia picture redrawn on the UI thread only when
 * they change, and the finger is read there too: the trail's live end follows it with no app-thread work, and the game
 * hears only when the finger enters a new tile.
 */
export function Board({ k, size, level, paths, linked, head, pulseEmpty, locked, onDown, onMove, onUp }: Props) {
  const { n } = level;
  const pad = boardPad(k, n);
  const inn = size - pad * 2;
  const t = inn / n;
  const cx = (i: number) => (i % n) * t + t / 2;
  const cy = (i: number) => Math.floor(i / n) * t + t / 2;
  const owner = new Array<number>(n * n).fill(-1);
  paths.forEach((p, j) => { for (const c of p) owner[c] = j; });
  const faceAt = new Map<number, number>();
  level.ends.forEach(([a, b], j) => { faceAt.set(a, j); faceAt.set(b, j); });
  const w = t * 0.4;

  // what the Skia board draws: the board's state comes from the game; the finger is read on the UI thread
  const pathsSV = useSharedValue<number[][]>(paths);
  const headSV = useSharedValue<{ k: number; cell: number } | null>(head);
  const finger = useSharedValue<{ x: number; y: number } | null>(null);
  useEffect(() => { pathsSV.value = paths; }, [paths]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { headSV.value = head; }, [head?.k, head?.cell]); // eslint-disable-line react-hooks/exhaustive-deps
  const colors = level.colors;
  const tints = useMemo(() => colors.map(tintOf), [colors]);
  const lineW = Math.max(1, 1.5 * k);
  const picture = useDerivedValue(() => {
    const rec = Skia.PictureRecorder();
    const c = rec.beginRecording(Skia.XYWHRect(0, 0, inn, inn));
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(Skia.Color(GRID_LINE));
    for (let i = 1; i < n; i++) { c.drawRect(Skia.XYWHRect(i * t - lineW / 2, 0, lineW, inn), p); c.drawRect(Skia.XYWHRect(0, i * t - lineW / 2, inn, lineW), p); }
    const ps = pathsSV.value;
    // tiles a trail covers take an even tint of its colour, over the grid lines (a hair bigger: no seams)
    for (let j = 0; j < ps.length; j++) {
      p.setColor(Skia.Color(tints[j]));
      for (const cell of ps[j]) c.drawRect(Skia.XYWHRect((cell % n) * t - 0.5, Math.floor(cell / n) * t - 0.5, t + 1, t + 1), p);
    }
    const hd = headSV.value;
    if (hd) {
      p.setColor(Skia.Color(colors[hd.k]));
      p.setAlphaf(0.25);
      c.drawCircle((hd.cell % n) * t + t / 2, Math.floor(hd.cell / n) * t + t / 2, t * 0.62, p);
      p.setAlphaf(1);
    }
    const st = Skia.Paint();
    st.setAntiAlias(true);
    st.setStyle(1);
    st.setStrokeWidth(w);
    st.setStrokeCap(1);
    st.setStrokeJoin(1);
    for (let j = 0; j < ps.length; j++) {
      const q = ps[j];
      if (q.length < 2) continue;
      const path = Skia.Path.Make();
      path.moveTo((q[0] % n) * t + t / 2, Math.floor(q[0] / n) * t + t / 2);
      for (let i = 1; i < q.length; i++) path.lineTo((q[i] % n) * t + t / 2, Math.floor(q[i] / n) * t + t / 2);
      st.setColor(Skia.Color(colors[j]));
      c.drawPath(path, st);
    }
    // the live end of the trail: a short line from the last tile toward the finger (never longer than a tile)
    const f = finger.value;
    if (hd && f) {
      const x = (hd.cell % n) * t + t / 2, y = Math.floor(hd.cell / n) * t + t / 2;
      let dx = Math.min(inn, Math.max(0, f.x)) - x;
      let dy = Math.min(inn, Math.max(0, f.y)) - y;
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0;
      const len = Math.hypot(dx, dy);
      if (len >= 2) {
        const s2 = Math.min(1, (t * 0.9) / len);
        st.setColor(Skia.Color(colors[hd.k]));
        c.drawLine(x, y, x + dx * s2, y + dy * s2, st);
      }
    }
    return rec.finishRecordingAsPicture();
  });

  // the finger on the UI thread: the game only hears when it enters a new tile
  const live = useRef({ onDown, onMove, onUp });
  live.current = { onDown, onMove, onUp };
  const jsDown = useCallback((c: number) => live.current.onDown(c), []);
  const jsMove = useCallback((c: number) => live.current.onMove(c), []);
  const jsUp = useCallback(() => live.current.onUp(), []);
  const down = useSharedValue(false);
  const lastCell = useSharedValue(-1);
  const pan = useMemo(() => {
    const cellOf = (x: number, y: number) => {
      'worklet';
      const c = Math.floor(x / t), r = Math.floor(y / t);
      return r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c;
    };
    return Gesture.Pan()
      .minDistance(0)
      .maxPointers(1)
      .shouldCancelWhenOutside(false)
      .enabled(!locked)
      .onBegin((e) => {
        const x = e.x - pad, y = e.y - pad;
        const c = cellOf(x, y);
        down.value = c >= 0;
        lastCell.value = c;
        finger.value = { x, y };
        if (c >= 0) scheduleOnRN(jsDown, c);
      })
      .onUpdate((e) => {
        const x = e.x - pad, y = e.y - pad;
        finger.value = { x, y };
        const c = cellOf(x, y);
        if (c < 0 || c === lastCell.value) return;
        lastCell.value = c;
        if (!down.value) { down.value = true; scheduleOnRN(jsDown, c); return; }
        scheduleOnRN(jsMove, c);
      })
      .onFinalize(() => {
        finger.value = null;
        if (down.value) scheduleOnRN(jsUp);
        down.value = false;
      });
  }, [n, t, pad, locked]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <GestureDetector gesture={pan}>
    <View
      testID="board"
      style={{ width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: pad, ...NO_SELECT, boxShadow: `0px ${6 * k}px ${18 * k}px rgba(90,52,32,0.16)` }}
    >
      <View pointerEvents="none" style={{ width: inn, height: inn, borderRadius: 12 * k, overflow: 'hidden', backgroundColor: GRID_BG }}>
        <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: inn, height: inn }}>
          <Picture picture={picture} />
        </Canvas>
        {pulseEmpty ? owner.map((o, i) => (o < 0 && !faceAt.has(i) ? <EmptyPulse key={`e${i}`} x={(i % n) * t} y={Math.floor(i / n) * t} t={t} /> : null)) : null}
        {/* the faces on a full circle of the character's colour; a linked pair's faces pop like Moon Camp's stamps */}
        {[...faceAt.entries()].map(([i, j]) => (
          <Face key={`f${i}-${linked?.[j] ? 1 : 0}`} x={cx(i)} y={cy(i)} r={t * 0.44} color={level.colors[j]} face={FACES[level.faces[j]]} pop={!!linked?.[j]} />
        ))}
      </View>
    </View>
    </GestureDetector>
  );
}

/** The solid tile colour under a trail: 16% of the trail's colour over the grid's cream. */
const tintOf = (c: string) => {
  const h = (x: string, i: number) => parseInt(x.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(h(GRID_BG, i) + (h(c, i) - h(GRID_BG, i)) * 0.16).toString(16).padStart(2, '0')).join('')}`;
};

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
