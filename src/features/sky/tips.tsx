import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { NewThing } from '@/features/games/NewThing';
import { PLANK } from './Field';

/** Sky Tower's new-thing tips (games/NewThing.tsx): the first time each new plank, an empty floor or a drone comes into view, the climb pauses on its card */
const DRONE = require('../../../assets/images/sky/drone.webp');
function Plank({ s, kind, y = 0.5, w = 0.86 }: { s: number; kind: string; y?: number; w?: number }) {
  const L = PLANK[kind] ?? PLANK.plain;
  const h = s * 0.15;
  return (
    <View style={{ position: 'absolute', left: (s * (1 - w)) / 2, top: s * y - h / 2, width: s * w, height: h, borderRadius: h / 2, backgroundColor: L.body, opacity: L.alpha ?? 1, borderWidth: L.dash ? 2 : 0, borderStyle: L.dash ? 'dashed' : 'solid', borderColor: '#B9A38A', overflow: 'hidden' }}>
      <View style={{ height: h * 0.3, backgroundColor: L.top, opacity: 0.9 }} />
    </View>
  );
}
const over = (s: number, d: string, col = '#4A2A18', w = 4) => (
  <Svg width={s} height={s} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}><Path d={d} stroke={col} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
export const SKY_TIPS: Record<string, NewThing> = {
  spring: { title: 'skTipSpring', line: 'skTipSpringLine', art: (s) => <><Plank s={s} kind="spring" y={0.72} />{over(s, 'M38 64 L62 58 L38 52 L62 46 L38 40 L62 34', '#8A8F99', 5)}{over(s, 'M34 30 H66', '#E5484D', 6)}</> },
  break: { title: 'skTipBreak', line: 'skTipBreakLine', art: (s) => <><Plank s={s} kind="break" />{over(s, 'M50 43 L45 49 L53 52 L48 58', '#5C3418', 3)}</> },
  once: { title: 'skTipOnce', line: 'skTipOnceLine', art: (s) => <Plank s={s} kind="once" /> },
  move: { title: 'skTipMove', line: 'skTipMoveLine', art: (s) => <><Plank s={s} kind="move" y={0.58} w={0.56} />{over(s, 'M10 36 H90 M18 28 L10 36 L18 44 M82 28 L90 36 L82 44', '#3E6FD8', 4)}</> },
  gap: { title: 'skTipGap', line: 'skTipGapLine', art: (s) => <><Plank s={s} kind="plain" y={0.86} w={0.5} /><Plank s={s} kind="plain" y={0.18} w={0.5} />{over(s, 'M40 76 C20 55 20 40 42 26', '#8A5A3A', 3.5)}{over(s, 'M34 30 L42 25 L43 34', '#8A5A3A', 3.5)}</> },
  drone: { title: 'skTipDrone', line: 'skTipDroneLine', art: (s) => <Image source={DRONE} style={{ width: s * 0.9, height: s * 0.65 }} contentFit="contain" transition={0} /> },
};
