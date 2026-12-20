import { LinearGradient } from 'expo-linear-gradient';
import Animated from 'react-native-reanimated';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { appear } from '@/theme/motion';
import { gearPath, SPLAT } from './effects';

/**
 * What a rival effect leaves on a board after its picture (Yazan 2026-12-06: the part that stays must look like the
 * effect's picture). Shared by every game that keeps a part on the board (Crew Route, Power Grid, Sky Tower, Meteor
 * Slash), so one effect looks the same everywhere: Zenith = little stage curtains, Sprocket = gears, Kit = paint,
 * Bulwark = bricks, Halo = holy light. Each game keeps its own rule for what the part blocks.
 */
export const PAINT = ['#E8574A', '#F2B33D', '#3FA7D6', '#6CC04A', '#A86CD9'];
export const BRICK = { a: '#B5573A', b: '#C2643F', line: '#7E3A24', mortar: '#E6D7C3' };
export const GEAR = { gold: '#C9A24A', steel: '#9AA6AE', line: '#2E2218' };

/** Zenith's curtain call that stays: little red stage curtains closed over a 3x3 block, under a spotlight */
export function MiniCurtains({ cells, n, T }: { cells: number[]; n: number; T: number }) {
  const x0 = Math.min(...cells.map((c) => c % n)) * T;
  const y0 = Math.min(...cells.map((c) => Math.floor(c / n))) * T;
  const S = T * 3;
  const folds = 5;
  return (
    <View style={{ position: 'absolute', left: x0, top: y0, width: S, height: S, borderRadius: T * 0.18, overflow: 'hidden', borderWidth: 2, borderColor: '#E7B53C' }}>
      {[0, 1].map((side) => (
        <View key={side} style={{ position: 'absolute', top: 0, bottom: 0, left: side ? S / 2 : 0, width: S / 2, flexDirection: 'row' }}>
          {Array.from({ length: folds }, (_, j) => (
            <LinearGradient key={j} colors={['#C8243A', '#8E1426']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
      <View style={{ position: 'absolute', left: S / 2 - 1, top: 0, bottom: 0, width: 2, backgroundColor: '#5E0C18' }} />
      <Svg width={S} height={S} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs><RadialGradient id="spot" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFF6D6" stopOpacity={0.55} /><Stop offset="1" stopColor="#FFF6D6" stopOpacity={0} /></RadialGradient></Defs>
        <Ellipse cx={S / 2} cy={S * 0.62} rx={S * 0.42} ry={S * 0.34} fill="url(#spot)" />
        {Array.from({ length: 7 }, (_, j) => <Circle key={j} cx={(S / 7) * (j + 0.5)} cy={S * 0.11} r={S / 14} fill="#7A1020" />)}
        <Rect x={0} y={0} width={S} height={S * 0.11} fill="#7A1020" />
        <Rect x={0} y={S * 0.11 - 1} width={S} height={3} fill="#E7B53C" />
      </Svg>
    </View>
  );
}
/** Sprocket's gear stuck on a cell (2 taps: the first loosens it) */
const GEAR_D = gearPath(9);
export function GearMark({ x = 0, y = 0, T, loose = false }: { x?: number; y?: number; T: number; loose?: boolean }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: T, height: T, transform: [{ rotate: loose ? '22deg' : '0deg' }, { scale: loose ? 0.86 : 1 }] }}>
      <Svg width={T} height={T} viewBox="0 0 100 100">
        <Path d={GEAR_D} fill={loose ? GEAR.steel : GEAR.gold} fillRule="evenodd" stroke={GEAR.line} strokeWidth={3.5} strokeLinejoin="round" />
        <Circle cx={50} cy={50} r={28} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={3.5} />
      </Svg>
    </View>
  );
}
/** Bulwark's closed row: a brick wall (two staggered courses, like his picture) */
export function BrickStrip({ y, w, h }: { y: number; w: number; h: number }) {
  const bw = h * 0.95;
  const n = Math.ceil(w / bw) + 1;
  const ch = h / 2;
  return (
    <Animated.View entering={appear()} pointerEvents="none" style={{ position: 'absolute', left: 0, top: y, width: w, height: h }}>
    <Svg width={w} height={h}>
      <Rect x={0} y={0} width={w} height={h} fill={BRICK.mortar} />
      {[0, 1].map((r) => Array.from({ length: n }, (_, j) => {
        const off = r ? -bw / 2 : 0;
        return <Rect key={`${r}-${j}`} x={off + j * bw + 1.5} y={r * ch + 1.5} width={bw - 3} height={ch - 2.5} rx={2.5} fill={(j + r) % 2 ? BRICK.a : BRICK.b} stroke={BRICK.line} strokeWidth={1.2} />;
      }))}
    </Svg>
    </Animated.View>
  );
}
/** Halo's holy light that stays: half the board under a bright warm glow with soft rays and his golden halo */
export function HolyHalf({ k, S, half }: { k: number; S: number; half: 'top' | 'left' }) {
  const w = half === 'left' ? S / 2 : S;
  const h = half === 'top' ? S / 2 : S;
  const R = Math.max(w, h);
  const rays = Array.from({ length: 10 }, (_, i) => {
    const a0 = (i / 10) * Math.PI * 2, a1 = a0 + Math.PI / 16;
    return `M${w / 2} ${h / 2} L${w / 2 + R * Math.cos(a0)} ${h / 2 + R * Math.sin(a0)} L${w / 2 + R * Math.cos(a1)} ${h / 2 + R * Math.sin(a1)} Z`;
  }).join(' ');
  return (
    <Animated.View entering={appear()} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, borderTopLeftRadius: 22 * k, borderTopRightRadius: half === 'top' ? 22 * k : 0, borderBottomLeftRadius: half === 'left' ? 22 * k : 0, backgroundColor: '#FFF6DC', overflow: 'hidden', opacity: 0.96 }}>
      <Svg width={w} height={h}>
        <Defs><RadialGradient id="hl2" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} /><Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.6} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient></Defs>
        <Path d={rays} fill="#FFE08A" fillOpacity={0.6} />
        <Ellipse cx={w / 2} cy={h / 2} rx={R * 0.55} ry={R * 0.55} fill="url(#hl2)" />
        <Ellipse cx={w / 2} cy={h / 2} rx={R * 0.16} ry={R * 0.05} fill="none" stroke="#E8B93C" strokeWidth={R * 0.02} />
      </Svg>
    </Animated.View>
  );
}
/** Kit's paint over one tile: a splat glued on it (Power Grid tapes whole tiles) */
export function PaintMark({ T, j = 0 }: { T: number; j?: number }) {
  return (
    <Svg width={T} height={T} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <G rotation={j * 47} origin="50, 50">
        <Path d={SPLAT} fill={PAINT[j % PAINT.length]} opacity={0.94} />
      </G>
      <Circle cx={36} cy={34} r={7} fill="rgba(255,255,255,0.35)" />
    </Svg>
  );
}
/** Kit's paint: a splat of paint glued across the side between two cells (the line cannot cross it) */
export function PaintEdge({ c, d, n, T, j, DX, DY }: { c: number; d: number; n: number; T: number; j: number; DX: readonly number[]; DY: readonly number[] }) {
  const x = c % n, y = Math.floor(c / n);
  const mx = (x + 0.5 + DX[d] * 0.5) * T, my = (y + 0.5 + DY[d] * 0.5) * T;
  const ang = d === 1 || d === 3 ? 90 : 0;
  const L = T * 1.1, H = T * 0.42;
  const col = PAINT[j % PAINT.length];
  return (
    <G transform={`translate(${mx} ${my}) rotate(${ang + (j % 2 ? 8 : -8)})`}>
      <Path d={SPLAT} fill={col} transform={`translate(${-L / 2} ${-H / 2}) scale(${L / 100} ${H / 100})`} />
      <Circle cx={-L * 0.18} cy={-H * 0.12} r={H * 0.12} fill="rgba(255,255,255,0.35)" />
    </G>
  );
}
