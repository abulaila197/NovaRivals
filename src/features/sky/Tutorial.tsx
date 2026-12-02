import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bulb } from '@/features/fuel/Tutorial';
import { GameHeader, useTopY } from '@/features/game/GameHeader';
import { BigButton, RoundButton } from '@/features/game/ui';
import { play } from '@/features/sound';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { Engine, type EngineEvent } from './engine';
import { Field } from './Field';
import { soundOf } from './PlayArea';

const LESSONS: StringKey[] = ['skyTut1', 'skyTut2', 'skyTut3', 'skyTut4'];

/** Sky Tower's How to play: hands-on, on a calm tower. Steer right, steer left, bounce off a wall, then climb to
 * floor 15 with the screen rising (no hearts: a fall just puts you back). */
export function SkyTutorial({ onDone }: { onDone: () => void }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const you = useYou();
  const engine = useMemo(() => { const e = new Engine(7, { kind: 'tutorial' }); e.noRise = true; return e; }, []);
  const [step, setStep] = useState(0);
  const held = useRef(0);
  const stepRef = useRef(0);
  stepRef.current = step;
  const finished = step >= LESSONS.length;
  const next = () => { play('place'); held.current = 0; setStep((x) => { const n = x + 1; if (n === 3) engine.noRise = false; return n; }); };

  const onEvents = (ev: EngineEvent[]) => {
    soundOf(ev);
    const s = stepRef.current;
    if (s === 0 && engine.input > 0) { held.current += 1; if (held.current > 25) next(); }
    else if (s === 1 && engine.input < 0) { held.current += 1; if (held.current > 25) next(); }
    for (const e of ev) {
      if (s === 2 && e.type === 'wall') next();
      if (s === 3 && e.type === 'goal') next();
    }
  };

  const coachTop = topY + 70 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  const text: StringKey = finished ? 'skyTutGo' : LESSONS[step];
  return (
    <View style={s.root}>
      <Field engine={engine} W={W} H={H} oy={coachTop + 100 * k} k={k} char={you.char} running={!finished} canSteer={!finished} onEvents={onEvents}>
        {step < 2 ? <HoldHints k={k} W={W} H={H} side={step === 0 ? 1 : -1} /> : null}
        <Animated.View key={step} entering={FadeInDown.springify().damping(14)} style={{ position: 'absolute', top: coachTop, left: 18 * k, right: 18 * k, minHeight: 84 * k, backgroundColor: '#FFFFFF', borderRadius: 18 * k, padding: 12 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.16)` }}>
          <Bulb k={k} />
          <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(text)}</Text>
          {!finished ? <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 15 * k, color: C.brownSoft }}>{`${step + 1}/${LESSONS.length}`}</Text> : null}
        </Animated.View>
        {finished ? (
          <View style={{ position: 'absolute', left: 30 * k, right: 30 * k, bottom: bottomPad + 20 * k }}>
            <BigButton k={k} label={t('go')} onPress={onDone} />
          </View>
        ) : null}
      </Field>
      <GameHeader
        k={k}
        title={t('howToPlay')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        right={
          <RoundButton k={k} label={t('skip')} onPress={onDone}>
            <Text style={{ fontFamily: heavyFont, fontSize: 12 * k, lineHeight: 18 * k, color: C.brownMid }}>{t('skip')}</Text>
          </RoundButton>
        }
      />
    </View>
  );
}

/** the two halves of the screen, the one to hold lit up with "HOLD" and an arrow */
export function HoldHints({ k, W, H, side }: { k: number; W: number; H: number; side: -1 | 0 | 1 }) {
  const { t, titleFont } = useI18n();
  const half = (s: -1 | 1) => (
    <View pointerEvents="none" style={{ position: 'absolute', top: H * 0.3, height: H * 0.45, width: W / 2 - 10 * k, [s < 0 ? 'left' : 'right']: 4 * k, borderRadius: 22 * k, backgroundColor: side === s || side === 0 ? 'rgba(74,42,24,0.12)' : 'rgba(74,42,24,0.03)', borderWidth: 2 * k, borderColor: side === s || side === 0 ? 'rgba(74,42,24,0.35)' : 'transparent', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: titleFont, fontSize: 28 * k, lineHeight: 40 * k, color: C.brownMid, opacity: side === s || side === 0 ? 1 : 0.3 }}>{s < 0 ? `◀ ${t('skyHold')}` : `${t('skyHold')} ▶`}</Text>
    </View>
  );
  return (
    <>
      {half(-1)}
      {half(1)}
    </>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
