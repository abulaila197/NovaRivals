import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

const NIMBUS = require('../../../assets/characters/jump/nimbus.webp');
const AR = 355 / 420;
const B = '#4A2A18';

/** two card looks for review (Yazan 2026-12-02: no cloud pose, smaller character) */
export type SkyCardLook = 'leap' | 'wall';
let LOOK: SkyCardLook = 'leap';
export const setSkyCardLook = (l: SkyCardLook) => { LOOK = l; };
// screenshot builds: ?card=wall shows the second look
if (process.env.EXPO_PUBLIC_SHOTS === '1' && typeof location !== 'undefined' && new URLSearchParams(location.search).get('card') === 'wall') LOOK = 'wall';

/** A white card with a little wood tower: brick walls, planks and Nimbus in the jump pose, as the game's card art. */
export function SkyCardArt({ k, size }: { k: number; size: number }) {
  const S = size - 12 * k;
  const wall = LOOK === 'wall';
  const plank = (x: number, y: number, w: number, c = '#D7A26C') => (
    <>
      <Rect x={x + 1.2} y={y + 1.6} width={w} height={6.5} rx={3.25} fill={B} opacity={0.14} />
      <Rect x={x} y={y} width={w} height={6.5} rx={3.25} fill={c} stroke={B} strokeWidth={1.5} />
      <Rect x={x + 2} y={y + 1.1} width={w - 4} height={1.7} rx={0.85} fill="#FFF3DE" />
    </>
  );
  const bricks = (x0: number) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
    <Path key={`${x0}${i}`} d={`M${x0} ${i * 13 + 6} h10 M${x0 + (i % 2 ? 3 : 7)} ${i * 13 + 6} v13`} stroke="#8A5A32" strokeWidth={1.1} />
  ));
  // the character a quarter of the card tall (Yazan 2026-12-02: smaller)
  const h = S * (wall ? 0.34 : 0.26);
  return (
    <View pointerEvents="none" style={{ width: size, height: size, backgroundColor: '#FFFFFF', borderRadius: 14 * k, padding: 6 * k, transform: [{ rotate: '-4deg' }], boxShadow: `0px ${6 * k}px ${16 * k}px rgba(0,0,0,0.3)` }}>
      <View style={{ flex: 1, borderRadius: 10 * k, backgroundColor: '#F6EBD9', overflow: 'hidden' }}>
        <Svg width={S} height={S} viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Ellipse cx={34} cy={16} rx={13} ry={4.5} fill="#FFFFFF" opacity={0.85} />
          <Ellipse cx={70} cy={56} rx={10} ry={3.5} fill="#FFFFFF" opacity={0.7} />
          <Rect x={0} y={0} width={10} height={100} fill="#B9824E" />
          <Rect x={90} y={0} width={10} height={100} fill="#B9824E" />
          {bricks(0)}
          {bricks(90)}
          <Path d="M10 0 V100 M90 0 V100" stroke={B} strokeWidth={1.6} />
          {wall ? (
            <>
              {plank(14, 86, 30)}
              {plank(50, 66, 26, '#7FC7E8')}
              {plank(18, 40, 28)}
              {plank(56, 16, 24, '#E9A45B')}
              {/* the run into the wall and the bounce off it */}
              <Path d="M30 84 Q64 64 87 46 Q70 30 56 22" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" strokeDasharray="0.1 5" />
              <Path d="M84 38 l5 -3 M85 46 l5 0 M84 54 l5 3" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" />
              <Path d="M84 38 l5 -3 M85 46 l5 0 M84 54 l5 3" stroke={B} strokeWidth={0.8} strokeLinecap="round" opacity={0.5} />
            </>
          ) : (
            <>
              {plank(16, 86, 30)}
              {plank(52, 70, 28, '#7FC7E8')}
              {plank(20, 44, 26)}
              {plank(30, 18, 22, '#E9A45B')}
              {/* the plank it just left: dust and speed lines */}
              <Ellipse cx={66} cy={69} rx={9} ry={2.2} fill="#FFFFFF" opacity={0.9} />
              <Path d="M58 62 v-7 M66 64 v-10 M74 62 v-7" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
              <Path d="M58 62 v-7 M66 64 v-10 M74 62 v-7" stroke={B} strokeWidth={0.7} strokeLinecap="round" opacity={0.35} />
            </>
          )}
        </Svg>
        <Image
          source={NIMBUS}
          style={wall
            ? { position: 'absolute', left: S * 0.86 - h * AR, top: S * 0.2, width: h * AR, height: h, transform: [{ scaleX: -1 }, { rotate: '8deg' }] }
            : { position: 'absolute', left: S * 0.66 - (h * AR) / 2, top: S * 0.28, width: h * AR, height: h, transform: [{ rotate: '-6deg' }] }}
          contentFit="contain"
          transition={0}
        />
      </View>
    </View>
  );
}
