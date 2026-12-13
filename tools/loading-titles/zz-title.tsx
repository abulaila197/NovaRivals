import { useFonts } from 'expo-font';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FONTS, PAGES, Title } from '../../tools/loading-titles/TitleLooks';
import { useI18n } from '@/i18n';
import type { ModeKey } from '@/theme/colors';

export default function ZzTitle() {
  const { m } = useLocalSearchParams<{ m: ModeKey }>();
  const { t, lang } = useI18n();
  const page = PAGES[m ?? 'free'];
  const ar = lang === 'ar';
  const fam = page.look.font[ar ? 'ar' : 'en'];
  const [ok] = useFonts({ [fam]: FONTS[fam] });
  if (!ok) return null;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: 1400, height: 700, alignItems: 'center', justifyContent: 'center' }}>
      <View nativeID="art" style={{ width: 1300, alignItems: 'center', paddingVertical: 60 }}><Title text={t(page.label)} look={page.look} k={3} ar={ar} /></View>
    </View>
  );
}
