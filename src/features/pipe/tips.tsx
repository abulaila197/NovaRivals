import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type { NewThing } from '@/features/games/NewThing';
import { Bridge, Rock } from './Board';
import type { Kind } from './model';

/** Power Grid's new-thing tips (games/NewThing.tsx): rocks and bridges from level 12, wrap-around boards from 35 */
const tile = (s: number, inner: React.ReactNode) => (
  <View style={{ width: s * 0.8, height: s * 0.8, borderRadius: s * 0.12, backgroundColor: '#F6EBD7', borderWidth: 2, borderColor: '#E8D6B6', overflow: 'hidden' }}>{inner}</View>
);
export const GRID_TIPS: Record<string, NewThing> = {
  rock: { title: 'pgTipRock', line: 'pgTipRockLine', art: (s) => tile(s, <Rock T={s * 0.8} />) },
  bridge: { title: 'pgTipBridge', line: 'pgTipBridgeLine', art: (s) => tile(s, <Bridge T={s * 0.8} bv bh />) },
  wrap: {
    title: 'pgTipWrap',
    line: 'pgTipWrapLine',
    art: (s) => (
      <Svg width={s} height={s} viewBox="0 0 100 100">
        {[0, 1, 2].map((i) => <Rect key={i} x={4 + i * 31} y={44} width={29} height={29} rx={5} fill="#F6EBD7" stroke="#E8D6B6" strokeWidth={1.5} />)}
        <Path d="M4 58.5 H18 M80 58.5 H96" stroke="#FFB400" strokeWidth={7} strokeLinecap="round" />
        <Path d="M92 40 C80 10 20 10 8 40" stroke="#8A5A3A" strokeWidth={3.5} fill="none" strokeDasharray="6 5" strokeLinecap="round" />
        <Path d="M3 32 L8 41 L15 34" stroke="#8A5A3A" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ),
  },
};
/** the new things on a board */
export const gridTipsOf = (g: { kind: Kind[]; wrap: boolean }) => [...(g.kind.includes('rock') ? ['rock'] : []), ...(g.kind.includes('bridge') ? ['bridge'] : []), ...(g.wrap ? ['wrap'] : [])];
