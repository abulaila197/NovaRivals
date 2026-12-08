import { Canvas, Picture, Skia } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useDerivedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { BrickStrip, GearMark, MiniCurtains, PaintEdge } from '@/features/rivals/stays';
import { CHAR_COLOR, lighten } from '@/features/star/levels';
import { scheduleOnRN } from 'react-native-worklets';
import { DX, DY, type Rules } from './model';

/**
 * Crew Route's board (approved look A "colour legs", Yazan 2026-12-03). A white card with a cream grid. Each character
 * sits in a circle of its own colour: grey until your line reaches it, full colour after. The line is thick and round;
 * each leg takes the colour of the character it heads to, and the cells under it a light tint of that colour. Walls
 * are dark brown bars on a cell side; one-way cells carry a brown arrow.
 */
export const boardPad = (k: number) => 9 * k;
const GRID_BG = '#F6EBD7';
const GRID_LINE = '#E4D2B4';
const WALL = '#6B3E22';
const NO_SELECT = { userSelect: 'none' } as object;

/** what the effects put on the board (all optional) */
export type BoardMarks = {
  bubbles?: number[];
  /** cell -> taps still needed */
  bolts?: [number, number][];
  ice?: number[];
  /** taped sides: [cell, side] */
  tape?: [number, number][];
  closedRow?: number | null;
  disco?: number[];
  /** Sovereign: dark except a light round the line's end */
  dark?: boolean;
  /** Pixel: faces drawn on other cells (cell -> face) */
  decoy?: Map<number, CharId> | null;
};

type Props = {
  k: number;
  size: number;
  rules: Rules;
  faces: CharId[];
  line: number[];
  /** stops reached so far */
  reached: number;
  marks: BoardMarks;
  /** rings: scan = Scan helper (red), flash = a helper drew it (white), guide = tutorial (gold) */
  rings?: { scan?: number[]; flash?: number[]; guide?: number[] };
  /** the win: a white flash runs along the line */
  wave?: number | null;
  /** a blocked cell shakes (a new `at` = a new shake) */
  shake?: { cell: number; at: number } | null;
  /** Cortex: the board is drawn flipped (touches follow the drawing) */
  mirror?: boolean;
  locked?: boolean;
  /** a still picture (the game card): drawn with plain shapes, no Skia canvas, no touches */
  still?: boolean;
  onDown: (cell: number) => void;
  onMove: (cell: number) => void;
  onUp: () => void;
};

export function Board({ k, size, rules, faces, line, reached, marks, rings, wave, shake, mirror, locked, still, onDown, onMove, onUp }: Props) {
  const n = rules.n;
  const pad = boardPad(k);
  const inn = size - pad * 2;
  const T = inn / n;
  const cx = (i: number) => (i % n) * T + T / 2;
  const cy = (i: number) => Math.floor(i / n) * T + T / 2;

  // each line cell's colour: the character its leg heads to (a character's own cell: that character)
  const colOf: string[] = [];
  let got = 0;
  for (const c of line) {
    const s = rules.stopAt[c];
    if (s && s === got + 1) { got++; colOf.push(CHAR_COLOR[faces[s - 1]]); } else colOf.push(CHAR_COLOR[faces[Math.min(got, faces.length - 1)]]);
  }
  const w = T * 0.42;
  const head = line[line.length - 1];

  // Since 2026-12-08 (Yazan: smooth games) the grid, tints, arrows, line and walls are one Skia picture redrawn on the
  // UI thread only when the line changes, and the finger is read there too: the line's live end follows it, and the
  // game hears only when the finger enters a new cell.
  const lineSV = useSharedValue<{ cells: number[]; cols: string[]; tints: string[] }>({ cells: [], cols: [], tints: [] });
  const lineKey = line.join(',');
  const colKey = colOf.join(',');
  useEffect(() => { lineSV.value = { cells: line, cols: colOf, tints: colOf.map((c) => lighten(c, 0.8)) }; }, [lineKey, colKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const finger = useSharedValue<{ x: number; y: number } | null>(null);
  const walls = useMemo(() => {
    const out: number[] = [];
    for (let c = 0; c < n * n; c++) for (const d of [1, 2]) if (rules.wall[c * 4 + d]) out.push(c, d);
    return out;
  }, [rules, n]);
  const arrows = useMemo(() => {
    const out: number[] = [];
    for (let c = 0; c < n * n; c++) if (rules.arrow[c]) out.push(c, rules.arrow[c] - 1);
    return out;
  }, [rules, n]);
  const gridW = Math.max(1, 1.5 * k);
  const wallW = Math.max(4, T * 0.12);
  const picture = useDerivedValue(() => {
    const rec = Skia.PictureRecorder();
    const c = rec.beginRecording(Skia.XYWHRect(0, 0, inn, inn));
    const L = lineSV.value;
    const p = Skia.Paint();
    p.setAntiAlias(true);
    // tiles under the line: a light tint of its leg's colour, then the grid lines
    for (let j = 0; j < L.cells.length; j++) {
      const v = L.cells[j];
      p.setColor(Skia.Color(L.tints[j]));
      c.drawRect(Skia.XYWHRect((v % n) * T, Math.floor(v / n) * T, T, T), p);
    }
    p.setColor(Skia.Color(GRID_LINE));
    for (let i = 1; i < n; i++) { c.drawRect(Skia.XYWHRect(i * T - gridW / 2, 0, gridW, inn), p); c.drawRect(Skia.XYWHRect(0, i * T - gridW / 2, inn, gridW), p); }
    const st = Skia.Paint();
    st.setAntiAlias(true);
    st.setStyle(1);
    st.setStrokeCap(1);
    st.setStrokeJoin(1);
    // one-way cells: a chevron (brown; white once the line runs over it)
    for (let i = 0; i < arrows.length; i += 2) {
      const cell = arrows[i];
      const on = L.cells.indexOf(cell) >= 0;
      const ch = Skia.Path.Make();
      ch.moveTo(-T * 0.26, T * 0.1); ch.lineTo(0, -T * 0.18); ch.lineTo(T * 0.26, T * 0.1);
      st.setStrokeWidth(T * 0.11);
      st.setColor(Skia.Color(on ? '#FFFFFF' : '#8A5A3A'));
      st.setAlphaf(on ? 0.95 : 0.8);
      c.save();
      c.translate((cell % n) * T + T / 2, Math.floor(cell / n) * T + T / 2);
      c.rotate(arrows[i + 1] * 90, 0, 0);
      c.drawPath(ch, st);
      c.restore();
    }
    st.setAlphaf(1);
    // the line: each step in its leg's colour, a soft glow under it
    const cs = L.cells;
    for (let pass = 0; pass < 2; pass++) {
      st.setStrokeWidth(pass ? w : w + T * 0.16);
      st.setAlphaf(pass ? 1 : 0.22);
      for (let j = 1; j < cs.length; j++) {
        st.setColor(Skia.Color(L.cols[j]));
        st.setAlphaf(pass ? 1 : 0.22);
        c.drawLine((cs[j - 1] % n) * T + T / 2, Math.floor(cs[j - 1] / n) * T + T / 2, (cs[j] % n) * T + T / 2, Math.floor(cs[j] / n) * T + T / 2, st);
      }
    }
    // the live end: a short line from the last cell toward the finger (never longer than a cell)
    const f = finger.value;
    const hd = cs.length ? cs[cs.length - 1] : -1;
    if (hd >= 0 && f) {
      const x = (hd % n) * T + T / 2, y = Math.floor(hd / n) * T + T / 2;
      let dx = Math.min(inn, Math.max(0, f.x)) - x;
      let dy = Math.min(inn, Math.max(0, f.y)) - y;
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0;
      const len = Math.hypot(dx, dy);
      if (len >= 2) {
        const s2 = Math.min(1, (T * 0.9) / len);
        st.setStrokeWidth(w);
        st.setColor(Skia.Color(L.cols[cs.length - 1]));
        c.drawLine(x, y, x + dx * s2, y + dy * s2, st);
      }
    }
    // walls: a dark bar on a cell side
    st.setColor(Skia.Color(WALL));
    st.setStrokeWidth(wallW);
    for (let i = 0; i < walls.length; i += 2) {
      const cell = walls[i], d = walls[i + 1];
      const x = cell % n, y = Math.floor(cell / n);
      if (d === 1) c.drawLine((x + 1) * T, y * T + 2 * k, (x + 1) * T, (y + 1) * T - 2 * k, st);
      else c.drawLine(x * T + 2 * k, (y + 1) * T, (x + 1) * T - 2 * k, (y + 1) * T, st);
    }
    // the line's end: a white dot ringed in the leg's colour
    if (hd >= 0) {
      const x = (hd % n) * T + T / 2, y = Math.floor(hd / n) * T + T / 2;
      p.setColor(Skia.Color('#FFFFFF'));
      c.drawCircle(x, y, w * 0.62, p);
      st.setColor(Skia.Color(L.cols[cs.length - 1]));
      const bw = Math.max(2.5, w * 0.2);
      st.setStrokeWidth(bw);
      c.drawCircle(x, y, w * 0.62 - bw / 2, st);
    }
    return rec.finishRecordingAsPicture();
  });

  // the finger on the UI thread: the game only hears when it enters a new cell (Cortex: the board is drawn flipped,
  // so touches flip too)
  const live = useRef({ onDown, onMove, onUp });
  live.current = { onDown, onMove, onUp };
  const jsDown = useCallback((c: number) => live.current.onDown(c), []);
  const jsMove = useCallback((c: number) => live.current.onMove(c), []);
  const jsUp = useCallback(() => live.current.onUp(), []);
  const down = useSharedValue(false);
  const lastCell = useSharedValue(-1);
  const pan = useMemo(() => {
    const at = (ex: number, ey: number) => {
      'worklet';
      const x = mirror ? inn - (ex - pad) : ex - pad;
      return { x, y: ey - pad };
    };
    const cellOf = (x: number, y: number) => {
      'worklet';
      const c = Math.floor(x / T), r = Math.floor(y / T);
      return r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c;
    };
    return Gesture.Pan()
      .minDistance(0)
      .maxPointers(1)
      .shouldCancelWhenOutside(false)
      .enabled(!locked && !still)
      .onBegin((e) => {
        const q = at(e.x, e.y);
        const c = cellOf(q.x, q.y);
        down.value = c >= 0;
        lastCell.value = c;
        finger.value = q;
        if (c >= 0) scheduleOnRN(jsDown, c);
      })
      .onUpdate((e) => {
        const q = at(e.x, e.y);
        finger.value = q;
        const c = cellOf(q.x, q.y);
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
  }, [n, T, pad, inn, mirror, locked, still]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <GestureDetector gesture={pan}>
    <View
      testID="board"
      style={{ width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: pad, ...NO_SELECT, boxShadow: `0px ${6 * k}px ${18 * k}px rgba(90,52,32,0.16)` }}
    >
      <View pointerEvents="none" style={{ width: inn, height: inn, borderRadius: 13 * k, overflow: 'hidden', backgroundColor: GRID_BG, transform: mirror ? [{ scaleX: -1 }] : undefined }}>
        {still ? (
          <Svg width={inn} height={inn}>
            <Tints line={lineKey} cols={colKey} n={n} T={T} />
            <Grid n={n} T={T} inn={inn} k={k} />
            <Arrows rules={rules} T={T} line={line} />
            <Legs line={lineKey} cols={colKey} n={n} T={T} w={w} />
            <Walls rules={rules} T={T} k={k} />
          </Svg>
        ) : (
          <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: inn, height: inn }}>
            <Picture picture={picture} />
          </Canvas>
        )}
        {marks.tape?.length ? (
          <Svg width={inn} height={inn} style={{ position: 'absolute', left: 0, top: 0 }}>
            {marks.tape.map(([c, d], j) => <PaintEdge key={`t${j}`} c={c} d={d} n={n} T={T} j={j} DX={DX} DY={DY} />)}
          </Svg>
        ) : null}
        {marks.closedRow !== null && marks.closedRow !== undefined ? <BrickStrip y={marks.closedRow * T} w={inn} h={T} /> : null}
        {still ? <View style={{ position: 'absolute', left: cx(head) - w * 0.62, top: cy(head) - w * 0.62, width: w * 1.24, height: w * 1.24, borderRadius: w, backgroundColor: '#FFFFFF', borderWidth: Math.max(2.5, w * 0.2), borderColor: colOf[colOf.length - 1] }} /> : null}
        {/* the characters */}
        {rules.stopCells.map((c, j) => {
          const shown = marks.decoy?.get(c) ?? faces[j];
          return <Stop key={`s${c}`} x={cx(c)} y={cy(c)} r={T * 0.42} face={shown} on={j < reached} k={k} />;
        })}
        {(marks.bubbles ?? []).map((c) => <Bubble key={`b${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} />)}
        {(marks.bolts ?? []).map(([c, left]) => <GearMark key={`o${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} loose={left < 2} />)}
        {(marks.ice ?? []).map((c) => <Ice key={`i${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} />)}
        {marks.disco?.length ? <MiniCurtains cells={marks.disco} n={n} T={T} /> : null}
        {marks.dark ? <Dark inn={inn} x={cx(head)} y={cy(head)} r={T * 1.7} /> : null}
        {wave ? line.map((c, j) => <WaveCell key={`w${wave}-${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} delay={j * Math.min(35, 1400 / line.length)} />) : null}
        {rings?.scan?.map((c) => <Ring key={`rs${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} color="#E8454F" />)}
        {rings?.flash?.map((c) => <Ring key={`rf${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} color="#FFFFFF" soft />)}
        {rings?.guide?.map((c) => <Ring key={`rg${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} color="#FFB400" />)}
        {shake ? <Shake key={`k${shake.at}`} x={(shake.cell % n) * T} y={Math.floor(shake.cell / n) * T} T={T} /> : null}
      </View>
    </View>
    </GestureDetector>
  );
}

const Tints = memo(function Tints({ line, cols, n, T }: { line: string; cols: string; n: number; T: number }) {
  if (!line) return null;
  const cs = cols.split(',');
  return <>{line.split(',').map((v, j) => <Rect key={`t${v}`} x={(+v % n) * T} y={Math.floor(+v / n) * T} width={T} height={T} fill={lighten(cs[j], 0.8)} />)}</>;
});

const Grid = memo(function Grid({ n, T, inn, k }: { n: number; T: number; inn: number; k: number }) {
  const sw = Math.max(1, 1.5 * k);
  return (
    <>
      {Array.from({ length: n - 1 }, (_, i) => <Line key={`v${i}`} x1={(i + 1) * T} y1={0} x2={(i + 1) * T} y2={inn} stroke={GRID_LINE} strokeWidth={sw} />)}
      {Array.from({ length: n - 1 }, (_, i) => <Line key={`h${i}`} x1={0} y1={(i + 1) * T} x2={inn} y2={(i + 1) * T} stroke={GRID_LINE} strokeWidth={sw} />)}
    </>
  );
});

/** the line: one piece per step in its leg's colour, a soft glow under it */
const Legs = memo(function Legs({ line, cols, n, T, w }: { line: string; cols: string; n: number; T: number; w: number }) {
  const cs = cols.split(',');
  const cells = line.split(',').map(Number);
  const p = (c: number) => [(c % n) * T + T / 2, Math.floor(c / n) * T + T / 2];
  const segs = cells.slice(1).map((c, j) => { const [x1, y1] = p(cells[j]); const [x2, y2] = p(c); return { x1, y1, x2, y2, col: cs[j + 1] }; });
  return (
    <>
      {segs.map((s, j) => <Line key={`g${j}`} {...s} stroke={s.col} strokeWidth={w + T * 0.16} strokeLinecap="round" opacity={0.22} />)}
      {segs.map((s, j) => <Line key={`l${j}`} {...s} stroke={s.col} strokeWidth={w} strokeLinecap="round" />)}
    </>
  );
});

/** walls: a dark bar on a cell side */
function Walls({ rules, T, k }: { rules: Rules; T: number; k: number }) {
  const n = rules.n;
  const out: React.ReactElement[] = [];
  const bw = Math.max(4, T * 0.12);
  for (let c = 0; c < n * n; c++) for (const d of [1, 2]) {
    if (!rules.wall[c * 4 + d]) continue;
    const x = c % n, y = Math.floor(c / n);
    if (d === 1) out.push(<Line key={`${c}-${d}`} x1={(x + 1) * T} y1={y * T + 2 * k} x2={(x + 1) * T} y2={(y + 1) * T - 2 * k} stroke={WALL} strokeWidth={bw} strokeLinecap="round" />);
    else out.push(<Line key={`${c}-${d}`} x1={x * T + 2 * k} y1={(y + 1) * T} x2={(x + 1) * T - 2 * k} y2={(y + 1) * T} stroke={WALL} strokeWidth={bw} strokeLinecap="round" />);
  }
  return <>{out}</>;
}

/** one-way cells: a chevron arrow (brown; white once the line runs over it) */
function Arrows({ rules, T, line }: { rules: Rules; T: number; line: number[] }) {
  const n = rules.n;
  const on = new Set(line);
  const out: React.ReactElement[] = [];
  for (let c = 0; c < n * n; c++) {
    const a = rules.arrow[c];
    if (!a) continue;
    const d = a - 1;
    const x = (c % n) * T + T / 2, y = Math.floor(c / n) * T + T / 2;
    const ang = [0, 90, 180, 270][d];
    out.push(
      <G key={c} transform={`translate(${x} ${y}) rotate(${ang})`}>
        <Path d={`M${-T * 0.26} ${T * 0.1} L0 ${-T * 0.18} L${T * 0.26} ${T * 0.1}`} stroke={on.has(c) ? '#FFFFFF' : '#8A5A3A'} strokeWidth={T * 0.11} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={on.has(c) ? 0.95 : 0.8} />
      </G>,
    );
  }
  return <>{out}</>;
}

/** Kit's caution tape over a cell side */

/** a character on the board: a circle of its colour, grey stamp until reached, full colour after */
const Stop = memo(function Stop({ x, y, r, face, on, k }: { x: number; y: number; r: number; face: CharId; on: boolean; k: number }) {
  const col = CHAR_COLOR[face];
  const pop = useSharedValue(1);
  useEffect(() => { if (on) pop.value = withSequence(withTiming(1.22, { duration: 120 }), withTiming(1, { duration: 220, easing: Easing.out(Easing.back(2)) })); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: on ? col : '#FFFFFF', borderWidth: Math.max(2, r * (on ? 0.16 : 0.1)), borderColor: on ? col : lighten(col, 0.35), alignItems: 'center', justifyContent: 'center', boxShadow: on ? `0px 0px ${6 * k}px ${col}` : undefined }, st]}>
      <Image source={on ? FACES[face] : CHAR_BY_ID[face].grey} style={{ width: r * 1.62, height: r * 1.62 }} contentFit="contain" transition={0} />
    </Animated.View>
  );
});

function Bubble({ x, y, T }: { x: number; y: number; T: number }) {
  const b = useSharedValue(0);
  useEffect(() => { b.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 0.94 + b.value * 0.08 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: T, height: T }, st]}>
      <Svg width={T} height={T} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={44} fill="#AEE3F7" opacity={0.75} stroke="#FFFFFF" strokeWidth={5} />
        <Circle cx={34} cy={32} r={10} fill="#FFFFFF" opacity={0.9} />
      </Svg>
    </Animated.View>
  );
}
function Ice({ x, y, T }: { x: number; y: number; T: number }) {
  return (
    <Svg width={T} height={T} viewBox="0 0 100 100" style={{ position: 'absolute', left: x, top: y }}>
      <Rect x={5} y={5} width={90} height={90} rx={14} fill="#BDE9FF" opacity={0.85} stroke="#FFFFFF" strokeWidth={4} />
      <Path d="M20 30 L40 18 M60 82 L84 64 M70 20 L84 34" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}
/** Sovereign's dark: the board is dark except a soft light round the line's end */
function Dark({ inn, x, y, r }: { inn: number; x: number; y: number; r: number }) {
  return (
    <Svg width={inn} height={inn} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Path d={`M0 0H${inn}V${inn}H0Z M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0Z`} fill="#0A081E" opacity={0.9} fillRule="evenodd" />
      <Circle cx={x} cy={y} r={r} fill="none" stroke="#0A081E" strokeWidth={r * 0.5} opacity={0.45} />
    </Svg>
  );
}
function WaveCell({ x, y, T, delay }: { x: number; y: number; T: number; delay: number }) {
  const a = useSharedValue(0);
  useEffect(() => { a.value = withDelay(delay, withSequence(withTiming(1, { duration: 140 }), withTiming(0, { duration: 380 }))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: a.value * 0.75 }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: T, height: T, backgroundColor: '#FFFFFF' }, st]} />;
}
function Ring({ x, y, T, color, soft }: { x: number; y: number; T: number; color: string; soft?: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.55 + p.value * 0.45 }));
  return <Animated.View style={[{ position: 'absolute', left: x + 2, top: y + 2, width: T - 4, height: T - 4, borderRadius: T * 0.22, borderWidth: Math.max(2.5, T * 0.08), borderColor: color, backgroundColor: soft ? 'rgba(255,255,255,0.35)' : undefined }, st]} />;
}
/** a blocked cell: a short red flash and a shake */
function Shake({ x, y, T }: { x: number; y: number; T: number }) {
  const s = useSharedValue(0);
  const o = useSharedValue(1);
  useEffect(() => {
    s.value = withSequence(withTiming(1, { duration: 50 }), withTiming(-1, { duration: 70 }), withTiming(0.6, { duration: 60 }), withTiming(0, { duration: 60 }));
    o.value = withDelay(200, withTiming(0, { duration: 300 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: s.value * T * 0.09 }] }));
  return <Animated.View style={[{ position: 'absolute', left: x + 3, top: y + 3, width: T - 6, height: T - 6, borderRadius: T * 0.22, borderWidth: Math.max(2.5, T * 0.08), borderColor: '#E8454F', backgroundColor: 'rgba(232,69,79,0.18)' }, st]} />;
}
