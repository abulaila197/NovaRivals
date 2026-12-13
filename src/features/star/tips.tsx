import { View } from 'react-native';
import type { NewThing } from '@/features/games/NewThing';
import type { StarLevel } from './levels';

/** Star Links' new-thing tips (games/NewThing.tsx, Yazan 2026-12-13): bridges from level 25, walls 40, side tunnels 70 */
const grid = (s: number, inner: React.ReactNode) => (
  <View style={{ width: s * 0.86, height: s * 0.86, borderRadius: s * 0.12, backgroundColor: '#F6EBD7', borderWidth: 3, borderColor: '#FFFFFF', overflow: 'hidden' }}>{inner}</View>
);
const bar = (x: number, y: number, w: number, h: number, c: string, r = 0) => <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, backgroundColor: c, borderRadius: r }} />;
export const STAR_TIPS: Record<string, NewThing> = {
  bridge: {
    title: 'slTipBridge',
    line: 'slTipBridgeLine',
    art: (s) => {
      const g = s * 0.86, m = g / 2, w = g * 0.16;
      return grid(s, <>
        {bar(m - w / 2, 0, w, g, '#3E6FD8', w / 2)}
        {bar(g * 0.22, m - g * 0.2, g * 0.56, g * 0.4, '#E2CFAE', g * 0.06)}
        {bar(g * 0.22, m - g * 0.2, g * 0.56, g * 0.05, '#8A5A2E')}
        {bar(g * 0.22, m + g * 0.15, g * 0.56, g * 0.05, '#8A5A2E')}
        {bar(0, m - w / 2, g, w, '#E5484D', w / 2)}
      </>);
    },
  },
  wall: {
    title: 'slTipWall',
    line: 'slTipWallLine',
    art: (s) => {
      const g = s * 0.86, w = g * 0.14;
      return grid(s, <>
        {bar(g * 0.2, g * 0.25, w, g * 0.55, '#3FA65A', w / 2)}
        {bar(g * 0.2, g * 0.25, g * 0.6, w, '#3FA65A', w / 2)}
        {bar(g * 0.66, g * 0.25, w, g * 0.55, '#3FA65A', w / 2)}
        {bar(g * 0.47, g * 0.45, g * 0.06, g * 0.5, '#5A3420', g * 0.03)}
      </>);
    },
  },
  wrap: {
    title: 'slTipWrap',
    line: 'slTipWrapLine',
    art: (s) => {
      const g = s * 0.86, w = g * 0.14, m = g / 2;
      return grid(s, <>
        {bar(-w, m - w / 2, g * 0.3 + w, w, '#F28A2E', w / 2)}
        {bar(g * 0.7, m - w / 2, g * 0.3 + w, w, '#F28A2E', w / 2)}
        {bar(0, m - g * 0.18, g * 0.06, g * 0.36, '#8E5BD6', g * 0.03)}
        {bar(g * 0.94, m - g * 0.18, g * 0.06, g * 0.36, '#8E5BD6', g * 0.03)}
      </>);
    },
  },
};
export const starTipsOf = (lv: StarLevel) => [...(lv.bridges?.length ? ['bridge'] : []), ...(lv.walls?.length ? ['wall'] : []), ...(lv.wraps?.length ? ['wrap'] : [])];
