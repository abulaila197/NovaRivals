import { memo } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Snap } from './engine';

const BROWN = '#4A2A18';

/**
 * The plank that breaks under you (Yazan 2026-12-02: redo it professionally). It is drawn as two real halves that
 * meet at a jagged crack; when you land on it they snap apart, spin and fall, with wood chips (engine bursts).
 * Two looks for review: 'crack' (fresh wood, split by a dark jagged crack with splinters) and 'worn' (old dark wood,
 * nails, sagging in the middle).
 */
export type BreakLook = 'crack' | 'worn';
let LOOK: BreakLook = 'crack';
export const setBreakLook = (l: BreakLook) => { LOOK = l; };
// screenshot builds: ?plank=worn shows the second look
if (process.env.EXPO_PUBLIC_SHOTS === '1' && typeof location !== 'undefined' && new URLSearchParams(location.search).get('plank') === 'worn') LOOK = 'worn';

export const BreakPlank = memo(function BreakPlank({ i, w, h, seed, sv, sc }: { i: number; w: number; h: number; seed: number; sv: SharedValue<Snap>; sc: number }) {
  const worn = LOOK === 'worn';
  // the crack: a little off centre, a different zigzag per plank
  const c = w * (0.46 + 0.08 * ((seed % 5) / 4));
  const jx = (n: number) => ((seed * 7 + n * 13) % 9) / 9 - 0.5;
  const pts: [number, number][] = worn
    ? [[c - 1 * sc, 0], [c + 2 * sc, h * 0.45], [c - 1 * sc, h]]
    : [[c - 3 * sc, 0], [c + (4 + 2 * jx(1)) * sc, h * 0.3], [c + (-4 + 2 * jx(2)) * sc, h * 0.58], [c + (3 + jx(3)) * sc, h * 0.8], [c - 1 * sc, h]];
  const r = h / 2;
  const edge = pts.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const back = [...pts].reverse().map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const left = `M${r} 0 ${edge} L${r} ${h} A${r} ${r} 0 0 1 ${r} 0 Z`;
  const rightPath = `M${pts[0][0].toFixed(1)} 0 L${w - r} 0 A${r} ${r} 0 0 1 ${w - r} ${h} ${back} Z`;
  const body = worn ? '#A9784A' : '#D49A62';
  const top = worn ? '#D8B48A' : '#FFE9C8';
  const sw = 2.5 * sc;
  const sag = worn ? 4 : 0;
  // the halves: drop (from the engine, 500 * t^2 world units) swings them apart and down
  const half = (side: -1 | 1) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => {
      const d = sv.value.pl[i * 6 + 4];
      return {
        transform: [
          { translateX: side * d * 0.35 * sc },
          { rotate: `${-side * (sag + d * 0.5)}deg` },
        ],
      };
    });
  // the dark inside of the crack goes with the snap
  const gap = useAnimatedStyle(() => ({ opacity: sv.value.pl[i * 6 + 4] > 0.5 ? 0 : 1 }));
  const L = half(-1);
  const R = half(1);
  const pad = 6 * sc;
  const grain = (x0: number, x1: number) => (
    <>
      <Path d={`M${x0} ${h * 0.62} Q${(x0 + x1) / 2} ${h * 0.5} ${x1} ${h * 0.66}`} stroke={BROWN} strokeOpacity={0.28} strokeWidth={1.2 * sc} fill="none" strokeLinecap="round" />
      {w > 70 * sc ? <Path d={`M${x0 + 8 * sc} ${h * 0.8} h${Math.max(4, (x1 - x0) * 0.35)}`} stroke={BROWN} strokeOpacity={0.2} strokeWidth={1.1 * sc} strokeLinecap="round" /> : null}
    </>
  );
  const svg = (which: 'l' | 'r') => (
    <Svg width={w + pad * 2} height={h + pad * 2} viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`} style={{ position: 'absolute', left: -pad, top: -pad }}>
      <Path d={which === 'l' ? left : rightPath} fill={body} stroke={BROWN} strokeWidth={sw} strokeLinejoin="round" />
      {which === 'l' ? (
        <>
          <Rect x={r * 0.7} y={2 * sc} width={Math.max(2, pts[0][0] - r * 0.7 - 4 * sc)} height={Math.max(2, h * 0.24)} rx={h * 0.12} fill={top} />
          {grain(r, c - 8 * sc)}
          {worn ? <Circle cx={r + 3 * sc} cy={h * 0.55} r={1.8 * sc} fill={BROWN} /> : null}
          {/* splinters sticking up and down at the crack */}
          {!worn ? <Path d={`M${pts[0][0] - 5 * sc} 0 L${pts[0][0] - 1 * sc} ${-4.5 * sc} L${pts[0][0] + 1 * sc} 0`} fill={top} stroke={BROWN} strokeWidth={1.6 * sc} strokeLinejoin="round" /> : null}
        </>
      ) : (
        <>
          <Rect x={pts[0][0] + 5 * sc} y={2 * sc} width={Math.max(2, w - r * 0.7 - pts[0][0] - 5 * sc)} height={Math.max(2, h * 0.24)} rx={h * 0.12} fill={top} />
          {grain(c + 8 * sc, w - r)}
          {worn ? <Circle cx={w - r - 3 * sc} cy={h * 0.55} r={1.8 * sc} fill={BROWN} /> : null}
          {!worn ? <Path d={`M${pts[4][0] - 1 * sc} ${h} L${pts[4][0] + 2 * sc} ${h + 4.5 * sc} L${pts[4][0] + 5 * sc} ${h}`} fill={body} stroke={BROWN} strokeWidth={1.6 * sc} strokeLinejoin="round" /> : null}
          {worn ? <Path d={`M${pts[1][0] + 2 * sc} ${h * 0.45} l${5 * sc} ${-2 * sc} l${4 * sc} ${2.5 * sc}`} stroke={BROWN} strokeOpacity={0.55} strokeWidth={1.1 * sc} fill="none" strokeLinecap="round" /> : null}
        </>
      )}
    </Svg>
  );
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      {/* the dark inside of the crack */}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, gap]}>
      <Svg width={w} height={h}>
        <Path d={`M${pts.map(([x, y]) => `${(x - 1.5 * sc).toFixed(1)} ${y.toFixed(1)}`).join(' L')} L${[...pts].reverse().map(([x, y]) => `${(x + 1.5 * sc).toFixed(1)} ${y.toFixed(1)}`).join(' L')} Z`} fill="#3A1E10" />
      </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: [pts[pts.length - 1][0], h, 0] }, L]}>{svg('l')}</Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: [pts[pts.length - 1][0], h, 0] }, R]}>{svg('r')}</Animated.View>
    </View>
  );
});
