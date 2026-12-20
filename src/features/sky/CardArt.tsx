import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

const NIMBUS = require('../../../assets/characters/jump/nimbus.webp');
const AR = 355 / 420;
const B = '#4A2A18';

/**
 * Sky Tower's card (Yazan 2026-12-14, pick A "cream climb", no sun, smaller hero): the cream morning sky of the first
 * theme between the tower's flat walls, three big chunky planks (a spring on the lowest, floor 120 on the top one), a
 * gold boost ring and Nimbus on a big jump with a light trail. Big clear shapes like the other game cards. Baked to
 * assets/images/cards/sky-tower.webp (tools/card-art).
 */
export function SkyCardArt({ k, size }: { k: number; size: number }) {
  const S = size - 12 * k;
  const plank = (x: number, y: number, w: number) => (
    <>
      <Rect x={x + 0.8} y={y + 1.6} width={w} height={7} rx={3.5} fill="#000000" opacity={0.13} />
      <Rect x={x} y={y} width={w} height={7} rx={3.5} fill="#F4BC84" stroke={B} strokeWidth={1.3} />
      <Rect x={x + 2} y={y + 1.2} width={w - 4} height={2.24} rx={1.12} fill="#FFF3DE" opacity={0.55} />
    </>
  );
  const h = S * 0.31;
  const trail = 'M31 77 Q38 62 44 50';
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, overflow: 'hidden' }}>
        <Svg width={S} height={S} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FCF1DE" />
              <Stop offset="1" stopColor="#F5DDB9" />
            </LinearGradient>
            <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#D49A68" />
              <Stop offset="1" stopColor="#C08550" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={100} height={100} fill="url(#sky)" />
          <Ellipse cx={30} cy={22} rx={11} ry={3.4} fill="#FFFFFF" opacity={0.85} />
          <Ellipse cx={68} cy={44} rx={8} ry={2.6} fill="#FFFFFF" opacity={0.7} />
          {/* the tower's flat side walls */}
          <Rect x={0} y={0} width={8} height={100} fill="url(#wall)" />
          <Rect x={92} y={0} width={8} height={100} fill="url(#wall)" />
          {[12, 30, 48, 66, 84].map((y) => (
            <Path key={y} d={`M0 ${y} H8 M92 ${y + 9} H100`} stroke="#B47A48" strokeWidth={0.9} opacity={0.6} />
          ))}
          <Path d="M8 0 V100 M92 0 V100" stroke={B} strokeWidth={1.3} opacity={0.85} />
          {plank(14, 88, 34)}
          {/* the spring on the lowest plank */}
          <Path d="M27.5 88 L34.5 86 L27.5 84 L34.5 82 L27.5 80" stroke={B} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Rect x={25} y={77.5} width={12} height={3} rx={1.5} fill="#F5B62E" stroke={B} strokeWidth={1} />
          {plank(14, 60, 28)}
          {plank(58, 40, 26)}
          <SvgText x={71} y={38} fontFamily="Baloo2_800ExtraBold" fontWeight="800" fontSize={6.5} fill={B} textAnchor="middle">120</SvgText>
          {/* a gold boost ring with its up arrow */}
          <Circle cx={24} cy={24} r={9.4} fill="none" stroke={B} strokeWidth={0.9} opacity={0.55} />
          <Circle cx={24} cy={24} r={7.6} fill="none" stroke="#F5B62E" strokeWidth={3.2} />
          <Circle cx={24} cy={24} r={7} fill="none" stroke="#FFF3C2" strokeWidth={1.1} />
          <Path d="M24 19.6 L27.6 24 L25.4 24 L25.4 28 L22.6 28 L22.6 24 L20.4 24 Z" fill="#F5B62E" opacity={0.9} />
          {/* the big jump's light trail from the spring */}
          <Path d={trail} stroke="#FFFFFF" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.35} />
          <Path d={trail} stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.9} strokeDasharray="0.1 4.2" />
        </Svg>
        <Image source={NIMBUS} style={{ position: 'absolute', left: S * 0.5 - (h * AR) / 2, top: S * 0.13, width: h * AR, height: h, transform: [{ rotate: '-8deg' }] }} contentFit="contain" transition={0} />
      </View>
    </View>
  );
}
