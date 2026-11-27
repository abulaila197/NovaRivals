import { Pressable, Text } from 'react-native';
import { useReload } from '@/features/start/reload';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

/** Shows the current language (EN / AR). Tapping switches to the other one and restarts the app in it (Yazan 2026-11-27). */
export function LangButton({ k }: { k: number }) {
  const { lang, setLang, heavyFont } = useI18n();
  const reload = useReload();
  const next = lang === 'ar' ? 'en' : 'ar';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={next === 'ar' ? 'العربية' : 'English'}
      onPress={() => {
        setLang(next);
        reload();
      }}
      style={({ pressed }) => ({
        width: 44 * k,
        height: 44 * k,
        borderRadius: 14 * k,
        backgroundColor: C.cream,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}`,
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: 22 * k, color: C.brownMid, includeFontPadding: false }}>{lang === 'ar' ? 'AR' : 'EN'}</Text>
    </Pressable>
  );
}
