import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path, Rect } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C, MODE_COLORS, type ModeKey } from '@/theme/colors';

/** Big mode button: soft top-to-bottom gradient, cream rim, darker ledge under it, centred title. No icons, no subtitles. */
/** locked: a small lock sits at the end of the button and the title fades (still pressable, to say how to open it). */
export function ModeButton({ k, h = 48, mode, label, onPress, locked }: { k: number; h?: number; mode: ModeKey; label: string; onPress?: () => void; locked?: boolean }) {
  const { titleFont, lang, isRTL } = useI18n();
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
              numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}
              style={{
                fontFamily: titleFont,
                fontSize: (lang === 'ar' ? 20 : 21) * k,
                lineHeight: (lang === 'ar' ? 30 : 26) * k,
                letterSpacing: lang === 'ar' ? 0 : 0.3 * k,
                color: C.brownDark,
                includeFontPadding: false,
                // the Arabic face sits high in its line box; nudge it to the optical centre
                marginTop: lang === 'ar' ? 4 * k : 0,
                opacity: locked ? 0.55 : 1,
              }}
            >
              {label}
            </Text>
            {locked ? (
              <View style={{ position: 'absolute', [isRTL ? 'left' : 'right']: 14 * k }}>
                <Svg width={20 * k} height={20 * k} viewBox="0 0 24 24">
                  <Path d="M7 10V7a5 5 0 0 1 10 0v3" stroke={C.brownDark} strokeWidth={2.6} fill="none" strokeLinecap="round" opacity={0.6} />
                  <Rect x={4.5} y={10} width={15} height={11} rx={3} fill={C.brownDark} opacity={0.6} />
                </Svg>
              </View>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
