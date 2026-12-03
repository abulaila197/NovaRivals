import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { GAMES } from '@/features/games/registry';
import { ShareCard } from '@/features/social/share';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';

/** Screenshot builds only: the share picture of a board game and of a run game, side by side. */
export default function ShareFx() {
  const you = useYou();
  const { lang } = useI18n();
  if (process.env.EXPO_PUBLIC_SHOTS !== '1') return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 12, backgroundColor: '#ddd' }}>
      <ShareCard info={{ game: GAMES['crew-route'], line: lang === 'ar' ? 'المستوى 58' : 'Level 58', big: '1:23' }} char={you.char} name={you.name[lang]} />
      <ShareCard info={{ game: GAMES['meteor-slash'], line: lang === 'ar' ? 'الأفضل 412' : 'Best 412', big: '340' }} char={you.char} name={you.name[lang]} />
    </View>
  );
}
