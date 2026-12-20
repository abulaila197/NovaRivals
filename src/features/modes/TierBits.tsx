import { Image } from 'expo-image';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { tierTitle, type ModeId, type Tier } from './tiers';

/** Tier medals drawn in Flow (Yazan 2026-11-28), cut from newapp/art/tier-medals.jpg. */
const MEDALS: Record<Tier, number> = {
  bronze: require('../../../assets/images/medals/bronze.webp'),
  silver: require('../../../assets/images/medals/silver.webp'),
  gold: require('../../../assets/images/medals/gold.webp'),
  platinum: require('../../../assets/images/medals/platinum.webp'),
  diamond: require('../../../assets/images/medals/diamond.webp'),
  crown: require('../../../assets/images/medals/crown.webp'),
};

/** A tier medal (Bronze to Crown); dim = still locked. */
export function Medal({ k, tier, size = 52, dim }: { k: number; tier: Tier; size?: number; dim?: boolean }) {
  const s = size * k;
  return <Image source={MEDALS[tier]} style={{ width: s, height: s, opacity: dim ? 0.45 : 1 }} contentFit="contain" transition={0} />;
}

/** "Silver League unlocked!" after winning a tier. */
export function Unlocked({ k, text }: { k: number; text: string }) {
  const { heavyFont, lang } = useI18n();
  return (
    <Animated.View entering={appear(600)} style={{ backgroundColor: '#FFD23F', borderRadius: 16 * k, paddingHorizontal: 16 * k, paddingVertical: 6 * k, boxShadow: `0px ${4 * k}px 0px #B88B26` }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: '#3A1E10' }}>{text}</Text>
    </Animated.View>
  );
}

/** The tier name under the top bar of a League or Tournament (the top bar itself shows the mode, so long names never clip). */
export function TierCaption({ k, mode, tier }: { k: number; mode: ModeId; tier: Tier }) {
  const { lang, heavyFont, isRTL } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 6 * k, height: 26 * k }}>
      <Medal k={k} tier={tier} size={22} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: C.brownSoft }}>{tierTitle(mode, tier, lang)}</Text>
    </View>
  );
}
