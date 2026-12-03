import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { CHAR_COLOR, lighten } from '@/features/star/levels';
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
  onDown: (cell: number) => void;
  onMove: (cell: number) => void;
  onUp: () => void;
};

export function Board({ k, size, rules, faces, line, reached, marks, rings, wave, shake, mirror, locked, onDown, onMove, onUp }: Props) {
  const n = rules.n;
  const pad = boardPad(k);
  const inn = size - pad * 2;
  const T = inn / n;
  const ref = useRef<View>(null);
  const origin = useRef({ x: 0, y: 0 });
  const down = useRef(false);
  const measure = () => ref.current?.measureInWindow((x, y) => { origin.current = { x, y }; });
  const cellAt = (e: GestureResponderEvent): number | null => {
    let x = e.nativeEvent.pageX - origin.current.x - pad;
    const y = e.nativeEvent.pageY - origin.current.y - pad;
    if (mirror) x = inn - x;
    const c = Math.floor(x / T);
    const r = Math.floor(y / T);
    if (r < 0 || c < 0 || r >= n || c >= n) return null;
    return r * n + c;
  };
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
        const c = cellAt(e);
        if (c === null) return;
        if (!down.current) { down.current = true; onDown(c); return; }
        onMove(c);
      }}
      onResponderRelease={() => { if (down.current) onUp(); down.current = false; }}
      onResponderTerminate={() => { if (down.current) onUp(); down.current = false; }}
      style={{ width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', padding: pad, ...NO_SELECT, boxShadow: `0px ${6 * k}px ${18 * k}px rgba(90,52,32,0.16)` }}
    >
      <View pointerEvents="none" style={{ width: inn, height: inn, borderRadius: 13 * k, overflow: 'hidden', backgroundColor: GRID_BG, transform: mirror ? [{ scaleX: -1 }] : undefined }}>
        <Svg width={inn} height={inn}>
          <Tints line={line.join(',')} cols={colOf.join(',')} n={n} T={T} />
          <Grid n={n} T={T} inn={inn} k={k} />
          {marks.closedRow !== null && marks.closedRow !== undefined ? <Rect x={0} y={marks.closedRow * T} width={inn} height={T} fill="#7B6650" opacity={0.35} /> : null}
          <Arrows rules={rules} T={T} line={line} />
          <Legs line={line.join(',')} cols={colOf.join(',')} n={n} T={T} w={w} />
          <Walls rules={rules} T={T} k={k} />
          {(marks.tape ?? []).map(([c, d], j) => <TapeBar key={`t${j}`} c={c} d={d} n={n} T={T} />)}
        </Svg>
        {marks.closedRow !== null && marks.closedRow !== undefined ? <Stones k={k} y={marks.closedRow * T} w={inn} h={T} /> : null}
        {/* the line's end: a white dot in the leg's colour */}
        <View style={{ position: 'absolute', left: cx(head) - w * 0.62, top: cy(head) - w * 0.62, width: w * 1.24, height: w * 1.24, borderRadius: w, backgroundColor: '#FFFFFF', borderWidth: Math.max(2.5, w * 0.2), borderColor: colOf[colOf.length - 1] }} />
        {/* the characters */}
        {rules.stopCells.map((c, j) => {
          const shown = marks.decoy?.get(c) ?? faces[j];
          return <Stop key={`s${c}`} x={cx(c)} y={cy(c)} r={T * 0.42} face={shown} on={j < reached} k={k} />;
        })}
        {(marks.bubbles ?? []).map((c) => <Bubble key={`b${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} />)}
        {(marks.bolts ?? []).map(([c, left]) => <Bolt key={`o${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} loose={left < 2} />)}
        {(marks.ice ?? []).map((c) => <Ice key={`i${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} />)}
        {marks.disco?.length ? <Disco cells={marks.disco} n={n} T={T} /> : null}
        {marks.dark ? <Dark inn={inn} x={cx(head)} y={cy(head)} r={T * 1.7} /> : null}
        {wave ? line.map((c, j) => <WaveCell key={`w${wave}-${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} delay={j * Math.min(35, 1400 / line.length)} />) : null}
        {rings?.scan?.map((c) => <Ring key={`rs${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} color="#E8454F" />)}
        {rings?.flash?.map((c) => <Ring key={`rf${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} color="#FFFFFF" soft />)}
        {rings?.guide?.map((c) => <Ring key={`rg${c}`} x={(c % n) * T} y={Math.floor(c / n) * T} T={T} color="#FFB400" />)}
        {shake ? <Shake key={`k${shake.at}`} x={(shake.cell % n) * T} y={Math.floor(shake.cell / n) * T} T={T} /> : null}
      </View>
    </View>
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
function TapeBar({ c, d, n, T }: { c: number; d: number; n: number; T: number }) {
  const x = c % n, y = Math.floor(c / n);
  const mx = (x + 0.5 + DX[d] * 0.5) * T, my = (y + 0.5 + DY[d] * 0.5) * T;
  const ang = d === 1 || d === 3 ? 90 : 0;
  const L = T * 1.05, H = T * 0.2;
  return (
    <G transform={`translate(${mx} ${my}) rotate(${ang})`}>
      <Rect x={-L / 2} y={-H / 2} width={L} height={H} fill="#F7C948" stroke="#3A1E10" strokeWidth={1} />
      {Array.from({ length: 5 }, (_, j) => <Path key={j} d={`M${-L / 2 + j * (L / 5)} ${H / 2} L${-L / 2 + j * (L / 5) + H} ${-H / 2} L${-L / 2 + j * (L / 5) + H * 1.7} ${-H / 2} L${-L / 2 + j * (L / 5) + H * 0.7} ${H / 2}Z`} fill="#3A1E10" />)}
    </G>
  );
}

/** a character on the board: a circle of its colour, grey stamp until reached, full colour after */
const Stop = memo(function Stop({ x, y, r, face, on, k }: { x: number; y: number; r: number; face: CharId; on: boolean; k: number }) {
  const col = CHAR_COLOR[face];
  const pop = useSharedValue(1);
  useEffect(() => { if (on) pop.value = withSequence(withTiming(1.22, { duration: 120 }), withTiming(1, { duration: 220, easing: Easing.out(Easing.back(2)) })); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: '#FFFFFF', borderWidth: Math.max(2, r * (on ? 0.16 : 0.1)), borderColor: on ? col : lighten(col, 0.35), alignItems: 'center', justifyContent: 'center', boxShadow: on ? `0px 0px ${6 * k}px ${col}` : undefined }, st]}>
      <Image source={on ? CHAR_BY_ID[face].stamp : CHAR_BY_ID[face].grey} style={{ width: r * 1.62, height: r * 1.62 }} contentFit="contain" transition={0} />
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
function Bolt({ x, y, T, loose }: { x: number; y: number; T: number; loose: boolean }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: T, height: T, transform: [{ rotate: loose ? '28deg' : '0deg' }] }}>
      <Svg width={T} height={T} viewBox="0 0 100 100">
        <Path d="M30 22 L70 22 L86 50 L70 78 L30 78 L14 50 Z" fill="#9AA3AD" stroke="#5E6670" strokeWidth={5} />
        <Circle cx={50} cy={50} r={15} fill="#C9D0D7" stroke="#5E6670" strokeWidth={4} />
        <Line x1={40} y1={50} x2={60} y2={50} stroke="#5E6670" strokeWidth={6} strokeLinecap="round" />
        {loose ? <Path d="M18 20 L30 30 M82 80 L70 70" stroke="#E8A13A" strokeWidth={5} strokeLinecap="round" /> : null}
      </Svg>
    </View>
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
/** Bulwark's closed row: stone blocks */
function Stones({ k, y, w, h }: { k: number; y: number; w: number; h: number }) {
  const n = Math.max(3, Math.round(w / (h * 1.3)));
  return (
    <View style={{ position: 'absolute', left: 0, top: y, width: w, height: h, flexDirection: 'row', backgroundColor: 'rgba(90,52,32,0.3)' }}>
      {Array.from({ length: n }, (_, j) => <View key={j} style={{ flex: 1, margin: 2 * k, borderRadius: 6 * k, backgroundColor: '#A08A74', borderBottomWidth: 4 * k, borderColor: '#7B6650', opacity: 0.92 }} />)}
    </View>
  );
}
const DISCO = ['#FF5DA2', '#FFB400', '#4FC8FF', '#8E5BD6', '#3FBF5A', '#F28A2E'];
/** Zenith's disco lights: cells flash colours so you cannot tell what is empty */
function Disco({ cells, n, T }: { cells: number[]; n: number; T: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((x) => x + 1), 260); return () => clearInterval(id); }, []);
  return (
    <>
      {cells.map((c, j) => (
        <View key={c} style={{ position: 'absolute', left: (c % n) * T, top: Math.floor(c / n) * T, width: T, height: T, backgroundColor: DISCO[(j * 5 + tick * ((j % 3) + 1)) % DISCO.length], opacity: 0.95 }} />
      ))}
    </>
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
