import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/i18n';
import { C, MODE_COLORS, type ModeKey } from '@/theme/colors';

/** Big mode button: soft top-to-bottom gradient, cream rim, darker ledge under it, centred title. No icons, no subtitles. */
export function ModeButton({ k, h = 48, mode, label, onPress }: { k: number; h?: number; mode: ModeKey; label: string; onPress?: () => void }) {
  const { titleFont, lang } = useI18n();
  const c = MODE_COLORS[mode];
  const r = 16 * k;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {({ pressed }) => (
        <View
          style={{
            height: h * k,
            borderRadius: r,
            boxShadow: pressed
              ? `0px ${1 * k}px 0px ${c.ledge}, 0px ${4 * k}px ${8 * k}px rgba(90,52,32,0.12)`
              : `0px ${4 * k}px 0px ${c.ledge}, 0px ${8 * k}px ${14 * k}px rgba(90,52,32,0.14)`,
            transform: [{ translateY: pressed ? 3 * k : 0 }],
          }}
        >
          <View style={{ flex: 1, borderRadius: r, borderWidth: 2.5 * k, borderColor: C.cream, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <LinearGradient colors={[c.top, c.bottom]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            <Text
              numberOfLines={1}
              style={{
                fontFamily: titleFont,
                fontSize: (lang === 'ar' ? 20 : 21) * k,
                lineHeight: (lang === 'ar' ? 30 : 26) * k,
                letterSpacing: lang === 'ar' ? 0 : 0.3 * k,
                color: C.brownDark,
                includeFontPadding: false,
                // the Arabic face sits high in its line box; nudge it to the optical centre
                marginTop: lang === 'ar' ? 4 * k : 0,
              }}
            >
              {label}
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}
