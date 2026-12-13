import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Text } from '@/components/AppText';
import type { NewThing } from '@/features/games/NewThing';
import type { FuelLevel } from './levels';

/** Fuel Up's new-thing tips (games/NewThing.tsx, Yazan 2026-12-13): hidden fuel from level 25, the frozen rocket from 40 */
const capsule = (s: number, inner: React.ReactNode) => (
  <View style={{ width: s * 0.34, height: s * 0.86, borderRadius: s * 0.17, backgroundColor: '#1F1F1F', borderWidth: 4, borderColor: '#E9DCC6', overflow: 'hidden', justifyContent: 'flex-end' }}>{inner}</View>
);
const layer = (s: number, c: string, q = false) => (
  <View style={{ height: s * 0.18, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}>
    {q ? <Text style={{ fontSize: s * 0.12, lineHeight: s * 0.16, color: '#FFFFFF', fontWeight: '800' }}>?</Text> : null}
  </View>
);
export const FUEL_TIPS: Record<string, NewThing> = {
  hidden: { title: 'fuTipHidden', line: 'fuTipHiddenLine', art: (s) => capsule(s, <>{layer(s, '#D63C3C')}{layer(s, '#8E95A3', true)}{layer(s, '#8E95A3', true)}{layer(s, '#8E95A3', true)}</>) },
  frozen: {
    title: 'fuTipFrozen',
    line: 'fuTipFrozenLine',
    art: (s) => (
      <View>
        {capsule(s, <>{layer(s, '#35B6D6')}{layer(s, '#F2C94C')}</>)}
        <Svg width={s * 0.34} height={s * 0.86} viewBox="0 0 34 86" style={{ position: 'absolute' }}>
          <Rect x={2} y={2} width={30} height={82} rx={15} fill="#CFEFFF" opacity={0.55} />
          <Path d="M8 20 L14 28 M24 40 L18 50 M10 62 L16 70" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
      </View>
    ),
  },
};
export const fuelTipsOf = (lv: FuelLevel) => [...(lv.hidden ? ['hidden'] : []), ...((lv.frozen ?? -1) >= 0 ? ['frozen'] : [])];
