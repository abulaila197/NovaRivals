import { Image } from 'expo-image';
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
import { useYou } from '@/features/versus/you';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { bladeOf } from './blades';
import { type EngineEvent } from './engine';
import { SlashHost } from './host';
import { Field } from './Field';
import { soundOf } from './PlayArea';
import { type Kind, type Throw } from './script';
import { HowToTips } from '@/features/games/NewThing';
import { SLASH_HOWTO, SLASH_TIPS } from './tips';
import { useTimers } from '@/features/game/timers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/** one meteor for a lesson: where it rises from (share of the width), how high it peaks, a little later or not */
type Toss = { kind: Kind; x: number; peak: number; dt?: number };
type Lesson = { text: StringKey; toss: Toss[]; done: (s: { cuts: Partial<Record<Kind, number>>; combo: boolean; core: boolean }) => boolean };
const ROCK = (x: number, peak = 0.34, dt = 0): Toss => ({ kind: 'rock', x, peak, dt });
const LESSONS: Lesson[] = [
  { text: 'msTut1', toss: [ROCK(0.3), ROCK(0.7, 0.36, 0.5)], done: (s) => (s.cuts.rock ?? 0) >= 2 },
  // three at the same height at the same time: one swipe
  { text: 'msTut2', toss: [ROCK(0.25, 0.36), ROCK(0.5, 0.36, 0.02), ROCK(0.75, 0.36, 0.04)], done: (s) => s.combo },
  { text: 'msTut3', toss: [{ kind: 'mine', x: 0.5, peak: 0.32 }, ROCK(0.25, 0.4, 0.3), ROCK(0.75, 0.4, 0.3)], done: (s) => (s.cuts.rock ?? 0) >= 2 },
  { text: 'msTut4', toss: [{ kind: 'gold', x: 0.32, peak: 0.34 }, { kind: 'iron', x: 0.68, peak: 0.3, dt: 0.4 }], done: (s) => !!s.cuts.gold && (s.cuts.iron ?? 0) >= 3 },
  { text: 'msTut5', toss: [{ kind: 'ice', x: 0.35, peak: 0.34 }, { kind: 'fire', x: 0.65, peak: 0.34, dt: 0.6 }], done: (s) => !!s.cuts.ice && !!s.cuts.fire },
  { text: 'msTut6', toss: [{ kind: 'core', x: 0.5, peak: 0.38 }], done: (s) => s.core },
];

/** Meteor Slash's How to play: hands-on, one lesson at a time, slow meteors, no hearts. A lesson whose meteors all
 * fall away comes again. */
export function SlashTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const timers = useTimers([]);
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const you = useYou();
  const blade = useMemo(() => bladeOf(you.char), [you.char]);
  const engine = useMemo(() => new SlashHost({ seed: 1, mode: { kind: 'tutorial' }, hold: true, hearts: Infinity }), []);
  const [step, setStep] = useState(0);
  const st = useRef({ cuts: {} as Partial<Record<Kind, number>>, combo: false, core: false, live: 0, at: 0, id: 1000 });
  const snd = useRef({ cut: 0 });
  const finished = step >= LESSONS.length;
  // screenshot builds only: jump to the end of the lessons
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __tut?: unknown }).__tut = { finish: () => setStep(LESSONS.length) };

  // throw the lesson's meteors (slow: gravity well below a match's), again when they all fall away
  const toss = (i: number) => {
    const L = LESSONS[i];
    if (!L) return;
    const g = 0.62;
    st.current.live = L.toss.length;
    L.toss.forEach((m) => {
      timers.after(() => {
        const y = 1.08;
        const vy = -Math.sqrt(2 * g * (y - m.peak));
        const th: Throw = { id: st.current.id++, t: engine.rt, kind: m.kind, col: Math.floor(Math.random() * 6), x: m.x, y, vx: (0.5 - m.x) * 0.04, vy, g, spin: 1.2, wave: 0, waveKind: m.kind === 'core' ? 'core' : 'single' };
        engine.launch(th);
      }, 500 + (m.dt ?? 0) * 1000);
    });
  };
  useEffect(() => {
    st.current.cuts = {};
    st.current.combo = false;
    st.current.core = false;
    if (!finished) toss(step);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const onEvents = (ev: EngineEvent[]) => {
    soundOf(ev, snd.current);
    const s = st.current;
    for (const e of ev) {
      if (e.type === 'cut' && e.by === 'you') s.cuts[e.kind] = (s.cuts[e.kind] ?? 0) + 1;
      if (e.type === 'combo') s.combo = true;
      if (e.type === 'pop' && e.key === 'msCore') s.core = true;
    }
    const L = LESSONS[step];
    if (!L) return;
    if (L.done(s)) { s.cuts = {}; play('place'); timers.after(() => setStep((x) => x + 1), 700); s.combo = false; s.core = false; s.live = -1; return; }
    // everything of this lesson is gone and it is not done yet: again
    if (s.live >= 0 && engine.m.bodies === 0 && ev.some((e) => e.type === 'missed' || e.type === 'mine' || e.type === 'cut')) {
      s.live = -1;
      timers.after(() => { if (LESSONS[step] && !LESSONS[step].done(st.current)) { st.current.cuts = {}; st.current.combo = false; toss(step); } }, 600);
    }
  };

  const coachTop = topY + 70 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  const text: StringKey = finished ? 'msTutGo' : LESSONS[step].text;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <Field host={engine} W={W} H={H} oy={coachTop + 100 * k} k={k} blade={blade} running canCut={!finished} onEvents={onEvents}>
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
      <HowToTips k={k} run={finished} ids={SLASH_HOWTO} things={SLASH_TIPS} />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
