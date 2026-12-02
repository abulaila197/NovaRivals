import { Image } from 'expo-image';
import { View } from 'react-native';
import { SPR } from './sprites';

/** A 3 x 3 corner of a board (a Rocket and a Supernova among the crystals) on a white card as the game's card art. */
const CELLS = ['g4', 'g0', 'g2', 'g0-rh', 'g3', 'g0', 'g5', 'nova', 'g1'];

export function CrystalCardArt({ k, size }: { k: number; size: number }) {
  const inner = size - 12 * k;
  const c = (inner - 8 * k) / 3;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, backgroundColor: '#F2E4CD', padding: 4 * k, flexDirection: 'row', flexWrap: 'wrap' }}>
        {CELLS.map((s, i) => (
          <View key={i} style={{ width: c, height: c, borderRadius: 7 * k, backgroundColor: i % 2 ? '#F7ECD8' : '#FBF3E4', alignItems: 'center', justifyContent: 'center' }}>
            <Image source={SPR[s]} style={{ width: c * 0.98, height: c * 0.98 }} contentFit="contain" transition={0} />
          </View>
        ))}
      </View>
    </View>
  );
}
