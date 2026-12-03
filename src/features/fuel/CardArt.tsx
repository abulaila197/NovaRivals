import { View } from 'react-native';
import { MiniCapsule } from './Board';
import { FUEL_COLOR } from './levels';

/** Three capsules (one full, two mid-sort) on a white card as the game's card art. */
const COLORS = [FUEL_COLOR.bloop, FUEL_COLOR.bibo, FUEL_COLOR.linky] as string[];
const TUBES = [[0, 0, 0, 0], [1, 2, 1], [2, 1, 2, 2]];

export function FuelCardArt({ k, size }: { k: number; size: number }) {
  const w = size * 0.17;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, backgroundColor: '#F6EBD9', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: w * 0.45 }}>
        {TUBES.map((t, i) => <MiniCapsule key={i} id={`card${i}`} w={w} tube={t} colors={COLORS} />)}
      </View>
    </View>
  );
}
