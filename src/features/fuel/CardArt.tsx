import { Image } from 'expo-image';
import { View } from 'react-native';
import { FACES } from '@/features/characters/faces';
import { MiniCapsule } from './Board';
import { FUEL_COLOR } from './levels';

/** Three rockets on a white card as the game's card art: the left one full with its face stamp, two mid-sort. */
const COLORS = [FUEL_COLOR.bloop, FUEL_COLOR.bibo, FUEL_COLOR.linky] as string[];
const TUBES = [[0, 0, 0, 0], [1, 2, 1], [2, 1, 2, 2]];

export function FuelCardArt({ k, size }: { k: number; size: number }) {
  const inner = size - 12 * k;
  const w = inner * 0.17;
  const gap = w * 0.38;
  const fs = w * 0.7;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, backgroundColor: '#F6EBD9', overflow: 'hidden', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap, paddingBottom: inner * 0.05 }}>
        {TUBES.map((t, i) => (
          <View key={i}>
            <MiniCapsule id={`card${i}`} w={w} tube={t} colors={COLORS} />
            {i === 0 ? (
              <View style={{ position: 'absolute', left: (w - fs - 4) / 2, top: -fs * 1.05, width: fs + 4, height: fs + 4, borderRadius: fs, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px ${fs * 0.25}px rgba(255,180,0,0.9)` }}>
                <View style={{ width: fs, height: fs, borderRadius: fs, backgroundColor: COLORS[0], alignItems: 'center', justifyContent: 'center' }}>
                  <Image source={FACES.bloop} style={{ width: fs * 0.92, height: fs * 0.92 }} contentFit="contain" transition={0} />
                </View>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}
