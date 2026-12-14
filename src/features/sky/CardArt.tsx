import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const NIMBUS = require('../../../assets/characters/jump/nimbus.webp');
const AR = 355 / 420;
const B = '#4A2A18';

/**
 * Sky Tower's card (Yazan 2026-12-13: the card showed the old look). The new flat style of the game: the sky climbs
 * through the tower's themes (morning, sunset, night, space), flat walls and platforms with no shine, no hearts, and
 * Nimbus on a big jump.
 * NOTE (Yazan 2026-12-14, card pick B): the shipped card assets/images/cards/sky-tower.webp is now a REAL game frame
 * (sunset theme with a laser and a ring), not a bake of this component. Kept as the fallback drawing only.
 */
export function SkyCardArt({ k, size }: { k: number; size: number }) {
  const S = size - 12 * k;
  // a flat platform: one colour, dark outline, soft shadow under it
  const plank = (x: number, y: number, w: number, c: string, o = B) => (
    <>
      <Rect x={x + 1} y={y + 2} width={w} height={6} rx={3} fill="#000000" opacity={0.12} />
      <Rect x={x} y={y} width={w} height={6} rx={3} fill={c} stroke={o} strokeWidth={1.4} />
    </>
  );
  const h = S * 0.27;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, overflow: 'hidden' }}>
        <Svg width={S} height={S} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            {/* bottom to top: morning, sunset, night, space (the themes in the order you climb through them) */}
            <LinearGradient id="sky" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#FCF1DE" />
              <Stop offset="0.22" stopColor="#F5DDB9" />
              <Stop offset="0.4" stopColor="#FFD3A8" />
              <Stop offset="0.52" stopColor="#F39C8C" />
              <Stop offset="0.68" stopColor="#2D3D70" />
              <Stop offset="0.84" stopColor="#24123E" />
              <Stop offset="1" stopColor="#40205F" />
            </LinearGradient>
            <LinearGradient id="wall" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#D49A68" />
              <Stop offset="0.45" stopColor="#B9705C" />
              <Stop offset="0.7" stopColor="#3E4B7C" />
              <Stop offset="1" stopColor="#4D3B72" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={100} height={100} fill="url(#sky)" />
          {/* space: a ringed planet and stars; night: stars; morning: a cloud */}
          <Circle cx={72} cy={12} r={6} fill="#7FE3D2" />
          <Ellipse cx={72} cy={12} rx={10} ry={2.4} fill="none" stroke="#FFFFFF" strokeWidth={1.2} opacity={0.85} />
          {[[24, 8], [44, 15], [58, 26], [30, 30], [80, 34], [50, 5], [64, 40]].map(([x, y], i) => (
            <Circle key={i} cx={x} cy={y} r={i % 2 ? 0.9 : 1.3} fill="#FFFFFF" opacity={0.9} />
          ))}
          <Ellipse cx={36} cy={80} rx={11} ry={3.6} fill="#FFFFFF" opacity={0.8} />
          <Ellipse cx={70} cy={58} rx={8} ry={2.6} fill="#FFECDC" opacity={0.7} />
          {/* flat side walls */}
          <Rect x={0} y={0} width={9} height={100} fill="url(#wall)" />
          <Rect x={91} y={0} width={9} height={100} fill="url(#wall)" />
          <Path d="M9 0 V100 M91 0 V100" stroke={B} strokeWidth={1.4} opacity={0.8} />
          {plank(16, 88, 30, '#F4BC84')}
          {plank(54, 72, 26, '#FFE6BC')}
          {plank(20, 50, 26, '#FFE6BC', '#5A2A1E')}
          {plank(14, 32, 22, '#A9BDF0', '#10162E')}
          {plank(34, 14, 20, '#7FE3D2', '#160B26')}
          {/* the big jump: a light trail from the plank it left */}
          <Path d="M66 70 Q64 56 62 44" stroke="#FFFFFF" strokeWidth={3.2} fill="none" strokeLinecap="round" opacity={0.75} strokeDasharray="0.1 5" />
          <Ellipse cx={67} cy={71} rx={8} ry={2} fill="#FFFFFF" opacity={0.85} />
        </Svg>
        <Image
          source={NIMBUS}
          style={{ position: 'absolute', left: S * 0.62 - (h * AR) / 2, top: S * 0.2, width: h * AR, height: h, transform: [{ rotate: '-6deg' }] }}
          contentFit="contain"
          transition={0}
        />
      </View>
    </View>
  );
}
