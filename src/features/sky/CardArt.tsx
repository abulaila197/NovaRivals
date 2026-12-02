import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

const NIMBUS = require('../../../assets/characters/full/nimbus.webp');
const B = '#4A2A18';

/** A white card with a little wood tower: planks, brick walls and Nimbus bouncing up, as the game's card art. */
export function SkyCardArt({ k, size }: { k: number; size: number }) {
  const S = size - 12 * k;
  const plank = (x: number, y: number, w: number, c = '#D7A26C') => (
    <Rect x={x * 100} y={y * 100} width={w * 100} height={7} rx={3.5} fill={c} stroke={B} strokeWidth={1.6} />
  );
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, backgroundColor: '#F6EBD9', overflow: 'hidden' }}>
        <Svg width={S} height={S} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Ellipse cx={70} cy={22} rx={16} ry={6} fill="#FFFFFF" opacity={0.8} />
          <Rect x={0} y={0} width={10} height={100} fill="#B9824E" />
          <Rect x={90} y={0} width={10} height={100} fill="#B9824E" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <Path key={i} d={`M0 ${i * 15} h10 M90 ${i * 15} h10`} stroke="#8A5A32" strokeWidth={1.2} />)}
          <Path d="M10 0 V100 M90 0 V100" stroke={B} strokeWidth={1.6} />
          {plank(0.16, 0.84, 0.36)}
          {plank(0.52, 0.62, 0.3, '#7FC7E8')}
          {plank(0.2, 0.4, 0.32)}
          {plank(0.55, 0.18, 0.28, '#E9A45B')}
        </Svg>
        <Image source={NIMBUS} style={{ position: 'absolute', left: S * 0.22, top: S * 0.12, width: S * 0.34, height: S * 0.43, transform: [{ rotate: '-8deg' }] }} contentFit="contain" transition={0} />
      </View>
    </View>
  );
}
