import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { RoundButton } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { parseLevel, type Level } from './levels';
import type { Cell, Mark } from './logic';
import { PlayArea } from './PlayArea';
import { useTimers } from '@/features/game/timers';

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

/** Moon Camp's How to play (Yazan 2026-11-28): shown the first time the game is opened from Free play, before level 1. */
export function MoonTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const timers = useTimers([]);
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
    if (cur.wait === 'xs' && cur.xs?.every(([r, c]) => m[r][c] === 1)) timers.after(next, 250);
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
        onBack={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        right={
          <RoundButton k={k} label={t('skip')} onPress={onDone}>
            <Text style={{ fontFamily: heavyFont, fontSize: 12 * k, lineHeight: 18 * k, color: C.brownMid }}>{t('skip')}</Text>
          </RoundButton>
        }
      />
      {/* coach card: what to do now */}
      <Animated.View key={step} entering={appear()} style={{ position: 'absolute', top: coachTop, left: 18 * k, right: 18 * k, minHeight: 90 * k, backgroundColor: '#FFFFFF', borderRadius: 18 * k, padding: 12 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.16)` }}>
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
        onSolved={() => timers.after(onDone, 900)}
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

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
