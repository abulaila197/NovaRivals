import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, SlideInLeft, SlideInRight, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { BigButton, usePrefs } from '@/features/game/ui';
import { fill, pickTalk, type Talk, type TalkReply } from '@/features/rivals/chats';
import type { Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { artOf, sizeOf } from './art';

/** Speech bubble with a tail toward the speaker. */
/** force: a line the player must see (it tells them what to do), shown even with Chats off. */
export function Bubble({ k, text, name, tail = 'start', maxW, force }: { k: number; text: string; name?: string; tail?: 'start' | 'end' | 'none'; maxW?: number; force?: boolean }) {
  const { heavyFont, bodyFont, lang, isRTL } = useI18n();
  if (!useChatOn() && !force) return null;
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

/** Height of a character beside the board, in a cut-in and in a chat (Yazan 2026-11-28: same size, same spot). */
export const SIDE_ART_H = 160;

/** Where a character stands beside the board: same size and spot for cut-ins and chats. */
function useSideArt(k: number, side: Rival, fromEnd: boolean) {
  const { isRTL } = useI18n();
  const art = artOf(side);
  const h = SIDE_ART_H * k * sizeOf(side);
  const w = (art.w / art.h) * h;
  return { art, w, h, onRight: fromEnd !== isRTL };
}

/** Character chats on? (Settings: Chats) When off, no chat bubbles show and opening chats are skipped. */
export const useChatOn = () => usePrefs().chat;

/**
 * 1.5 s cut-in before a special effect (Yazan 2026-11-27): the caster jumps in at the side of the board, outside it,
 * with a taunt. The board is locked meanwhile.
 */
export function CutIn({ k, W, side, fromEnd, line, y }: { k: number; W: number; side: Rival; fromEnd: boolean; line: string; y: number }) {
  const { isRTL, lang } = useI18n();
  const { art, w, h, onRight } = useSideArt(k, side, fromEnd);
  const x = useSharedValue(onRight ? w : -w);
  useEffect(() => {
    play('tap');
    x.value = withSequence(withTiming(0, { duration: 260, easing: Easing.out(Easing.back(1.4)) }), withDelay(1000, withTiming(onRight ? w * 1.2 : -w * 1.2, { duration: 240, easing: Easing.in(Easing.quad) })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, overflow: 'hidden' }}>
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

type Said = { who: 'them' | 'you'; text: string };

/**
 * Chat before a game (Yazan 2026-11-28): the character stands beside the board at the cut-in's size and spot.
 * talk: it opens with one of its openers, you pick one of 3 replies made for that opener, it answers that reply, you
 * pick one of 2 follow-ups, it closes, then "Let's go!". say: a single line (Co-op teammate), then "Let's go!".
 * Only the last 3 bubbles stay on screen.
 */
export function OpeningChat({ k, W, H, rival, onDone, y, say, force }: { k: number; W: number; H: number; rival: Rival; onDone: () => void; y?: number; say?: string; force?: boolean }) {
  const { t, lang, isRTL } = useI18n();
  const [talk] = useState<Talk>(() => pickTalk(rival.char, lang));
  const [said, setSaid] = useState<Said[]>(() => [{ who: 'them', text: say ?? fill(talk.hello, lang, rival) }]);
  const [reply, setReply] = useState<TalkReply | null>(null);
  const [stage, setStage] = useState<'r1' | 'r2' | 'wait' | 'go'>(say ? 'go' : 'r1');
  const chatOn = useChatOn() || !!force;
  // chats switched off in Settings: go straight on
  useEffect(() => { if (!chatOn) onDone(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const top = y ?? H * 0.3;
  const { art, w, h, onRight } = useSideArt(k, rival, true);
  const add = (you: string, them: string, next: 'r2' | 'go') => {
    play('tap');
    setSaid((x) => [...x, { who: 'you', text: you }]);
    setStage('wait');
    setTimeout(() => { setSaid((x) => [...x, { who: 'them', text: fill(them, lang, rival) }]); setStage(next); }, 550);
  };
  const shown = said.slice(-3);
  const first = said.length - shown.length;
  const options: { label: string; go: () => void }[] =
    stage === 'r1' ? talk.replies.map((r) => ({ label: r.you, go: () => { setReply(r); add(r.you, r.them, 'r2'); } }))
    : stage === 'r2' && reply ? reply.more.map((m) => ({ label: m.you, go: () => add(m.you, m.them, 'go') }))
    : [];
  if (!chatOn) return null;
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.55)', zIndex: 80, overflow: 'hidden' }}>
      <Animated.View entering={(onRight ? SlideInRight : SlideInLeft).springify().damping(15)} style={{ position: 'absolute', top, [onRight ? 'right' : 'left']: -10 * k, width: w, height: h }}>
        <Image source={art.src} style={{ width: w, height: h }} contentFit="contain" transition={0} />
      </Animated.View>
      <View style={{ position: 'absolute', top: top - 10 * k, left: 16 * k, right: 16 * k, gap: 12 * k }}>
        {shown.map((b, i) => (
          <Animated.View key={first + i} entering={FadeInDown.delay(first + i === 0 ? 250 : 0)} layout={LinearTransition.duration(220)} style={b.who === 'them' ? { alignSelf: onRight ? 'flex-end' : 'flex-start', [onRight ? 'marginRight' : 'marginLeft']: w * 0.55 - 16 * k } : { alignSelf: onRight ? 'flex-start' : 'flex-end' }}>
            <Bubble force={force} k={k} text={b.text} name={b.who === 'them' ? rival.name[lang] : undefined} tail={b.who === 'them' ? (onRight !== isRTL ? 'end' : 'start') : 'none'} maxW={b.who === 'them' ? Math.min(W * 0.62, W - w * 0.55 - 20 * k) : W * 0.6} />
          </Animated.View>
        ))}
      </View>
      <View style={{ position: 'absolute', bottom: Math.max(28 * k, H * 0.06), left: 24 * k, right: 24 * k, gap: 10 * k }}>
        {stage === 'go' ? (
          <Animated.View entering={FadeIn.delay(400)}>
            <BigButton k={k} label={t('go')} onPress={onDone} />
          </Animated.View>
        ) : (
          options.map((o, i) => (
            <Animated.View key={`${stage}-${i}`} entering={FadeInDown.delay(250 + i * 90)}>
              <ReplyButton k={k} text={o.label} onPress={o.go} />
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
