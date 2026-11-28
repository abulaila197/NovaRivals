import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { CHAR_BY_ID } from '@/features/characters/data';
import { NameSheet } from '@/features/characters/NameSheet';
import { usePlayer } from '@/features/characters/store';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { BigButton, RoundButton } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { parseLevel, type Level } from '@/features/moon/levels';
import type { Cell, Mark } from '@/features/moon/logic';
import { PlayArea } from '@/features/moon/PlayArea';
import { FIRST_CHAR, makeRivals, type Rival } from '@/features/rivals/rival';
import { buzz, play } from '@/features/sound';
import { Match } from '@/features/versus/Match';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../../assets/images/backdrop.webp');
const BOARDS: Record<string, string> = require('../../../assets/levels/first.json');

/**
 * How to play, Zoodoku style (Yazan 2026-11-28): a made-for-teaching 5x5 where each rule shows up in order. Each step
 * glows the exact tiles and only takes the right move; anything else gets "Not that one".
 * Board: the pink one-tile colour is at (1,3); after its row, column and corners are X, the yellow colour has one free
 * tile left at (3,2). (Checked with tools/moon-camp/human.py: the rest solves with the simple rules.)
 */
type Step = { text: StringKey; wait: 'tap' | 'place' | 'xs' | 'helper' | 'solved'; place?: Cell; xs?: Cell[]; helper?: HelperId };
const T1: Cell = [1, 3];
const STEPS: Step[] = [
  { text: 'tut1', wait: 'tap' },
  { text: 'tut2', wait: 'place', place: T1 },
  { text: 'tut3', wait: 'xs', xs: [[1, 0], [1, 1], [1, 2], [1, 4]] },
  { text: 'tut4', wait: 'xs', xs: [[0, 3], [2, 3], [3, 3], [4, 3]] },
  { text: 'tut5', wait: 'xs', xs: [[0, 2], [0, 4], [2, 2], [2, 4]] },
  { text: 'tut6', wait: 'place', place: [3, 2] },
  { text: 'tut7', wait: 'helper', helper: 'scan' },
  { text: 'tut8', wait: 'solved' },
];
const FINISH = STEPS.length - 1;

/**
 * First open (Yazan 2026-11-27, point 2): a hands-on 5x5 board that teaches the rules while you play (can be skipped),
 * then the game's first character bursts in on the 2nd board (cannot be skipped), then you get your first character
 * (Bibo) and name it.
 */
export function FirstGameScreen() {
  const [stage, setStage] = useState<'tutorial' | 'ambush' | 'reward'>('tutorial');
  const rival = useMemo<Rival>(() => makeRivals(1, { first: FIRST_CHAR, not: ['bibo'] })[0], []);
  // before the first game the player owns nobody; Bibo plays for them on the ambush board
  const you = useMemo<Rival>(() => ({ char: 'bibo', name: CHAR_BY_ID.bibo.name, skin: 'classic', weapon: 'none' }), []);
  const ambushBoard = useMemo(() => [parseLevel(BOARDS['6'], 1, 4242, 0, ['bibo', FIRST_CHAR])], []);
  if (stage === 'ambush') return <Ambush you={you} rival={rival} levels={ambushBoard} onDone={() => setStage('reward')} />;
  if (stage === 'reward') return <Reward />;
  return <Tutorial onDone={() => setStage('ambush')} />;
}

function Tutorial({ onDone }: { onDone: () => void }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const level: Level = useMemo(() => parseLevel(BOARDS['5'], 1, 777, 0, ['bibo', 'kit', 'bloop', 'pixel', 'nimbus']), []);
  const [step, setStep] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [attempt, setAttempt] = useState(0);
  const [nudge, setNudge] = useState(0);
  const cur = STEPS[Math.min(step, FINISH)];
  const next = () => { play('tap'); setStep((x) => Math.min(x + 1, FINISH)); };
  const blocked = () => { play('wrong'); buzz('light'); setNudge(Date.now()); };
  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(id);
  }, [nudge]);
  // an X step is done when every glowing tile is X
  const onMarks = (m: Mark[][]) => {
    if (cur.wait === 'xs' && cur.xs?.every(([r, c]) => m[r][c] === 1)) setTimeout(next, 250);
  };
  const guide = cur.wait === 'tap' || cur.wait === 'solved' ? null : { xs: cur.xs, place: cur.place, helper: cur.helper };
  const coachTop = topY + 86 * k;
  const areaTop = coachTop + 104 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <GameHeader
        k={k}
        title={t('howToPlay')}
        hearts={hearts}
        onBack={() => router.replace('/')}
        right={
          <RoundButton k={k} label={t('skip')} onPress={onDone}>
            <Text style={{ fontFamily: heavyFont, fontSize: 12 * k, lineHeight: 18 * k, color: C.brownMid }}>{t('skip')}</Text>
          </RoundButton>
        }
      />
      {/* coach card: what to do now */}
      <Animated.View key={step} entering={FadeInDown.springify().damping(14)} style={{ position: 'absolute', top: coachTop, left: 18 * k, right: 18 * k, minHeight: 90 * k, backgroundColor: '#FFFFFF', borderRadius: 18 * k, padding: 12 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.16)` }}>
        <Bulb k={k} />
        <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: nudge ? '#C0573F' : C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(nudge ? 'tutNo' : cur.text)}</Text>
        {cur.wait === 'tap' ? (
          <Pressable accessibilityRole="button" onPress={next} style={{ backgroundColor: '#76B761', borderRadius: 12 * k, paddingHorizontal: 12 * k, paddingVertical: 6 * k }}>
            <Text style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: '#FFFFFF' }}>{t('gotIt')}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
      <PlayArea
        key={attempt}
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={level}
        hearts={hearts}
        setHearts={setHearts}
        locked={cur.wait === 'tap'}
        guide={guide}
        onBlocked={blocked}
        onMarks={onMarks}
        onSolved={() => setTimeout(onDone, 900)}
        onOutOfHearts={() => { setHearts(HEARTS); setAttempt((x) => x + 1); setStep(FINISH); }}
        onAction={(a) => {
          if (cur.wait === 'place' && a.kind === 'place') next();
          else if (cur.wait === 'helper' && a.kind === 'helper') next();
        }}
      />
    </View>
  );
}

function Bulb({ k }: { k: number }) {
  const g = useSharedValue(0);
  useEffect(() => { g.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.4 + g.value * 0.6 }));
  return (
    <View style={{ width: 42 * k, height: 42 * k, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: 42 * k, height: 42 * k, borderRadius: 21 * k, backgroundColor: '#FFE7A8' }, st]} />
      <Svg width={26 * k} height={26 * k} viewBox="0 0 24 24">
        <Path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" fill="#F6C443" stroke={C.brownMid} strokeWidth={1.6} />
        <Path d="M9 20h6M10 22.5h4" stroke={C.brownMid} strokeWidth={1.8} strokeLinecap="round" />
        <Circle cx={10} cy={8} r={1.6} fill="#FFF6D0" />
      </Svg>
    </View>
  );
}

/** Board 2: the rival bursts in (screen shake + slam), then a 1-round match. Cannot be skipped; you always win it. */
function Ambush({ you, rival, levels, onDone }: { you: Rival; rival: Rival; levels: Level[]; onDone: () => void }) {
  const { k, W, H } = useFrame();
  const { t, titleFont, lang } = useI18n();
  const [burst, setBurst] = useState(true);
  const sh = useSharedValue(0);
  useEffect(() => {
    play('wrong');
    buzz('error');
    sh.value = withSequence(...[1, -1, 0.7, -0.7, 0.4, -0.3, 0].map((v) => withTiming(v, { duration: 60 })));
    const id = setTimeout(() => setBurst(false), 1500);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ flex: 1, transform: [{ translateX: sh.value * 14 * k }] }));
  return (
    <Animated.View style={st}>
      <Match you={you} rival={rival} levels={levels} rigged onQuit={() => router.replace('/')} onDone={onDone} />
      {burst ? (
        <Animated.View entering={FadeIn.duration(80)} exiting={FadeOut.duration(250)} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(58,30,16,0.75)', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
          <Animated.Text entering={ZoomIn.springify().damping(6)} style={{ fontFamily: titleFont, fontSize: 46 * k, lineHeight: (lang === 'ar' ? 70 : 56) * k, color: '#FFD23F', textShadowColor: '#C0573F', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0 }}>{t('ambush')}</Animated.Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** Your first character: Bibo jumps in, you name it, and it goes on home (finishFirstGame). */
function Reward() {
  const { k, W, H } = useFrame();
  const { t, titleFont, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const { finishFirstGame, update } = usePlayer();
  const [naming, setNaming] = useState(false);
  const c = CHAR_BY_ID.bibo;
  const h = Math.min(H * 0.45, 380 * k);
  const w = (c.w / c.h) * h;
  const spin = useSharedValue(0);
  useEffect(() => {
    play('box');
    spin.value = withRepeat(withTiming(360, { duration: 12000, easing: Easing.linear }), -1, false);
    const id = setTimeout(() => setNaming(true), 1600);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const raySt = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const done = (name?: string) => {
    finishFirstGame();
    if (name) update('bibo', { name });
    router.replace('/');
  };
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <Animated.View style={[{ position: 'absolute', left: W / 2 - H * 0.4, top: H * 0.42 - H * 0.4, width: H * 0.8, height: H * 0.8 }, raySt]}>
        <Svg width={H * 0.8} height={H * 0.8} viewBox="0 0 100 100">
          {Array.from({ length: 14 }, (_, i) => <Path key={i} d="M50 50 L47 0 L53 0 Z" fill="#FFE7A8" opacity={0.7} transform={`rotate(${i * (360 / 14)} 50 50)`} />)}
        </Svg>
      </Animated.View>
      <Animated.Text entering={FadeInDown.delay(200)} style={{ position: 'absolute', top: Math.max(60 * k, insets.top + 40 * k), left: 0, right: 0, textAlign: 'center', fontFamily: titleFont, fontSize: 32 * k, lineHeight: (lang === 'ar' ? 50 : 40) * k, color: C.brownDark }}>{t('newCharacter')}</Animated.Text>
      <Animated.View entering={ZoomIn.delay(300).springify().damping(9)} style={{ position: 'absolute', left: (W - w) / 2, top: H * 0.42 - h / 2, width: w, height: h }}>
        <Image source={c.full} style={{ width: w, height: h }} contentFit="contain" />
      </Animated.View>
      <Animated.Text entering={FadeIn.delay(700)} style={{ position: 'absolute', top: H * 0.42 + h / 2 + 8 * k, left: 0, right: 0, textAlign: 'center', fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 46 : 38) * k, color: C.brownDark }}>{c.name[lang]}</Animated.Text>
      <View style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: Math.max(28 * k, insets.bottom + 16 * k) }}>
        <BigButton k={k} tone="yellow" label={t('nameTitle')} onPress={() => setNaming(true)} />
      </View>
      <NameSheet k={k} open={naming} initial="" onSave={(n) => { setNaming(false); done(n); }} onClose={() => { setNaming(false); done(); }} />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
