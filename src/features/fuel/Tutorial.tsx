import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { parseLevel, type FuelLevel, type Pour } from './levels';
import { FuelPlayArea } from './PlayArea';
import { useTimers } from '@/features/game/timers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Made for teaching (tools/fuel-up: solved in 10 pours, not one of the 500 levels). Capsules bottom to top:
 *   bcac  bbac  baca  (empty)  (empty)      a = Bloop, b = Bibo, c = Linky
 * Pour 1 goes into an empty capsule, pour 2 onto the same colour.
 */
const BOARD = 'bcac.bbac.baca.. 10 23020320230402141312';
type Step = { text: StringKey; wait: 'pour' | 'helper' | 'solved'; pour?: Pour; helper?: HelperId };
const STEPS: Step[] = [
  { text: 'fuTut1', wait: 'pour', pour: [2, 3] },
  { text: 'fuTut2', wait: 'pour', pour: [0, 2] },
  { text: 'fuTut3', wait: 'helper', helper: 'reveal' },
  { text: 'fuTut4', wait: 'solved' },
];
const FINISH = STEPS.length - 1;

/** Fuel Up's How to play: pick and pour, same colour or empty only, a helper, then finish the board. */
export function FuelTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const timers = useTimers([]);
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const level: FuelLevel = useMemo(() => parseLevel(BOARD, 1, 777, 0, ['bloop', 'bibo', 'linky']), []);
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
  // a guided pour is done when it lands
  const onTubes = () => {
    if (cur.wait === 'pour') timers.after(next, 250);
  };
  const guide = cur.wait === 'solved' ? null : { pour: cur.pour, helper: cur.helper };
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
        <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: nudge ? '#C0573F' : C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(nudge ? 'fuTutNo' : cur.text)}</Text>
      </Animated.View>
      <FuelPlayArea
        key="tut"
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
        onTubes={onTubes}
        onSolved={() => timers.after(onDone, 900)}
        onAction={(a) => { if (cur.wait === 'helper' && a.kind === 'helper') next(); }}
      />
    </View>
  );
}

export function Bulb({ k }: { k: number }) {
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
