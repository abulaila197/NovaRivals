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
import { emptyTiles, type Paths } from './model';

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
  const holes = pulseEmpty ? emptyTiles(level, paths) : [];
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
  // Free play's new things (Yazan 2026-12-13): walls, side tunnels (wrap), bridges
  const extra = useMemo(() => {
    const walls: number[] = [];
    for (const [a0, b0] of level.walls ?? []) {
      const a = Math.min(a0, b0), b = Math.max(a0, b0);
      const r = Math.floor(a / n), c = a % n, m = t * 0.06;
      if (b === a + 1) walls.push((c + 1) * t, r * t + m, (c + 1) * t, (r + 1) * t - m);
      else walls.push(c * t + m, (r + 1) * t, (c + 1) * t - m, (r + 1) * t);
    }
    // per wrap tile: the way out (0 right, 1 left, 2 down, 3 up) and its partner
    const wrapTo = new Array<number>(n * n * 4).fill(-1);
    const wrapOut: number[] = [];
    for (const [a, b] of level.wraps ?? []) {
      for (const [x, y] of [[a, b], [b, a]]) {
        const across = Math.floor(x / n) === Math.floor(y / n);
        const dir = across ? (x % n === n - 1 ? 0 : 1) : Math.floor(x / n) === n - 1 ? 2 : 3;
        wrapTo[x * 4 + dir] = y;
        wrapOut.push(x, dir);
      }
    }
    return { walls, wrapTo, wrapOut, bridges: level.bridges ?? [] };
  }, [level, n, t]);
  const picture = useDerivedValue(() => {
    const rec = Skia.PictureRecorder();
    const c = rec.beginRecording(Skia.XYWHRect(0, 0, inn, inn));
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(Skia.Color(GRID_LINE));
    for (let i = 1; i < n; i++) { c.drawRect(Skia.XYWHRect(i * t - lineW / 2, 0, lineW, inn), p); c.drawRect(Skia.XYWHRect(0, i * t - lineW / 2, inn, lineW), p); }
    const ps = pathsSV.value;
    // tiles a trail covers take an even tint of its colour, over the grid lines (a hair bigger: no seams)
    const br = extra.bridges;
    for (let j = 0; j < ps.length; j++) {
      p.setColor(Skia.Color(tints[j]));
      for (const cell of ps[j]) if (br.indexOf(cell) < 0) c.drawRect(Skia.XYWHRect((cell % n) * t - 0.5, Math.floor(cell / n) * t - 0.5, t + 1, t + 1), p);
    }
    // a bridge tile: a stone square under the crossing
    p.setColor(Skia.Color('#E2CFAE'));
    for (let b = 0; b < br.length; b++) c.drawRRect(Skia.RRectXY(Skia.XYWHRect((br[b] % n) * t + t * 0.04, Math.floor(br[b] / n) * t + t * 0.04, t * 0.92, t * 0.92), t * 0.16, t * 0.16), p);
    // side tunnels: a violet mouth on the outer edge of each wrap tile
    p.setColor(Skia.Color('#8E5BD6'));
    const wo = extra.wrapOut;
    for (let q = 0; q < wo.length; q += 2) {
      const x0 = (wo[q] % n) * t, y0 = Math.floor(wo[q] / n) * t, d = wo[q + 1], th = t * 0.14;
      const rr = d === 0 ? Skia.XYWHRect(x0 + t - th, y0 + t * 0.15, th, t * 0.7) : d === 1 ? Skia.XYWHRect(x0, y0 + t * 0.15, th, t * 0.7) : d === 2 ? Skia.XYWHRect(x0 + t * 0.15, y0 + t - th, t * 0.7, th) : Skia.XYWHRect(x0 + t * 0.15, y0, t * 0.7, th);
      c.drawRRect(Skia.RRectXY(rr, th / 2, th / 2), p);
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
      for (let i = 1; i < q.length; i++) {
        const ax = (q[i - 1] % n) * t + t / 2, ay = Math.floor(q[i - 1] / n) * t + t / 2;
        const bx = (q[i] % n) * t + t / 2, by = Math.floor(q[i] / n) * t + t / 2;
        // round the side (wrap): out past one edge, in from the other
        if (Math.abs(ax - bx) > t * 1.5 || Math.abs(ay - by) > t * 1.5) {
          const sx = Math.abs(ax - bx) > t * 1.5 ? Math.sign(ax - bx) : 0, sy = Math.abs(ay - by) > t * 1.5 ? Math.sign(ay - by) : 0;
          path.lineTo(ax + sx * t, ay + sy * t);
          path.moveTo(bx - sx * t, by - sy * t);
        }
        path.lineTo(bx, by);
      }
      st.setColor(Skia.Color(colors[j]));
      c.drawPath(path, st);
    }
    // bridges: rails over the trail going down, then the trail going across on top
    for (let b = 0; b < br.length; b++) {
      const T = br[b], x0 = (T % n) * t, ym = Math.floor(T / n) * t + t / 2;
      p.setColor(Skia.Color('#8A5A2E'));
      c.drawRect(Skia.XYWHRect(x0 + t * 0.06, ym - t * 0.33, t * 0.88, t * 0.07), p);
      c.drawRect(Skia.XYWHRect(x0 + t * 0.06, ym + t * 0.26, t * 0.88, t * 0.07), p);
      p.setColor(Skia.Color('#E2CFAE'));
      c.drawRect(Skia.XYWHRect(x0 + t * 0.06, ym - t * 0.26, t * 0.88, t * 0.52), p);
      for (let j = 0; j < ps.length; j++) {
        const q = ps[j];
        const i = q.indexOf(T);
        if (i < 0) continue;
        const o = i > 0 ? q[i - 1] : q[i + 1];
        if (o === undefined || Math.floor(o / n) !== Math.floor(T / n)) continue;
        st.setColor(Skia.Color(colors[j]));
        // only the halves the trail really has (it may end on the bridge while drawing)
        const l = Math.min(o, i + 1 < q.length ? q[i + 1] : T), r2 = Math.max(o, i + 1 < q.length ? q[i + 1] : T);
        c.drawLine(l < T ? x0 - t * 0.02 : x0 + t / 2, ym, r2 > T ? x0 + t * 1.02 : x0 + t / 2, ym, st);
      }
    }
    // walls
    const ws = extra.walls;
    if (ws.length) {
      const wp = Skia.Paint();
      wp.setAntiAlias(true);
      wp.setStyle(1);
      wp.setStrokeCap(1);
      wp.setStrokeWidth(Math.max(3, t * 0.13));
      wp.setColor(Skia.Color('#5A3420'));
      for (let q = 0; q < ws.length; q += 4) c.drawLine(ws[q], ws[q + 1], ws[q + 2], ws[q + 3], wp);
    }
    // the live end of the trail: a short line from the last tile toward the finger (never longer than a tile)
    const f = finger.value;
    if (hd && f) {
      const x = (hd.cell % n) * t + t / 2, y = Math.floor(hd.cell / n) * t + t / 2;
      let dx = Math.min(inn, Math.max(0, f.x)) - x;
      let dy = Math.min(inn, Math.max(0, f.y)) - y;
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0;
      const len = Math.hypot(dx, dy);
      if (len >= 2 && len < t * 2) {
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
  const wrapTo = extra.wrapTo;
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
        // off the edge at a side tunnel: the trail comes in on the other side
        if (c < 0 && down.value && lastCell.value >= 0) {
          const dir = x >= inn ? 0 : x < 0 ? 1 : y >= inn ? 2 : 3;
          const to = wrapTo[lastCell.value * 4 + dir];
          if (to >= 0) { lastCell.value = to; scheduleOnRN(jsMove, to); }
          return;
        }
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
  }, [n, t, pad, locked, wrapTo]); // eslint-disable-line react-hooks/exhaustive-deps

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
        {holes.map((i) => (!faceAt.has(i) ? <EmptyPulse key={`e${i}`} x={(i % n) * t} y={Math.floor(i / n) * t} t={t} /> : null))}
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
