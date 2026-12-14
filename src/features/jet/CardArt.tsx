import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const ARGO = require('../../../assets/characters/fly/argo.webp');
const GATE = require('../../../assets/images/jet/gate-0.webp');
const AR = 316 / 420;
const GAR = 218 / 1308;

/**
 * Jet Hop's card: the cream sky of the first theme, two of Yazan's Flow gates (coral pipes, cream caps), a gold boost
 * fuel cell in the far gap and Argo (the game's own character) flying through on a gold trail. Baked to
 * assets/images/cards/jet-hop.webp (tools/card-art).
 */
export function JetCardArt({ k, size }: { k: number; size: number }) {
  const S = size - 12 * k;
  const gw = S * 0.2;
  const gh = gw / GAR;
  const gate = (x: number, gapY: number, gap: number) => (
    <>
      <Image source={GATE} style={{ position: 'absolute', left: S * x - gw / 2, top: S * (gapY + gap / 2), width: gw, height: gh }} contentFit="contain" transition={0} />
      <Image source={GATE} style={{ position: 'absolute', left: S * x - gw / 2, top: S * (gapY - gap / 2) - gh, width: gw, height: gh, transform: [{ scaleY: -1 }] }} contentFit="contain" transition={0} />
    </>
  );
  const h = S * 0.24;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, overflow: 'hidden' }}>
        <Svg width={S} height={S} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FCF1DE" />
              <Stop offset="1" stopColor="#F5DDB9" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={100} height={100} fill="url(#sky)" />
          <Circle cx={80} cy={18} r={9} fill="#FFE1A6" />
          <Ellipse cx={28} cy={20} rx={11} ry={3.6} fill="#FFFFFF" opacity={0.8} />
          <Ellipse cx={60} cy={34} rx={8} ry={2.6} fill="#FFFFFF" opacity={0.7} />
          <Path d="M0 84 Q20 76 40 82 T80 80 T100 82 V100 H0 Z" fill="#D49A68" opacity={0.35} />
          <Path d="M0 90 Q25 86 50 90 T100 89 V100 H0 Z" fill="#B47A48" opacity={0.45} />
          {/* the gold trail Argo leaves */}
          <Path d="M2 64 Q16 58 26 61 T44 54" stroke="#F5B62E" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.35} />
          <Path d="M2 64 Q16 58 26 61 T44 54" stroke="#FFD86B" strokeWidth={2.4} fill="none" strokeLinecap="round" opacity={0.85} />
        </Svg>
        {gate(0.3, 0.5, 0.36)}
        {gate(0.8, 0.42, 0.36)}
        <Svg width={S} height={S} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>
          {/* the boost fuel cell (Canvas.tsx fuelCell) */}
          <Circle cx={80} cy={42} r={8.5} fill="#FFD65A" opacity={0.3} />
          <Rect x={78} y={34.2} width={4} height={2.4} rx={0.8} fill="#969CAA" stroke="#4A2A18" strokeWidth={0.9} />
          <Rect x={76.3} y={36} width={7.4} height={11.5} rx={2} fill="#FFC42E" stroke="#4A2A18" strokeWidth={1.2} />
          <Path d="M80.7 38 L78.7 41.6 L80.2 41.6 L79.7 44.8 L82.2 40.8 L80.7 40.8 Z" fill="#FFFFFF" stroke="#4A2A18" strokeWidth={0.6} strokeLinejoin="round" />
        </Svg>
        <Image source={ARGO} style={{ position: 'absolute', left: S * 0.52 - (h * AR) / 2, top: S * 0.38, width: h * AR, height: h, transform: [{ rotate: '-8deg' }] }} contentFit="contain" transition={0} />
      </View>
    </View>
  );
}
