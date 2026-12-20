import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { NewThing } from '@/features/games/NewThing';

/** Jet Hop's new-thing tips (games/NewThing.tsx): the first time each new thing comes into view, the flight pauses on its card */
const DRONE = require('../../../assets/images/sky/drone.webp');
const GATE = require('../../../assets/images/jet/gate-0.webp');
const B = '#4A2A18';
const svg = (s: number, body: React.ReactNode) => (
  <Svg width={s} height={s} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>{body}</Svg>
);
/** one gate (the cream set): the bottom pipe as drawn, the top one flipped */
function Gate({ s, x, gapY, gap }: { s: number; x: number; gapY: number; gap: number }) {
  const w = s * 0.42;
  const h = w * (1308 / 218);
  return (
    <>
      <Image source={GATE} style={{ position: 'absolute', left: s * x - w / 2, top: s * (gapY + gap / 2), width: w, height: h }} contentFit="contain" transition={0} />
      <Image source={GATE} style={{ position: 'absolute', left: s * x - w / 2, top: s * (gapY - gap / 2) - h, width: w, height: h, transform: [{ scaleY: -1 }] }} contentFit="contain" transition={0} />
    </>
  );
}
export const JET_TIPS: Record<string, NewThing> = {
  move: {
    title: 'jhTipMove', line: 'jhTipMoveLine',
    art: (s) => <View style={{ width: s, height: s, overflow: 'hidden' }}><Gate s={s} x={0.5} gapY={0.5} gap={0.3} />{svg(s, <Path d="M86 30 V70 M78 38 L86 30 L94 38 M78 62 L86 70 L94 62" stroke="#3E6FD8" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}</View>,
  },
  bars: {
    title: 'jhTipBars', line: 'jhTipBarsLine',
    art: (s) => svg(s, <>
      <Rect x={16} y={45} width={68} height={10} rx={5} fill="#F0624D" stroke={B} strokeWidth={3} transform="rotate(-25 50 50)" />
      <Circle cx={50} cy={50} r={8} fill="#C9D1DE" stroke={B} strokeWidth={3} />
      <Path d="M24 22 A34 34 0 0 1 78 24" stroke="#8A5A3A" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Path d="M70 16 L79 24 L68 28" stroke="#8A5A3A" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>),
  },
  drones: { title: 'jhTipDrones', line: 'jhTipDronesLine', art: (s) => <Image source={DRONE} style={{ width: s * 0.9, height: s * 0.65 }} contentFit="contain" transition={0} /> },
  wind: {
    title: 'jhTipWind', line: 'jhTipWindLine',
    art: (s) => svg(s, <>
      <Rect x={26} y={74} width={48} height={18} rx={4} fill="#8C96A8" stroke={B} strokeWidth={3} />
      <Circle cx={50} cy={83} r={6} fill="#5B6478" />
      <Path d="M38 66 V24 M30 32 L38 22 L46 32 M62 66 V30 M54 38 L62 28 L70 38" stroke="#7FB2FF" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />
    </>),
  },
  ring: {
    title: 'jhTipRing', line: 'jhTipRingLine',
    // the boost fuel cell (Canvas.tsx fuelCell)
    art: (s) => svg(s, <>
      <Circle cx={50} cy={52} r={40} fill="#FFD65A" opacity={0.3} />
      <Rect x={41} y={18} width={18} height={9} rx={3} fill="#969CAA" stroke={B} strokeWidth={3.5} />
      <Rect x={35} y={25} width={30} height={46} rx={8} fill="#FFC42E" stroke={B} strokeWidth={4.5} />
      <Rect x={40} y={30} width={5} height={33} rx={2} fill="#FFEA96" />
      <Path d="M52 36 L44 50 L50 50 L48 62 L58 46 L52 46 Z" fill="#FFFFFF" stroke={B} strokeWidth={2.5} strokeLinejoin="round" />
    </>),
  },
};
/** the boost fuel cell comes from the first gates (Yazan 2026-12-14): How to play teaches it; the obstacles that open
 * further on (moving gates, bars, drones, wind) get the top line */
export const JET_REGULAR = ['ring'] as const;
