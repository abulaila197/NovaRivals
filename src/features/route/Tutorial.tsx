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
import { levelOf, type RouteLevel } from './levels';
import { makeRoute, reachedOf } from './model';
import { RoutePlayArea } from './PlayArea';
import { useTimers } from '@/features/game/timers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/** Made for teaching: a small 5x5 board with 4 to 6 characters (made here from a fixed seed, not one of the 500). */
function teachBoard(): RouteLevel {
  for (let s = 1; s < 4000; s++) {
    const r = makeRoute(7000 + s, { n: 5, walls: 0, oneway: 0, minStops: 4, maxStops: 6 });
    if (!r || r.stops[1] < 3) continue;
    const lv = levelOf(r, 1, 5, 'zenith');
    const cast: RouteLevel['faces'] = ['zenith', 'bibo', 'linky', 'kit', 'bloop', 'nimbus'];
    return { ...lv, faces: cast.slice(0, r.stops.length) };
  }
  throw new Error('no teach board');
}

type Step = { text: StringKey; wait: 'reach2' | 'erase' | 'helper' | 'solved'; helper?: HelperId };
const STEPS: Step[] = [
  { text: 'rtTut1', wait: 'reach2' },
  { text: 'rtTut2', wait: 'erase' },
  { text: 'rtTut3', wait: 'helper', helper: 'reveal' },
  { text: 'rtTut4', wait: 'solved' },
];
const FINISH = STEPS.length - 1;

/** Crew Route's How to play: draw to the next character, erase by going back, a helper, then finish the board. */
export function RouteTutorial({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const timers = useTimers([]);
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const topY = useTopY(k);
  const level = useMemo(teachBoard, []);
  const [step, setStep] = useState(0);
  const stepRef = useRef(0);
  stepRef.current = step;
  const longest = useRef(1);
  const [nudge, setNudge] = useState(0);
  const cur = STEPS[Math.min(step, FINISH)];
  const next = () => { play('tap'); setStep((x) => Math.min(x + 1, FINISH)); };
  const blocked = () => { play('wrong'); buzz('light'); setNudge(Date.now()); };
  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(id);
  }, [nudge]);
  const onLine = (line: number[]) => {
    const s = STEPS[stepRef.current];
    if (s.wait === 'reach2' && reachedOf(level.rules, line) >= 2) timers.after(next, 350);
    if (s.wait === 'erase' && line.length < longest.current) timers.after(next, 350);
    longest.current = Math.max(longest.current, line.length);
    if (s.wait !== 'erase') longest.current = line.length;
  };
  const guide = cur.wait === 'reach2' ? { ring: level.rules.stopCells.slice(0, 2), drawOnly: true } : cur.wait === 'helper' ? { helper: cur.helper } : cur.wait === 'erase' ? {} : null;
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
        <Text style={{ flex: 1, fontFamily: heavyFont, fontSize: 15.5 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: nudge ? '#C0573F' : C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(nudge ? 'rtTutNo' : cur.text)}</Text>
      </Animated.View>
      <RoutePlayArea
        key="tut"
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={level}
        hearts={3}
        setHearts={() => {}}
        onOutOfHearts={() => {}}
        freeMoves
        guide={guide}
        onBlocked={blocked}
        onLine={onLine}
        onSolved={() => timers.after(onDone, 900)}
        onAction={(a) => { if (cur.wait === 'helper' && a.kind === 'helper') next(); }}
      />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
