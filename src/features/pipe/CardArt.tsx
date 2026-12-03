import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { CHAR_BY_ID } from '@/features/characters/data';
import { starPath } from './Board';

/** A 3x3 piece of the board on a white card: the core, lit pipes and Cortex's pod lit up, as the game's card art. */
const MASKS = [2, 12, 2, 4, 3, 13, 3, 10, 9];
const LIT = [true, true, false, true, true, true, true, true, true];
export function PipeCardArt({ k, size }: { k: number; size: number }) {
  const inner = size - 12 * k;
  const T = inner / 3;
  const ends = [[50, 0], [100, 50], [50, 100], [0, 50]];
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ width: inner, height: inner, borderRadius: 10 * k, backgroundColor: '#F6EBD7', overflow: 'hidden' }}>
        <Svg width={inner} height={inner} viewBox="0 0 300 300">
          <Line x1={100} y1={6} x2={100} y2={294} stroke="#E8D6B6" strokeWidth={3} />
          <Line x1={200} y1={6} x2={200} y2={294} stroke="#E8D6B6" strokeWidth={3} />
          <Line x1={6} y1={100} x2={294} y2={100} stroke="#E8D6B6" strokeWidth={3} />
          <Line x1={6} y1={200} x2={294} y2={200} stroke="#E8D6B6" strokeWidth={3} />
          {MASKS.map((m, i) => (
            <G key={i} transform={`translate(${(i % 3) * 100} ${Math.floor(i / 3) * 100})`}>
              {ends.map(([x, y], d) => (m & (1 << d) ? (
                <G key={d}>
                  {LIT[i] ? <Line x1={50} y1={50} x2={x} y2={y} stroke="#FFB400" strokeWidth={40} opacity={0.28} /> : null}
                  <Line x1={50} y1={50} x2={x} y2={y} stroke={LIT[i] ? '#FFB400' : '#D2BE9F'} strokeWidth={24} />
                  <Line x1={50} y1={50} x2={x} y2={y} stroke={LIT[i] ? '#FFE989' : '#E6D5B8'} strokeWidth={8} />
                </G>
              ) : null))}
              {m && m !== 5 && m !== 10 ? <Circle cx={50} cy={50} r={12} fill={LIT[i] ? '#FFB400' : '#D2BE9F'} /> : null}
            </G>
          ))}
          <Circle cx={150} cy={150} r={34} fill="#FFB400" stroke="#FFFFFF" strokeWidth={6} />
          <G transform="translate(150 150) scale(2.4)"><Path d={starPath(9, 4)} fill="#FFFFFF" /></G>
          <Rect x={0} y={0} width={300} height={300} fill="none" />
        </Svg>
        <Image source={CHAR_BY_ID.cortex.stamp} style={{ position: 'absolute', left: T * 0.08, top: T * 0.08, width: T * 0.84, height: T * 0.84 }} contentFit="contain" />
        <Image source={CHAR_BY_ID.bibo.stamp} style={{ position: 'absolute', left: T * 0.08, top: T * 1.08, width: T * 0.84, height: T * 0.84 }} contentFit="contain" />
        <Image source={CHAR_BY_ID.linky.grey} style={{ position: 'absolute', left: T * 2.08, top: T * 0.08, width: T * 0.84, height: T * 0.84 }} contentFit="contain" />
      </View>
    </View>
  );
}
