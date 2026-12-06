import { Image } from 'expo-image';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import type { CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { SECTOR_COLORS } from './levels';

/** A tiny Moon Camp board drawn as the game's card art. */
const ART: { reg: number[][]; faces: [number, number, CharId][]; x: [number, number][] } = {
  reg: [
    [0, 0, 1, 1, 1],
    [0, 2, 2, 1, 3],
    [0, 2, 4, 3, 3],
    [4, 4, 4, 3, 3],
    [4, 4, 4, 4, 3],
  ],
  faces: [[0, 1, 'bibo'], [2, 3, 'kit'], [4, 0, 'ember']],
  x: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [3, 0], [3, 1], [4, 1], [1, 1], [0, 3]],
};

export function MoonCardArt({ k, size }: { k: number; size: number }) {
  const tile = (size - 4 * 5 * k) / 5;
  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, gap: 4 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      {ART.reg.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 4 * k }}>
          {row.map((g, c) => {
            const f = ART.faces.find(([fr, fc]) => fr === r && fc === c);
            const x = ART.x.some(([xr, xc]) => xr === r && xc === c);
            return (
              <View key={c} style={{ width: tile, height: tile, borderRadius: tile * 0.18, backgroundColor: SECTOR_COLORS[g], alignItems: 'center', justifyContent: 'center', boxShadow: `inset 0px ${-2 * k}px 0px rgba(0,0,0,0.13)` }}>
                {f ? <Image source={FACES[f[2]]} style={{ width: tile * 1.04, height: tile * 1.04 }} contentFit="contain" /> : null}
                {x ? <Text style={{ color: '#fff', fontFamily: 'Baloo2_800ExtraBold', fontSize: tile * 0.5, lineHeight: tile * 0.62 }}>✕</Text> : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
