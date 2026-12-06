import Svg, { G, Line, Path, Rect } from 'react-native-svg';
import type { NewThing } from '@/features/games/NewThing';
import type { Rules } from './model';

/** Crew Route's new-thing tips (games/NewThing.tsx): walls from level 12, one-way cells from level 35 */
const cells = (n: number) => Array.from({ length: n }, (_, i) => <Rect key={i} x={4 + i * 31} y={34} width={29} height={32} rx={5} fill={i % 2 ? '#F7ECD8' : '#FBF3E4'} />);
export const ROUTE_TIPS: Record<string, NewThing> = {
  wall: {
    title: 'rtTipWall',
    line: 'rtTipWallLine',
    art: (s) => (
      <Svg width={s} height={s} viewBox="0 0 100 100">
        {cells(3)}
        <Path d="M10 50 H49" stroke="#3E6FD8" strokeWidth={9} strokeLinecap="round" fill="none" />
        <Line x1={65} y1={30} x2={65} y2={70} stroke="#6B3E22" strokeWidth={7} strokeLinecap="round" />
      </Svg>
    ),
  },
  oneway: {
    title: 'rtTipOneway',
    line: 'rtTipOnewayLine',
    art: (s) => (
      <Svg width={s} height={s} viewBox="0 0 100 100">
        {cells(3)}
        <G transform="translate(50 50) rotate(90)">
          <Path d="M-8 3 L0 -6 L8 3" stroke="#8A5A3A" strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </G>
        <Path d="M10 50 H36" stroke="#3FA65A" strokeWidth={9} strokeLinecap="round" fill="none" />
      </Svg>
    ),
  },
};
/** the new things on a board */
export const routeTipsOf = (r: Rules) => [...(r.wall.some((x) => x) ? ['wall'] : []), ...(r.arrow.some((x) => x) ? ['oneway'] : [])];
