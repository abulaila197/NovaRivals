import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

const fmt = (n: number, lang: 'en' | 'ar') => `#${n.toLocaleString('en-US')}`;

/** Free-play rank. When `from` is given, the number rolls from the old rank to the new one with an up/down arrow. */
export function RankPill({ k, rank, from, size = 1 }: { k: number; rank: number; from?: number; size?: number }) {
  const { t, heavyFont, lang, isRTL } = useI18n();
  const [shown, setShown] = useState(from ?? rank);
  useEffect(() => {
    if (from === undefined || from === rank) { setShown(rank); return; }
    const t0 = Date.now();
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / 1100);
      setShown(Math.round(from + (rank - from) * (1 - Math.pow(1 - p, 3))));
      if (p >= 1) clearInterval(id);
    }, 33);
    const s = setTimeout(() => play(rank < from ? 'place' : 'heart'), 200);
    return () => { clearInterval(id); clearTimeout(s); };
  }, [rank, from]);
  const up = from !== undefined && rank < from;
  const down = from !== undefined && rank > from;
  const z = k * size;
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', alignSelf: 'center', gap: 6 * z, backgroundColor: '#FFFFFF', borderRadius: 16 * z, paddingHorizontal: 12 * z, paddingVertical: 3 * z, boxShadow: `0px ${2 * z}px ${8 * z}px ${C.shadow}` }}>
      <Svg width={18 * z} height={18 * z} viewBox="0 0 24 24"><Path d="M4 20h16M7 20V11h3v9M11 20V6h3v14M15 20v-6h3v6" stroke={C.brownMid} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
      <Text style={{ fontFamily: heavyFont, fontSize: 14 * z, lineHeight: (lang === 'ar' ? 24 : 20) * z, color: C.brownSoft }}>{t('rank')}</Text>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * z, lineHeight: 26 * z, color: C.brownDark }}>{fmt(shown, lang)}</Text>
      {up || down ? (
        <Animated.Text maxFontSizeMultiplier={1} entering={appear(900)} style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: 14 * z, color: up ? '#4F9A3A' : '#C0573F' }}>
          {up ? `▲${(from as number) - rank}` : `▼${rank - (from as number)}`}
        </Animated.Text>
      ) : null}
    </View>
  );
}
