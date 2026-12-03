import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { F } from '@/theme/fonts';
import { SPARKS_MAX, useWallet } from '@/features/game/wallet';

/** Sparks counter: dark round badge with a yellow bolt, then "85/100". */
/** Shows the saved Sparks from the wallet. */
export function SparksPill({ k }: { value?: number; max?: number; k: number }) {
  const { isRTL, t } = useI18n();
  const value = useWallet().wallet.sparks;
  const max = SPARKS_MAX;
  return (
    <View
      accessibilityLabel={`${t('sparks')} ${value}/${max}`}
      style={[
        s.pill,
        {
          flexDirection: isRTL ? 'row-reverse' : 'row',
          gap: 6 * k,
          borderRadius: 22 * k,
          paddingVertical: 3 * k,
          paddingLeft: (isRTL ? 14 : 5) * k,
          paddingRight: (isRTL ? 5 : 14) * k,
          boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}`,
        },
      ]}
    >
      <View style={[s.bolt, { width: 30 * k, height: 30 * k, borderRadius: 15 * k }]}>
        <Svg width={16 * k} height={18 * k} viewBox="0 0 16 18">
          <Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} />
        </Svg>
      </View>
      {/* numbers always read left to right */}
      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
        <Text style={[s.num, { fontSize: 21 * k, lineHeight: 28 * k }]}>{value}</Text>
        <Text style={[s.max, { fontSize: 13 * k, lineHeight: 28 * k }]}>/{max}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  pill: { alignItems: 'center', backgroundColor: C.cream },
  bolt: { backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: F.bodyHeavy, color: C.brown, includeFontPadding: false },
  max: { fontFamily: F.body, color: C.brownSoft, includeFontPadding: false },
});
