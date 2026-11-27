import { Image, type ImageSource } from 'expo-image';
import { Pressable, Text } from 'react-native';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

/** A round face/symbol stamp with a one-line label under it (shadow baked into the PNG, 8dp padding). */
export function StampButton({ k, source, label, onPress }: { k: number; source: ImageSource; label: string; onPress?: () => void }) {
  const { heavyFont } = useI18n();
  const pad = 8 * k;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ width: 74 * k, alignItems: 'center', gap: 2 * k, transform: [{ scale: pressed ? 0.94 : 1 }] })}
    >
      <Image source={source} style={{ width: 60 * k + 2 * pad, height: 60 * k + 2 * pad, margin: -pad }} contentFit="contain" transition={0} />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: 18 * k, color: C.brownMid, textAlign: 'center', includeFontPadding: false, width: 74 * k + 12 * k }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
