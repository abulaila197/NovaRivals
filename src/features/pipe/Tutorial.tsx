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
import { RoundButton } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { freeTaps, type PipeLevel } from './levels';
import { makeGrid, podsOf, scramble, tapsToSolve, type Grid } from './model';
import { PipePlayArea } from './PlayArea';
import { frontier } from './powers';
import { useTimers } from '@/features/game/timers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Made for teaching: a small 4x4 board (made here from a fixed seed, not one of the 500). The first tile next to the
 * core needs one tap, the second leads on toward a pod.
 */
function teachBoard(): { level: PipeLevel; first: number; second: number } {
  for (let s = 1; s < 4000; s++) {
    const g = makeGrid(9000 + s, { n: 4, wrap: false, rocks: 0, bridges: 0, minPods: 3, maxPods: 3, straight: 0.4 });
    if (!g) continue;
    const o = scramble(g, s, 0.25);
    if (tapsToSolve(g, o[g.src], g.src) !== 0) continue;
    const fr = frontier({ g, o, locked: new Set(), rand: () => 0.5 });
    if (fr.length < 5) continue;
    const [a, b] = fr;
    if (tapsToSolve(g, o[a], a) !== 1 || tapsToSolve(g, o[b], b) < 1) continue;
    let best = 0;
    o.forEach((x, i) => (best += tapsToSolve(g, x, i)));
    const pods = podsOf(g);
    const level: PipeLevel = { number: 1, n: 4, grid: g as Grid, start: o, pods, faces: ['cortex', 'bibo', 'linky'].slice(0, pods.length) as PipeLevel['faces'], best, free: freeTaps(best) };
    return { level, first: a, second: b };
  }
  throw new Error('no teach board');
}

type Step = { text: StringKey; wait: 'tap' | 'lock' | 'helper' | 'solved'; tile?: 'first' | 'second'; helper?: HelperId };
const STEPS: Step[] = [
  { text: 'pgTut1', wait: 'tap', tile: 'first' },
  { text: 'pgTut2', wait: 'tap', tile: 'second' },
  { text: 'pgTut3', wait: 'lock', tile: 'first' },
  { text: 'pgTut4', wait: 'helper', helper: 'reveal' },
  { text: 'pgTut5', wait: 'solved' },
];
const FINISH = STEPS.length - 1;

/** Power Grid's How to play: turn a tile, light a pod, lock a tile, a helper, then finish the board. */
export function PipeTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const timers = useTimers([]);
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const teach = useMemo(teachBoard, []);
  const [step, setStep] = useState(0);
  const stepRef = useRef(0);
  stepRef.current = step;
  const [nudge, setNudge] = useState(0);
  // Dec 20: a tap on the glowing tile at the lock step used to count as wrong (the step looked stuck): now a hint
  const [hold, setHold] = useState(false);
  const cur = STEPS[Math.min(step, FINISH)];
  const next = () => { play('tap'); setStep((x) => Math.min(x + 1, FINISH)); };
  const blocked = (h?: boolean) => {
    setHold(!!h);
    if (h) play('tap'); else { play('wrong'); buzz('light'); }
    setNudge(Date.now());
  };
  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(id);
  }, [nudge]);
  const tileOf = (s: Step) => (s.tile === 'first' ? teach.first : s.tile === 'second' ? teach.second : undefined);
  // a guided tile is done when it shows its solved look
  const onTurns = (o: number[]) => {
    const s = STEPS[stepRef.current];
    const i = tileOf(s);
    if (s.wait === 'tap' && i !== undefined && tapsToSolve(teach.level.grid, o[i], i) === 0) timers.after(next, 300);
  };
  const guide = cur.wait === 'solved' ? null : cur.wait === 'lock' ? { lock: tileOf(cur) } : cur.wait === 'helper' ? { helper: cur.helper } : { tap: tileOf(cur) };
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
        <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: nudge && !hold ? '#C0573F' : C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(nudge ? (hold ? 'pgTutHold' : 'pgTutNo') : cur.text)}</Text>
      </Animated.View>
      <PipePlayArea
        key="tut"
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={teach.level}
        hearts={0}
        setHearts={() => {}}
        onOutOfHearts={() => {}}
        freeMoves
        guide={guide}
        onBlocked={blocked}
        onTurns={onTurns}
        onSolved={() => timers.after(onDone, 900)}
        onAction={(a) => {
          if (cur.wait === 'helper' && a.kind === 'helper') next();
          if (cur.wait === 'lock' && a.kind === 'x') next();
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
