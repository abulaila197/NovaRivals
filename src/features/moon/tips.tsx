import { View } from 'react-native';
import type { NewThing } from '@/features/games/NewThing';
import { BombArt } from './Bombs';
import type { Level } from './levels';

/** Moon Camp's new-thing tips (games/NewThing.tsx): the timed bombs from level 25 (Yazan 2026-12-20) */
const tile = (s: number, bg: string, inner: React.ReactNode) => (
  <View style={{ width: s * 0.8, height: s * 0.8, borderRadius: s * 0.16, backgroundColor: bg, borderWidth: 3, borderColor: '#4A2A18', alignItems: 'center', justifyContent: 'center' }}>{inner}</View>
);
export const MOON_TIPS: Record<string, NewThing> = {
  bomb: { title: 'moTipBomb', line: 'moTipBombLine', art: (s) => tile(s, '#F0A030', <BombArt size={s * 0.62} left={20} total={30} />) },
};
export const moonTipsOf = (lv: Level) => (lv.bombs?.length ? ['bomb'] : []);
