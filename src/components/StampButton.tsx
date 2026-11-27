import { Image, type ImageSource } from 'expo-image';
import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

/** Width of a stamp column on the 390 frame (the home mode buttons stop at its inner edge). */
export const STAMP_W = 74;

// A cream outline drawn as 8 offset copies behind the label, so it reads over any character behind it.
const RING = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** A round face/symbol stamp with a one-line label under it (shadow baked into the PNG, 8dp padding). */
export function StampButton({ k, source, label, onPress }: { k: number; source: ImageSource; label: string; onPress?: () => void }) {
  const { heavyFont } = useI18n();
  const pad = 8 * k;
  const lab = { fontFamily: heavyFont, fontSize: 13 * k, lineHeight: 18 * k, textAlign: 'center' as const, includeFontPadding: false, width: 74 * k + 12 * k };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ width: STAMP_W * k, alignItems: 'center', gap: 2 * k, transform: [{ scale: pressed ? 0.94 : 1 }] })}
    >
      <Image source={source} style={{ width: 60 * k + 2 * pad, height: 60 * k + 2 * pad, margin: -pad }} contentFit="contain" transition={0} />
      <View style={{ width: 74 * k + 12 * k }}>
        {RING.map(([dx, dy], i) => (
          <Text key={i} aria-hidden numberOfLines={1} adjustsFontSizeToFit
            style={[lab, { position: 'absolute', left: dx * 1.6 * k, top: dy * 1.6 * k, color: C.cream }]}>
            {label}
          </Text>
        ))}
        <Text numberOfLines={1} adjustsFontSizeToFit style={[lab, { color: C.brownMid }]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
