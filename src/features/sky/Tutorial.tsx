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
import { HowToTips } from '@/features/games/NewThing';
import { SKY_REGULAR, SKY_TIPS } from './tips';
import { useFrame } from '@/theme/scale';
import { type EngineEvent } from './engine';
import { SkyHost } from './host';
import { Field } from './Field';
import { soundOf } from './PlayArea';

const LESSONS: StringKey[] = ['skyTut1', 'skyTut2', 'skyTut3', 'skyTut4'];

/** Sky Tower's How to play: hands-on, on a calm tower. Drag right, drag left, swipe into a wall, then climb to
 * 15 more floors with the screen rising (no hearts: a fall just puts you back). */
export function SkyTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const you = useYou();
  const engine = useMemo(() => new SkyHost({ seed: 7, opts: { kind: 'tutorial' }, noRise: true }), []);
  const [step, setStep] = useState(0);
  const held = useRef(0);
  const stepRef = useRef(0);
  stepRef.current = step;
  const finished = step >= LESSONS.length;
  // screenshot builds only: jump to the end of the lessons
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __tut?: unknown }).__tut = { finish: () => setStep(LESSONS.length) };
  // lesson 4 counts 15 floors from where it starts (Yazan 2026-12-06: climbing past 15 during lessons 1-3 left it stuck)
  const climbFrom = useRef(0);
  const next = () => { play('place'); held.current = 0; setStep((x) => { const n = x + 1; if (n === 3) { engine.set({ noRise: false }); climbFrom.current = engine.best; } return n; }); };

  // lessons 1 and 2 pass after about half a second of dragging the right way (checked on a timer, not on game events)
  useEffect(() => {
    const id = setInterval(() => {
      const s0 = stepRef.current;
      const want = s0 === 0 ? 1 : s0 === 1 ? -1 : 0;
      if (want && engine.dragging && engine.vx * want > 120) { held.current += 1; if (held.current >= 8) next(); }
      if (s0 === 3 && engine.best >= climbFrom.current + 15) next();
    }, 60);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onEvents = (ev: EngineEvent[]) => {
    soundOf(ev);
    const s = stepRef.current;
    for (const e of ev) {
      if (s === 2 && e.type === 'wall') next();
    }
  };

  const coachTop = topY + 70 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  const text: StringKey = finished ? 'skyTutGo' : LESSONS[step];
  return (
    <View style={s.root}>
      <Field host={engine} W={W} H={H} oy={coachTop + 100 * k} k={k} char={you.char} running={!finished} canSteer={!finished} onEvents={onEvents}>
        {step < 3 ? <DragHint k={k} W={W} H={H} dir={step === 0 ? 1 : step === 1 ? -1 : 0} fast={step === 2} /> : null}
        <Animated.View key={step} entering={appear()} style={{ position: 'absolute', top: coachTop, left: 18 * k, right: 18 * k, minHeight: 84 * k, backgroundColor: '#FFFFFF', borderRadius: 18 * k, padding: 12 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.16)` }}>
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
        onBack={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        right={
          <RoundButton k={k} label={t('skip')} onPress={onDone}>
            <Text style={{ fontFamily: heavyFont, fontSize: 12 * k, lineHeight: 18 * k, color: C.brownMid }}>{t('skip')}</Text>
          </RoundButton>
        }
      />
      {/* the regular things this game has from the start, as pop-ups once the lessons are done (Yazan 2026-12-14) */}
      <HowToTips k={k} run={finished} ids={SKY_REGULAR} things={SKY_TIPS} />
    </View>
  );
}

/** a finger that slides along a track: "drag this way" (dir 0 = both ways, fast = a quick swipe into the wall) */
export function DragHint({ k, W, H, dir, fast }: { k: number; W: number; H: number; dir: -1 | 0 | 1; fast?: boolean }) {
  const { t, titleFont, isRTL } = useI18n();
  const span = W * 0.32;
  const ph = useSharedValue(0);
  useEffect(() => {
    ph.value = 0;
    ph.value = withRepeat(withTiming(1, { duration: fast ? 900 : 1600, easing: Easing.inOut(Easing.quad) }), -1, dir === 0);
  }, [dir, fast]); // eslint-disable-line react-hooks/exhaustive-deps
  const finger = useAnimatedStyle(() => {
    const p = ph.value;
    // one way: slide, then lift and come back; both ways: back and forth
    const from = dir === 0 ? -span : -span * dir;
    const x = dir === 0 ? from + 2 * span * p : from + 2 * span * dir * Math.min(1, p / (fast ? 0.45 : 0.75));
    const lift = dir !== 0 && p > (fast ? 0.45 : 0.75) ? 1 : 0;
    return { opacity: lift ? 0 : 1, transform: [{ translateX: x }, { scale: lift ? 0.9 : 1 }] };
  });
  const trail = useAnimatedStyle(() => ({ opacity: 0.25 + 0.5 * Math.sin(ph.value * Math.PI) }));
  const arrow = (d: -1 | 1) => (
    <Svg width={30 * k} height={30 * k} viewBox="0 0 30 30" style={{ transform: [{ scaleX: d }] }}>
      <Path d="M8 5 L22 15 L8 25" stroke={C.brownMid} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: H * 0.62, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
        {dir <= 0 ? arrow(-1) : null}
        <Text style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: 42 * k, color: C.brownMid }}>{t(fast ? 'skySwipe' : 'skyDrag')}</Text>
        {dir >= 0 ? arrow(1) : null}
      </View>
      <Animated.View style={[{ marginTop: 18 * k, width: span * 2 + 40 * k, height: 10 * k, borderRadius: 5 * k, backgroundColor: 'rgba(74,42,24,0.22)' }, trail]} />
      <Animated.View style={[{ position: 'absolute', top: 48 * k, alignItems: 'center' }, finger]}>
        <View style={{ width: 34 * k, height: 34 * k, borderRadius: 17 * k, backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 2 * k, borderColor: 'rgba(74,42,24,0.35)' }} />
        <Svg width={46 * k} height={58 * k} viewBox="0 0 46 58" style={{ marginTop: -22 * k, marginLeft: 14 * k, transform: [{ scaleX: isRTL ? -1 : 1 }] }}>
          <Path d="M14 6 a5 5 0 0 1 10 0 V26 a5 5 0 0 1 9 -1 a5 5 0 0 1 8 2 V44 c0 8 -6 13 -14 13 h-6 c-7 0 -11 -4 -14 -10 L1 36 a5 5 0 0 1 8 -5 L14 37 Z" fill="#FFFFFF" stroke={C.brownDark} strokeWidth={2.6} strokeLinejoin="round" />
          <Path d="M24 24 V34 M33 26 V35" stroke={C.brownDark} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
