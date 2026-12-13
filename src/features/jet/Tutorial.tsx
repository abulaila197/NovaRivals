import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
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
import type { JetEvent } from './engine';
import { JetHost } from './host';
import { JetField } from './Field';
import { soundOf } from './PlayArea';
import { TapHint } from './TapHint';

const LESSONS: StringKey[] = ['jhTut1', 'jhTut2', 'jhTut3', 'jhTut4'];

/** Jet Hop's How to play: hands-on, on an easy course that waits for your first tap. Tap to fly up (3 taps), fly
 * through 3 gates, take a speed ring, then fly 6 more gates (a crash here just puts you back a gate). */
export function JetTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const you = useYou();
  const engine = useMemo(() => new JetHost({ seed: 11, opts: { kind: 'tutorial' }, waiting: true }), []);
  const [step, setStep] = useState(0);
  const stepRef = useRef(0);
  stepRef.current = step;
  const taps = useRef(0);
  const from = useRef(0);
  const finished = step >= LESSONS.length;
  const next = () => { play('place'); setStep((x) => x + 1); };

  const onEvents = (ev: JetEvent[]) => {
    soundOf(ev);
    for (const e of ev) {
      const s = stepRef.current;
      if (s === 0 && e.type === 'tap') { taps.current += 1; if (taps.current >= 3) { from.current = engine.best; next(); } }
      else if (s === 1 && e.type === 'gate' && e.best >= from.current + 3) next();
      else if (s === 2 && e.type === 'ring') { from.current = engine.best; next(); }
      else if (s === 3 && e.type === 'gate' && e.best >= from.current + 6) next();
    }
  };
  // the course waits until the first tap, so lesson 1 is calm
  useEffect(() => { if (finished) engine.set({ waiting: false }); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const coachTop = topY + 70 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  const text: StringKey = finished ? 'jhTutGo' : LESSONS[step];
  return (
    <View style={s.root}>
      <JetField host={engine} W={W} H={H} top={topY + 66 * k} ground={H - bottomPad - 40 * k} k={k} char={you.char} running={!finished} canTap={!finished} onEvents={onEvents}>
        {step === 0 ? <TapHint k={k} W={W} H={H} /> : null}
        <Animated.View key={step} entering={appear()} pointerEvents="none" style={{ position: 'absolute', top: coachTop, left: 18 * k, right: 18 * k, minHeight: 84 * k, backgroundColor: '#FFFFFF', borderRadius: 18 * k, padding: 12 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.16)` }}>
          <Bulb k={k} />
          <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(text)}</Text>
          {!finished ? <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 15 * k, color: C.brownSoft }}>{`${step + 1}/${LESSONS.length}`}</Text> : null}
        </Animated.View>
        {finished ? (
          <View style={{ position: 'absolute', left: 30 * k, right: 30 * k, bottom: bottomPad + 20 * k }}>
            <BigButton k={k} label={t('go')} onPress={onDone} />
          </View>
        ) : null}
      </JetField>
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
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
