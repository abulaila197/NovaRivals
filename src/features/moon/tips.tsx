import { View } from 'react-native';
import type { NewThing } from '@/features/games/NewThing';
import { Boulder, Cloud } from './Board';
import type { Level } from './levels';

/** Moon Camp's new-thing tips (games/NewThing.tsx, Yazan 2026-12-13): boulders from level 25, fog from 50 */
const tile = (s: number, bg: string, inner: React.ReactNode) => (
  <View style={{ width: s * 0.8, height: s * 0.8, borderRadius: s * 0.16, backgroundColor: bg, borderWidth: 3, borderColor: '#4A2A18', alignItems: 'center', justifyContent: 'center' }}>{inner}</View>
);
export const MOON_TIPS: Record<string, NewThing> = {
  boulder: { title: 'moTipBoulder', line: 'moTipBoulderLine', art: (s) => tile(s, '#F2C94C', <Boulder size={s * 0.8} />) },
  fog: { title: 'moTipFog', line: 'moTipFogLine', art: (s) => tile(s, '#B9BFCB', <Cloud size={s * 0.8} />) },
};
export const moonTipsOf = (lv: Level) => [...(lv.boulders?.length ? ['boulder'] : []), ...(lv.fog?.length ? ['fog'] : [])];
