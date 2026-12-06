import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { BigButton, usePrefs } from '@/features/game/ui';
import { fill, pickTalk, type Talk, type TalkReply } from '@/features/rivals/chats';
import type { Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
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
        {name ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: (lang === 'ar' ? 22 : 18) * k, color: '#C0573F', textAlign: isRTL ? 'right' : 'left' }}>{name}</Text> : null}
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

/** Height of a character in a cut-in and in a chat (times its own cast size). Same in every game and mode. */
export const SIDE_ART_H = 150;

/**
 * The one stage every cut-in and chat uses (Yazan 2026-12-06: same size and spot everywhere). The character stands at
 * the side, its top at 46% of the screen (never so low that it meets the reply buttons), and its words sit ABOVE its
 * head, never over it.
 */
function useStage(k: number, side: Rival, fromEnd: boolean) {
  const { isRTL } = useI18n();
  const { W, H } = useFrame();
  const art = artOf(side);
  let h = SIDE_ART_H * k * sizeOf(side);
  let w = (art.w / art.h) * h;
  // a wide picture never takes more than 40% of the width
  if (w > W * 0.4) { h *= (W * 0.4) / w; w = W * 0.4; }
  const top = Math.min(H * 0.46, H - h - 250 * k);
  return { art, w, h, top, W, H, onRight: fromEnd !== isRTL };
}

/** The character on the stage (fades in only once its picture is drawn, so a slow phone never shows an empty cut-in) */
function StageArt({ k, st }: { k: number; st: ReturnType<typeof useStage> }) {
  const o = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  const show = () => { if (o.value === 0) o.value = withTiming(1, { duration: 160 }); };
  // if the picture never reports in, it still shows
  useEffect(() => { const id = setTimeout(show, 500); return () => clearTimeout(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={[{ position: 'absolute', top: st.top, [st.onRight ? 'right' : 'left']: -6 * k, width: st.w, height: st.h }, style]}>
      <Image source={st.art.src} style={{ width: st.w, height: st.h }} contentFit="contain" transition={0} onDisplay={show} onLoad={show} />
    </Animated.View>
  );
}

/**
 * Draws the stage pictures of these sides once, unseen, when a game opens, so a cut-in later shows its character at
 * once (it lasts only 1.5 s).
 */
export function WarmArt({ k, sides }: { k: number; sides: (Rival | null | undefined)[] }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, opacity: 0.01, width: 1, height: 1, overflow: 'hidden' }}>
      {sides.filter((x): x is Rival => !!x).map((sd, i) => <WarmOne key={i} k={k} side={sd} />)}
    </View>
  );
}
function WarmOne({ k, side }: { k: number; side: Rival }) {
  const st = useStage(k, side, true);
  return <Image source={st.art.src} style={{ position: 'absolute', width: st.w, height: st.h }} contentFit="contain" transition={0} />;
}

/** Character chats on? (Settings: Chats) When off, no chat bubbles show and opening chats are skipped. */
export const useChatOn = () => usePrefs().chat;

/** where the words start from the side, so the bubble's tail points down at the character's head */
const inset = (k: number, w: number) => Math.max(12 * k, w * 0.5 - 30 * k);

/**
 * 1.5 s cut-in before a special effect (Yazan 2026-11-27): the caster appears at the side with a taunt above its head.
 * The board is locked meanwhile.
 */
export function CutIn({ k, side, fromEnd, line }: { k: number; W?: number; side: Rival; fromEnd: boolean; line: string; y?: number }) {
  const { isRTL, lang } = useI18n();
  const st = useStage(k, side, fromEnd);
  useEffect(() => { play('tap'); }, []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: st.W, height: st.H, zIndex: 60, overflow: 'hidden' }}>
      <Animated.View entering={appear()} exiting={disappear()} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.28)' }} />
      <Animated.View exiting={disappear()} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        <StageArt k={k} st={st} />
      </Animated.View>
      <Animated.View entering={appear(120)} exiting={disappear()} style={{ position: 'absolute', bottom: st.H - st.top + 14 * k, [st.onRight ? 'right' : 'left']: inset(k, st.w), maxWidth: st.W - inset(k, st.w) - 16 * k }}>
        <Bubble k={k} text={line} name={side.name[lang]} tail={st.onRight !== isRTL ? 'end' : 'start'} maxW={st.W * 0.72} />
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
export function OpeningChat({ k, W, H, rival, onDone, say, force }: { k: number; W: number; H: number; rival: Rival; onDone: () => void; y?: number; say?: string; force?: boolean }) {
  const { t, lang, isRTL } = useI18n();
  const [talk] = useState<Talk>(() => pickTalk(rival.char, lang));
  const [said, setSaid] = useState<Said[]>(() => [{ who: 'them', text: say ?? fill(talk.hello, lang, rival) }]);
  const [reply, setReply] = useState<TalkReply | null>(null);
  const [stage, setStage] = useState<'r1' | 'r2' | 'wait' | 'go'>(say ? 'go' : 'r1');
  const chatOn = useChatOn() || !!force;
  // chats switched off in Settings: go straight on
  useEffect(() => { if (!chatOn) onDone(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useStage(k, rival, true);
  const { w, onRight } = st;
  const add = (you: string, them: string, next: 'r2' | 'go') => {
    play('tap');
    setSaid((x) => [...x, { who: 'you', text: you }]);
    setStage('wait');
    setTimeout(() => { setSaid((x) => [...x, { who: 'them', text: fill(them, lang, rival) }]); setStage(next); }, 550);
  };
  // the words stack above the character's head: the last 2 fit on every screen
  const shown = said.slice(-2);
  const first = said.length - shown.length;
  const options: { label: string; go: () => void }[] =
    stage === 'r1' ? talk.replies.map((r) => ({ label: r.you, go: () => { setReply(r); add(r.you, r.them, 'r2'); } }))
    : stage === 'r2' && reply ? reply.more.map((m) => ({ label: m.you, go: () => add(m.you, m.them, 'go') }))
    : [];
  if (!chatOn) return null;
  return (
    <Animated.View entering={appear()} exiting={disappear()} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.55)', zIndex: 80, overflow: 'hidden' }}>
      <StageArt k={k} st={st} />
      <View style={{ position: 'absolute', bottom: st.H - st.top + 14 * k, left: 16 * k, right: 16 * k, gap: 12 * k }}>
        {shown.map((b, i) => (
          <Animated.View key={first + i} entering={appear(first + i === 0 ? 250 : 0)} style={b.who === 'them' ? { alignSelf: onRight ? 'flex-end' : 'flex-start', [onRight ? 'marginRight' : 'marginLeft']: inset(k, w) - 16 * k } : { alignSelf: onRight ? 'flex-start' : 'flex-end' }}>
            <Bubble force={force} k={k} text={b.text} name={b.who === 'them' ? rival.name[lang] : undefined} tail={b.who === 'them' ? (onRight !== isRTL ? 'end' : 'start') : 'none'} maxW={b.who === 'them' ? Math.min(W * 0.72, W - inset(k, w) - 32 * k) : W * 0.6} />
          </Animated.View>
        ))}
      </View>
      <View style={{ position: 'absolute', bottom: Math.max(28 * k, H * 0.06), left: 24 * k, right: 24 * k, gap: 10 * k }}>
        {stage === 'go' ? (
          <Animated.View entering={appear(400)}>
            <BigButton k={k} label={t('go')} onPress={onDone} />
          </Animated.View>
        ) : (
          options.map((o, i) => (
            <Animated.View key={`${stage}-${i}`} entering={appear(250 + i * 90)}>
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
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 18 * k, lineHeight: (lang === 'ar' ? 30 : 24) * k, color: C.brownDark }}>{text}</Text>
    </Pressable>
  );
}
