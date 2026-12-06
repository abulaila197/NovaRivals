import { Image } from 'expo-image';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path } from 'react-native-svg';
import { SPRITES } from './sprites';

/** A white card with the Flow meteors, one cut in two by the blade, and the 0:45 round clock (Yazan 2026-12-06, card A). */
export function SlashCardArt({ k, size }: { k: number; size: number }) {
  const m = size * 0.4;
  const rock = (name: string, x: number, y: number, z: number, rot: number) => (
    <Image source={SPRITES[name]} style={{ position: 'absolute', left: x * size - (m * z) / 2, top: y * size - (m * z) / 2, width: m * z, height: m * z, transform: [{ rotate: `${rot}deg` }] }} contentFit="contain" transition={0} />
  );
  const S = size - 12 * k;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, backgroundColor: '#F6EBD9', overflow: 'hidden' }}>
        {rock('rock-violet', 0.27, 0.36, 0.78, -12)}
        {rock('gold', 0.76, 0.3, 0.72, 15)}
        {rock('rock-mint', 0.24, 0.74, 0.62, 8)}
        {rock('rock-coral-top', 0.49, 0.53, 1.02, -28)}
        {rock('rock-coral-bot', 0.57, 0.66, 1.02, -28)}
        <Svg width={S} height={S} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Path d={`M${S * 0.08} ${S * 0.92} Q${S * 0.45} ${S * 0.62} ${S * 0.94} ${S * 0.42} L${S * 0.92} ${S * 0.47} Q${S * 0.47} ${S * 0.68} ${S * 0.08} ${S * 0.92} Z`} fill="#A8E8F5" fillOpacity={0.6} />
          <Path d={`M${S * 0.08} ${S * 0.92} Q${S * 0.45} ${S * 0.64} ${S * 0.94} ${S * 0.43} L${S * 0.93} ${S * 0.455} Q${S * 0.46} ${S * 0.66} ${S * 0.08} ${S * 0.92} Z`} fill="#FFFFFF" />
        </Svg>
        <View style={{ position: 'absolute', top: S * 0.05, alignSelf: 'center', backgroundColor: '#3A1E10', borderRadius: 12 * k, paddingHorizontal: 9 * k, paddingVertical: 1 * k }}>
          <Text numberOfLines={1} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 13 * k, lineHeight: 18 * k, color: '#FFFFFF' }}>0:45</Text>
        </View>
      </View>
    </View>
  );
}
