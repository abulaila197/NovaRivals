import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { GameDef } from '@/features/games/types';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

/**
 * A game's card on a mode page (Free play, League, Tournament, Co-op): its art and name, with something beside the
 * name (Free play: the score; League/Tournament: the tier you are at).
 */
export function GameCard({ game, side, onPress }: { game: GameDef<any>; side?: ReactNode; onPress: () => void }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { k, W } = useFrame();
  const { t, titleFont, lang, isRTL } = useI18n();
  const cardW = Math.min(W - 36 * k, 520);
  const artW = cardW - 28 * k;
  const Art = game.CardArt;
  const title = t(game.label);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: cardW, borderRadius: 26 * k, backgroundColor: C.cream, padding: 14 * k, gap: 10 * k, boxShadow: `0px ${4 * k}px 0px #D9C3A0, 0px ${10 * k}px ${20 * k}px rgba(90,52,32,0.14)` }}>
        <View style={{ height: 210 * k, borderRadius: 18 * k, backgroundColor: '#1B2447', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {/* the game's scene drawn in Flow; the little board sits on top */}
          <Image source={game.cardBg} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" contentPosition="bottom" transition={0} />
          <Art k={k} size={Math.min(artW, 190 * k)} />
        </View>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: side ? 'space-between' : 'center', paddingHorizontal: 4 * k }}>
          <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 26 * k, lineHeight: (lang === 'ar' ? 40 : 32) * k, color: C.brownDark, includeFontPadding: false }}>{title}</Text>
          {side}
        </View>
      </View>
    </Pressable>
  );
}
