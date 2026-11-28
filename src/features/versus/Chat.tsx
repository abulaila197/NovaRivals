import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, SlideInLeft, SlideInRight, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { BigButton } from '@/features/game/ui';
import { CHATS, REPLIES, fill, pick, type Line, type ReplyKind } from '@/features/rivals/chats';
import type { Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { artOf } from './art';

/** Speech bubble with a tail toward the speaker. */
export function Bubble({ k, text, name, tail = 'start', maxW }: { k: number; text: string; name?: string; tail?: 'start' | 'end' | 'none'; maxW?: number }) {
  const { heavyFont, bodyFont, lang, isRTL } = useI18n();
  const left = (tail === 'start') !== isRTL;
  return (
    <View style={{ maxWidth: maxW ?? 260 * k }}>
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18 * k, paddingHorizontal: 14 * k, paddingVertical: 9 * k, boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.2)` }}>
        {name ? <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: (lang === 'ar' ? 22 : 18) * k, color: '#C0573F', textAlign: isRTL ? 'right' : 'left' }}>{name}</Text> : null}
        <Text style={{ fontFamily: bodyFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 23) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{text}</Text>
      </View>
      {tail === 'none' ? null : (
        <Svg width={18 * k} height={12 * k} viewBox="0 0 18 12" style={{ position: 'absolute', bottom: -10 * k, [left ? 'left' : 'right']: 20 * k, transform: [{ scaleX: left ? 1 : -1 }] }}>
          <Path d="M0 0 H16 L2 12 Z" fill="#FFFFFF" />
        </Svg>
      )}
    </View>
  );
}

/**
 * 1.5 s cut-in before a special effect (Yazan 2026-11-27): the caster jumps in at the side of the board, outside it,
 * with a taunt. The board is locked meanwhile.
 */
export function CutIn({ k, W, side, fromEnd, line, y }: { k: number; W: number; side: Rival; fromEnd: boolean; line: string; y: number }) {
  const { isRTL, lang } = useI18n();
  const art = artOf(side);
  const h = 160 * k;
  const w = (art.w / art.h) * h;
  const onRight = fromEnd !== isRTL;
  const x = useSharedValue(onRight ? w : -w);
  useEffect(() => {
    play('tap');
    x.value = withSequence(withTiming(0, { duration: 260, easing: Easing.out(Easing.back(1.4)) }), withDelay(1000, withTiming(onRight ? w * 1.2 : -w * 1.2, { duration: 240, easing: Easing.in(Easing.quad) })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 60 }}>
      <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(200)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.28)' }} />
      <Animated.View style={[{ position: 'absolute', top: y, [onRight ? 'right' : 'left']: -10 * k, width: w, height: h }, st]}>
        <Image source={art.src} style={{ width: w, height: h }} contentFit="contain" transition={0} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(180).duration(200)} exiting={FadeOut.duration(150)} style={{ position: 'absolute', top: y - 10 * k, [onRight ? 'right' : 'left']: w * 0.55, maxWidth: W - w * 0.55 - 20 * k }}>
        <Bubble k={k} text={line} name={side.name[lang]} tail={onRight !== isRTL ? 'end' : 'start'} maxW={W * 0.6} />
      </Animated.View>
    </View>
  );
}

/**
 * Opening chat (League / Tournament / match / ambush): the character says one of its 3 openers, the player picks one of
 * 3 replies, and gets that character's own answer. Then the game starts.
 */
export function OpeningChat({ k, W, H, rival, onDone, line: forced }: { k: number; W: number; H: number; rival: Rival; onDone: () => void; line?: Line }) {
  const { t, lang, isRTL } = useI18n();
  const chat = CHATS[rival.char];
  const [hello] = useState<Line>(() => forced ?? pick(chat.hello));
  const [reply, setReply] = useState<ReplyKind | null>(null);
  const art = artOf(rival);
  const h = Math.min(H * 0.32, 250 * k);
  const w = (art.w / art.h) * h;
  const choose = (r: ReplyKind) => { play('tap'); setReply(r); };
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.55)', zIndex: 80 }}>
      <Animated.View entering={(isRTL ? SlideInLeft : SlideInRight).springify().damping(15)} style={{ position: 'absolute', bottom: H * 0.36, [isRTL ? 'left' : 'right']: -w * 0.08, width: w, height: h }}>
        <Image source={art.src} style={{ width: w, height: h }} contentFit="contain" transition={0} />
      </Animated.View>
      <View style={{ position: 'absolute', top: H * 0.12, left: 20 * k, right: 20 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <Animated.View entering={FadeInDown.delay(250)}>
          <Bubble k={k} text={fill(hello, lang, rival)} name={rival.name[lang]} tail="end" maxW={W * 0.72} />
        </Animated.View>
        {reply ? (
          <>
            <Animated.View entering={FadeInDown} style={{ alignSelf: isRTL ? 'flex-start' : 'flex-end', marginTop: 16 * k }}>
              <Bubble k={k} text={REPLIES[reply][lang]} tail="none" maxW={W * 0.6} />
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(350)} style={{ marginTop: 16 * k }}>
              <Bubble k={k} text={fill(chat.reply[reply], lang, rival)} name={rival.name[lang]} tail="end" maxW={W * 0.72} />
            </Animated.View>
          </>
        ) : null}
      </View>
      <View style={{ position: 'absolute', bottom: Math.max(28 * k, H * 0.06), left: 24 * k, right: 24 * k, gap: 10 * k }}>
        {reply ? (
          <Animated.View entering={FadeIn.delay(700)}>
            <BigButton k={k} label={t('go')} onPress={onDone} />
          </Animated.View>
        ) : (
          (['bold', 'humble', 'who'] as ReplyKind[]).map((r, i) => (
            <Animated.View key={r} entering={FadeInDown.delay(450 + i * 90)}>
              <ReplyButton k={k} text={REPLIES[r][lang]} onPress={() => choose(r)} />
            </Animated.View>
          ))
        )}
      </View>
    </Animated.View>
  );
}

function ReplyButton({ k, text, onPress }: { k: number; text: string; onPress: () => void }) {
  const { heavyFont, lang } = useI18n();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={onPress} style={({ pressed }) => ({ height: 48 * k, borderRadius: 16 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: pressed ? `0px ${1 * k}px 0px #D9C3A0` : `0px ${4 * k}px 0px #D9C3A0`, transform: [{ translateY: pressed ? 3 * k : 0 }] })}>
      <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 18 * k, lineHeight: (lang === 'ar' ? 30 : 24) * k, color: C.brownDark }}>{text}</Text>
    </Pressable>
  );
}
