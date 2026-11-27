import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const STAR = 'M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z';

/** Power stars (filled up to `n` of 5). */
export function Stars({ n, size, k }: { n: number; size: number; k: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 * k }} accessibilityLabel={`${n} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Svg key={i} width={size * k} height={size * k} viewBox="0 0 24 24">
          <Path d={STAR} fill={i <= n ? '#F2B53A' : '#E2CDB0'} stroke={i <= n ? '#B88B26' : 'none'} strokeWidth={1.2} strokeLinejoin="round" />
        </Svg>
      ))}
    </View>
  );
}
