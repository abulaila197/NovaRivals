import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { TIER_INFO, TIERS, tierTitle, type ModeId, type Tier } from './tiers';

/** A tier medal: a round badge in the tier's colours, 1 to 5 stars on it, a crown for the Crown tier. */
export function Medal({ k, tier, size = 52, dim }: { k: number; tier: Tier; size?: number; dim?: boolean }) {
  const [light, dark] = TIER_INFO[tier].col;
  const s = size * k;
  const stars = TIERS.indexOf(tier) + 1;
  return (
    <View style={{ width: s, height: s, opacity: dim ? 0.45 : 1 }}>
      <LinearGradient colors={[light, dark]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ width: s, height: s, borderRadius: s / 2, borderWidth: 3 * k, borderColor: '#FFF8EC', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px 0px ${dark}` }}>
        {tier === 'crown' ? (
          <Svg width={s * 0.56} height={s * 0.42} viewBox="0 0 44 32"><Path d="M3 28 L6 8 L15 17 L22 3 L29 17 L38 8 L41 28 Z" fill="#FFD23F" stroke="#FFF8EC" strokeWidth={2.5} strokeLinejoin="round" /></Svg>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: s * 0.62, justifyContent: 'center', gap: 1 * k }}>
            {Array.from({ length: stars }, (_, i) => (
              <Svg key={i} width={s * 0.2} height={s * 0.2} viewBox="0 0 24 24"><Path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="#FFF8EC" /></Svg>
            ))}
          </View>
        )}
      </LinearGradient>
    </View>
  );
}

/** "Silver League unlocked!" after winning a tier. */
export function Unlocked({ k, text }: { k: number; text: string }) {
  const { heavyFont, lang } = useI18n();
  return (
    <Animated.View entering={ZoomIn.delay(600).springify().damping(9)} style={{ backgroundColor: '#FFD23F', borderRadius: 16 * k, paddingHorizontal: 16 * k, paddingVertical: 6 * k, boxShadow: `0px ${4 * k}px 0px #B88B26` }}>
      <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: '#3A1E10' }}>{text}</Text>
    </Animated.View>
  );
}

/** The tier name under the top bar of a League or Tournament (the top bar itself shows the mode, so long names never clip). */
export function TierCaption({ k, mode, tier }: { k: number; mode: ModeId; tier: Tier }) {
  const { lang, heavyFont, isRTL } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 6 * k, height: 26 * k }}>
      <Medal k={k} tier={tier} size={22} />
      <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: C.brownSoft }}>{tierTitle(mode, tier, lang)}</Text>
    </View>
  );
}
