import { useEffect } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { PHOTO_BY_ID } from './data';
import { cutOf } from './jigsaw';
import { Piece } from './PieceArt';
import type { Drop } from './store';

/** a plain jigsaw piece icon (repeats) */
export function PieceIcon({ size, color = '#E2CDB0' }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="-14 -14 76 76">
      <Path d="M0 0 H18 C14 -12 34 -12 30 0 H48 V18 C60 14 60 34 48 30 V48 H30 C34 36 14 36 18 48 H0 V30 C-12 34 -12 14 0 18 Z" fill={color} stroke={C.brownMid} strokeWidth={5} strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * The puzzle pieces a win gave: each new piece shows its own bit of the photo; a repeat shows a plain piece and the
 * Sparks it turned into. Sits in result sheets above their main button.
 */
export function DropsRow({ k, drops, dark }: { k: number; drops: Drop[]; dark?: boolean }) {
  const { t, heavyFont, lang, isRTL } = useI18n();
  const n = drops.length;
  useEffect(() => { if (n) play(drops.some((d) => d.kind === 'piece') ? 'piece' : 'sparkGain'); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!drops.length) return null;
  const box = 58 * k;
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', gap: 12 * k }}>
      {drops.map((d, i) => {
        let art;
        if (d.kind === 'piece') {
          const p = PHOTO_BY_ID[d.photo];
          const cut = cutOf(p);
          // sized by the piece's own cell, so its tabs may reach into the box's margin
          const scale = (box * 0.62) / Math.max(cut.cw, cut.ch);
          art = <Piece photo={p} index={d.index} scale={scale} />;
        } else art = <PieceIcon size={box * 0.7} />;
        return (
          <Animated.View key={i} entering={appear(150 + i * 120)} style={{ alignItems: 'center', gap: 2 * k }}>
            <View style={{ width: box, height: box, borderRadius: 16 * k, backgroundColor: '#FFFDF7', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }}>
              {art}
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: dark ? '#FFE7B8' : C.brown }}>
              {d.kind === 'piece' ? t('piecePlus') : `${t('repeatPiece')} +${d.sparks}`}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}
