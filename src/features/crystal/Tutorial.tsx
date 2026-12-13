import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bulb } from '@/features/fuel/Tutorial';
import { GameHeader, useTopY } from '@/features/game/GameHeader';
import { RoundButton } from '@/features/game/ui';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import type { CrystalLevel } from './levels';
import { CrystalPlayArea } from './PlayArea';
import type { Board } from './rules';
import { useTimers } from '@/features/game/timers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Made for teaching (tools/crystal-rush: checked so the planned swaps do what the steps say; not one of the 500
 * levels). Step 1 swaps the two bottom-right crystals (3 reds in the right column), step 2 pulls the orange down into
 * the bottom row (4 in a row = a Rocket), step 3 taps that Rocket, step 4 fires your power, then you finish the goal.
 */
const GRID = ['30244133', '24220210', '20131002', '31132303', '23413012', '10320100', '34114320', '11213402'];
const LEVEL: CrystalLevel = { number: 0, n: 1, faces: [], moves: 99, spec: { cols: 8, rows: 8, colors: 5, goals: [{ kind: 'color', c: 0, n: 14 }], seed: 4242, grid: GRID } };
type Step = { text: StringKey; swap?: [number, number]; tap?: 'rocket'; power?: boolean };
const STEPS: Step[] = [
  { text: 'crTut1', swap: [62, 63] },
  { text: 'crTut2', swap: [50, 58] },
  { text: 'crTut3', tap: 'rocket' },
  { text: 'crTut4', power: true },
  { text: 'crTut5' },
];
const FINISH = STEPS.length - 1;

/** Crystal Rush's How to play: a match, a Rocket made and fired, your power, then the goal. */
export function CrystalTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const timers = useTimers([]);
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const [step, setStep] = useState(0);
  const [nudge, setNudge] = useState(0);
  const [rocket, setRocket] = useState(-1);
  const cur = STEPS[Math.min(step, FINISH)];
  const next = () => { play('tap'); setStep((x) => Math.min(x + 1, FINISH)); };
  const blocked = () => { play('wrong'); buzz('light'); setNudge(Date.now()); };
  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(id);
  }, [nudge]);
  const onResult = (_: unknown, b: Board) => {
    if (step === 1) setRocket(b.cells.findIndex((c) => c.p?.sp === 'rh' || c.p?.sp === 'rv'));
    if (step < FINISH) timers.after(next, 200);
  };
  const guide = useMemo(() => {
    if (step >= FINISH) return null;
    if (cur.swap) return { swap: cur.swap };
    if (cur.tap) return rocket >= 0 ? { tap: rocket } : null;
    if (cur.power) return { power: true };
    return null;
  }, [step, rocket]); // eslint-disable-line react-hooks/exhaustive-deps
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
      <Animated.View key={step} entering={appear()} style={{ position: 'absolute', top: coachTop, left: 18 * k, right: 18 * k, minHeight: 90 * k, backgroundColor: '#FFFFFF', borderRadius: 18 * k, padding: 12 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.16)` }}>
        <Bulb k={k} />
        <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: nudge ? '#C0573F' : C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(nudge ? 'crTutNo' : cur.text)}</Text>
      </Animated.View>
      <CrystalPlayArea
        key="tut"
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={LEVEL}
        hearts={0}
        setHearts={() => {}}
        onOutOfHearts={() => {}}
        freeMoves
        meterFull
        guide={guide}
        onBlocked={blocked}
        onResult={onResult}
        onSolved={() => timers.after(onDone, 900)}
      />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
