import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SPRITES } from './sprites';

/** A white card with three meteors and a gold blade cutting through one, as the game's card art. */
export function SlashCardArt({ k, size }: { k: number; size: number }) {
  const m = size * 0.4;
  const rock = (name: string, x: number, y: number, z: number, rot: number) => (
    <Image source={SPRITES[name]} style={{ position: 'absolute', left: x * size - (m * z) / 2, top: y * size - (m * z) / 2, width: m * z, height: m * z, transform: [{ rotate: `${rot}deg` }] }} contentFit="contain" transition={0} />
  );
  const S = size - 12 * k;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, backgroundColor: '#F6EBD9', overflow: 'hidden' }}>
        {rock('rock-violet-0', 0.24, 0.3, 0.8, -20)}
        {rock('gold', 0.74, 0.28, 0.85, 15)}
        {rock('rock-coral-0-top', 0.5, 0.6, 1, -28)}
        {rock('rock-coral-0-bot', 0.56, 0.7, 1, -28)}
        <Svg width={S} height={S} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Path d={`M${S * 0.08} ${S * 0.92} Q${S * 0.45} ${S * 0.62} ${S * 0.94} ${S * 0.42} L${S * 0.92} ${S * 0.47} Q${S * 0.47} ${S * 0.68} ${S * 0.08} ${S * 0.92} Z`} fill="#FFD23F" fillOpacity={0.5} />
          <Path d={`M${S * 0.08} ${S * 0.92} Q${S * 0.45} ${S * 0.64} ${S * 0.94} ${S * 0.43} L${S * 0.93} ${S * 0.455} Q${S * 0.46} ${S * 0.66} ${S * 0.08} ${S * 0.92} Z`} fill="#FFFFFF" />
        </Svg>
      </View>
    </View>
  );
}
