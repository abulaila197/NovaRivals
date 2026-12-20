import { Image } from 'expo-image';
import { Children, useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import type { GameDef } from '@/features/games/types';
import { buildStep, UnderCover } from '@/features/loading/ModeLoading';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { cardGrid, cardScale, useFrame } from '@/theme/scale';
import { tapLog } from '@/lib/tapLog';

/**
 * A game's card on a mode page (Free play, League, Tournament, Co-op): its art and name, with something beside the
 * name (Free play: the score; League/Tournament: the tier you are at).
 */
export function GameCard({ game, side, onPress }: { game: GameDef<any>; side?: ReactNode; onPress: () => void }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { k, W } = useFrame();
  const { t, titleFont, lang, isRTL } = useI18n();
  const { cardW } = cardGrid(k, W);
  const ck = cardScale(k, W);
  const artW = cardW - 28 * ck;
  const title = t(game.label);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPressIn={() => tapLog(`card ${game.id}: finger down`)}
      onPressOut={() => tapLog(`card ${game.id}: finger up`)}
      onPress={() => { tapLog(`card ${game.id}: press`); onPress(); }}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: cardW, borderRadius: 26 * ck, backgroundColor: C.cream, padding: 14 * ck, gap: 10 * ck, boxShadow: `0px ${4 * ck}px 0px #D9C3A0, 0px ${10 * ck}px ${20 * ck}px rgba(90,52,32,0.14)` }}>
        <View style={{ height: 210 * ck, borderRadius: 18 * ck, backgroundColor: game.cardTint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {/* the game's scene drawn in Flow; the little board sits on top */}
          <Image source={game.cardBg} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" contentPosition="bottom" transition={0} />
          {/* the little board, baked to one picture (no views or SVG to build when the page opens) */}
          <Image source={game.cardArt} style={{ width: Math.min(artW, 190 * ck) * 1.3, height: Math.min(artW, 190 * ck) * 1.3 }} contentFit="contain" transition={0} />
        </View>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: side ? 'space-between' : 'center', paddingHorizontal: 4 * ck }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 26 * ck, lineHeight: (lang === 'ar' ? 40 : 32) * ck, color: C.brownDark, includeFontPadding: false }}>{title}</Text>
          {side}
        </View>
      </View>
    </Pressable>
  );
}

/** The game cards of a mode page, laid out by cardGrid (two per row on tablets). */
export function GameGrid({ children }: { children: ReactNode }) {
  const { k, W } = useFrame();
  const { gap } = cardGrid(k, W);
  // under a loading page the cards mount one per frame pair (UnderCover), never all at once
  const items = Children.toArray(children);
  const staged = useContext(UnderCover);
  const [shown, setShown] = useState(staged ? 1 : items.length);
  useEffect(() => {
    if (staged) buildStep(Math.min(shown, items.length), items.length);
    if (shown >= items.length) return;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setShown((x) => x + 1)); });
    return () => cancelAnimationFrame(raf);
  }, [shown, items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return <View style={{ width: W, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap }}>{shown >= items.length ? items : items.slice(0, shown)}</View>;
}
