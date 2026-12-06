import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { F } from '@/theme/fonts';
import { clock, useNextSpark, useSparks } from '@/features/game/sparks';
import { SPARKS_MAX, useWallet } from '@/features/game/wallet';
import { useShop } from '@/features/shop/store';

/**
 * Sparks counter: dark round badge with a yellow bolt, then "85/120". While the bar refills, the time to the next
 * Spark sits at the end of the pill; with Unlimited Sparks it shows ∞. A tap opens the Sparks sheet.
 */
export function SparksPill({ k }: { k: number }) {
  const { isRTL, t } = useI18n();
  const value = useWallet().wallet.sparks;
  const { unlimited } = useShop();
  const { openSparks } = useSparks();
  const next = useNextSpark();
  const max = SPARKS_MAX;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unlimited ? `${t('sparks')} ∞` : `${t('sparks')} ${value}/${max}`}
      onPress={openSparks}
      style={({ pressed }) => [
        s.pill,
        {
          flexDirection: isRTL ? 'row-reverse' : 'row',
          gap: 6 * k,
          borderRadius: 22 * k,
          paddingVertical: 3 * k,
          paddingLeft: (isRTL ? 14 : 5) * k,
          paddingRight: (isRTL ? 5 : 14) * k,
          boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}`,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
    >
      <View style={[s.bolt, { width: 30 * k, height: 30 * k, borderRadius: 15 * k }]}>
        <Svg width={16 * k} height={18 * k} viewBox="0 0 16 18">
          <Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} />
        </Svg>
      </View>
      {/* numbers always read left to right */}
      {unlimited ? (
        <Text style={[s.num, { fontSize: 24 * k, lineHeight: 28 * k }]}>∞</Text>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Text style={[s.num, { fontSize: 21 * k, lineHeight: 28 * k }]}>{value}</Text>
          <Text style={[s.max, { fontSize: 13 * k, lineHeight: 28 * k }]}>/{max}</Text>
        </View>
      )}
      {next !== null ? (
        <View style={{ backgroundColor: '#F6E9D2', borderRadius: 9 * k, paddingHorizontal: 6 * k, minWidth: 40 * k, alignItems: 'center' }}>
          <Text style={[s.max, { fontFamily: F.bodyHeavy, color: C.brownMid, fontSize: 12 * k, lineHeight: 18 * k }]}>{clock(next)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  pill: { alignItems: 'center', backgroundColor: C.cream },
  bolt: { backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: F.bodyHeavy, color: C.brown, includeFontPadding: false },
  max: { fontFamily: F.body, color: C.brownSoft, includeFontPadding: false },
});
