import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { GameHeader, useTopY } from '@/features/game/GameHeader';
import { RoundButton } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { parseLevel, type StarLevel } from './levels';
import { isLinked, type Paths } from './model';
import { StarPlayArea } from './PlayArea';
import { useTimers } from '@/features/game/timers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Made for teaching (checked with tools/star-links: rule-solvable, one answer, not one of the 500 levels):
 *   a a a a b      a = Bibo (straight)        d = Kit (an L)
 *   e e e b b      b = Bloop (winds)          e = Linky (the short one, first)
 *   b b b b c      c = Pixel
 *   d d d d c
 *   d c c c c
 */
const BOARD = 'aaaabeeebbbbbbcddddcdcccc';
type Step = { text: StringKey; wait: 'tap' | 'link' | 'helper' | 'solved'; k?: number; helper?: HelperId };
const STEPS: Step[] = [
  { text: 'slTut1', wait: 'link', k: 4 },
  { text: 'slTut2', wait: 'link', k: 0 },
  { text: 'slTut3', wait: 'link', k: 3 },
  { text: 'slTut4', wait: 'helper', helper: 'scan' },
  { text: 'slTut5', wait: 'solved' },
];
const FINISH = STEPS.length - 1;

/** Star Links' How to play (Yazan 2026-11-28 plan point 8): link a pair, trails can't cross, a helper, fill every tile. */
export function StarTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const timers = useTimers([]);
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const level: StarLevel = useMemo(() => parseLevel(BOARD, 1, 777, 0, ['bibo', 'bloop', 'pixel', 'kit', 'linky']), []);
  const [step, setStep] = useState(0);
  const [nudge, setNudge] = useState(0);
  const cur = STEPS[Math.min(step, FINISH)];
  const next = () => { play('tap'); setStep((x) => Math.min(x + 1, FINISH)); };
  const blocked = () => { play('wrong'); buzz('light'); setNudge(Date.now()); };
  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(id);
  }, [nudge]);
  const onPaths = (p: Paths) => {
    if (cur.wait === 'link' && cur.k !== undefined && isLinked(level, p[cur.k], cur.k)) timers.after(next, 300);
  };
  const guide = cur.wait === 'solved' ? null : { k: cur.k, helper: cur.helper };
  const coachTop = topY + 86 * k;
  const areaTop = coachTop + 104 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <GameHeader
        k={k}
        title={t('howToPlay')}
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
        <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: nudge ? '#C0573F' : C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(nudge ? 'slTutNo' : cur.text)}</Text>
        {cur.wait === 'tap' ? (
          <Pressable accessibilityRole="button" onPress={next} style={{ backgroundColor: '#76B761', borderRadius: 12 * k, paddingHorizontal: 12 * k, paddingVertical: 6 * k }}>
            <Text style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: '#FFFFFF' }}>{t('gotIt')}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
      <StarPlayArea
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={level}
        hearts={0}
        setHearts={() => {}}
        onOutOfHearts={() => {}}
        freeMoves
        guide={guide}
        onBlocked={blocked}
        onPaths={onPaths}
        onSolved={() => timers.after(onDone, 900)}
        onAction={(a) => { if (cur.wait === 'helper' && a.kind === 'helper') next(); }}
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
