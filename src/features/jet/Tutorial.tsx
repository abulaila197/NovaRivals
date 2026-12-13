import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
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
      <JetField host={engine} W={W} H={H} top={coachTop + 96 * k} ground={H - bottomPad - 40 * k} k={k} char={you.char} running={!finished} canTap={!finished} onEvents={onEvents}>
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

/** a finger that taps: "TAP" */
function TapHint({ k, W, H }: { k: number; W: number; H: number }) {
  const { t, titleFont } = useI18n();
  const ph = useSharedValue(0);
  useEffect(() => { ph.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finger = useAnimatedStyle(() => ({ transform: [{ translateY: -10 * k * ph.value }, { scale: 1 - 0.08 * ph.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: 1 - ph.value, transform: [{ scale: 0.6 + ph.value * 0.8 }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: W * 0.5 - 60 * k, top: H * 0.6, width: 120 * k, alignItems: 'center' }}>
      <Text style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: 42 * k, color: '#FFFFFF', textShadowColor: 'rgba(58,30,16,0.85)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 4 * k }}>{t('jhTap')}</Text>
      <Animated.View style={[{ marginTop: 10 * k, width: 40 * k, height: 40 * k, borderRadius: 20 * k, borderWidth: 3 * k, borderColor: '#FFFFFF' }, ring]} />
      <Animated.View style={[{ marginTop: -30 * k, marginLeft: 18 * k }, finger]}>
        <Svg width={46 * k} height={58 * k} viewBox="0 0 46 58">
          <Path d="M14 6 a5 5 0 0 1 10 0 V26 a5 5 0 0 1 9 -1 a5 5 0 0 1 8 2 V44 c0 8 -6 13 -14 13 h-6 c-7 0 -11 -4 -14 -10 L1 36 a5 5 0 0 1 8 -5 L14 37 Z" fill="#FFFFFF" stroke={C.brownDark} strokeWidth={2.6} strokeLinejoin="round" />
          <Path d="M24 24 V34 M33 26 V35" stroke={C.brownDark} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
