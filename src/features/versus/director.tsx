import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { BoardEffect, EffectId } from '@/features/rivals/effects';
import type { FxClock } from '@/features/rivals/fxClock';
import type { Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { Bubble, inset, useStage } from './Chat';

/**
 * The cut-in director (Yazan 2026-12-07: cut-ins lagged, showed only their end, or the effect never came).
 * One stage per game screen, mounted when the game opens with every character that may cast already drawn (hidden),
 * so a cut-in never waits for a picture. It plays on the UI thread on the game's clock (a pause holds it), and the
 * effect starts when the cut-in's own last frame is drawn; the board unlocks when the effect's own last frame is
 * drawn. No timers on the app thread decide what is on screen.
 */
export const CUT_MS = 1500;
const IN = 160;
const OUT = 180;

export type Caster = { side: Rival; fromEnd: boolean };
type Cue = { i: number; line: string; at: number };
type Plan = { effect: { id: EffectId; ms: number } | null; onCut?: () => void; onFx?: () => void };

/**
 * Rival effects for a game screen. `casters`: everyone who may cast here (their art is ready from the start).
 * cast() plays the cut-in, then the effect (if any) on the board; `fx` is the board effect now, `clock` goes to the
 * board (FxClockContext), `stage` is put on top of the screen.
 */
export function useRivalFx(k: number, casters: (Caster | null | undefined)[], paused: boolean) {
  const hold = useSharedValue(paused);
  useEffect(() => { hold.value = paused; }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => casters.filter((x): x is Caster => !!x), [casters.map((c) => (c ? `${c.side.char}.${c.fromEnd}` : '-')).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const [cue, setCue] = useState<Cue | null>(null);
  const [fx, setFx] = useState<BoardEffect | null>(null);
  const plan = useRef<Plan | null>(null);
  const fxAt = useRef(0);

  const cutDone = (at: number) => {
    setCue((c) => (c && c.at === at ? null : c));
    const p = plan.current;
    if (!p) return;
    p.onCut?.();
    if (p.effect) {
      const start = Date.now();
      fxAt.current = start;
      setFx({ id: p.effect.id, ms: p.effect.ms, at: start });
    } else plan.current = null;
  };
  const fxDone = (at: number) => {
    if (at !== fxAt.current) return;
    setFx(null);
    const p = plan.current;
    plan.current = null;
    p?.onFx?.();
  };
  const clock: FxClock = useMemo(() => ({ hold, done: (at: number) => fxDoneRef.current(at) }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const fxDoneRef = useRef(fxDone);
  fxDoneRef.current = fxDone;
  const cutDoneRef = useRef(cutDone);
  cutDoneRef.current = cutDone;
  const onCutEnd = useMemo(() => (at: number) => cutDoneRef.current(at), []);

  /** the caster appears with its line, then its effect plays on the board (or none: your cast hits the rival) */
  const cast = (who: Caster, line: string, effect: Plan['effect'], then: { onCut?: () => void; onFx?: () => void } = {}) => {
    const i = list.findIndex((c) => c.side.char === who.side.char && c.fromEnd === who.fromEnd && c.side.name.en === who.side.name.en);
    plan.current = { effect, ...then };
    setCue({ i: Math.max(0, i), line, at: Date.now() });
  };
  /** a new round or board: nothing plays */
  const clear = () => { plan.current = null; fxAt.current = 0; setCue(null); setFx(null); };

  const stage = <CutInStage k={k} casters={list} cue={cue} hold={hold} onEnd={onCutEnd} />;
  return { cast, clear, fx, cutting: !!cue, clock, stage };
}

/** The stage: always mounted, every caster's picture drawn (hidden) from the start. */
const CutInStage = memo(function CutInStage({ k, casters, cue, hold, onEnd }: { k: number; casters: Caster[]; cue: Cue | null; hold: SharedValue<boolean>; onEnd: (at: number) => void }) {
  const { isRTL, lang } = useI18n();
  const tm = useSharedValue(0);
  const who = useSharedValue(-1);
  const at = useSharedValue(0);
  useEffect(() => {
    if (!cue) { who.value = -1; return; }
    tm.value = 0;
    at.value = cue.at;
    who.value = cue.i;
    play('tap');
  }, [cue?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const onFrame = useCallback((fi: { timeSincePreviousFrame: number | null }) => {
    'worklet';
    if (who.value < 0) return;
    if (!hold.value) tm.value += Math.min(50, fi.timeSincePreviousFrame ?? 16);
    if (tm.value >= CUT_MS) {
      who.value = -1;
      scheduleOnRN(onEnd, at.value);
    }
  }, [onEnd]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrameCallback(onFrame);
  const dim = useAnimatedStyle(() => ({ opacity: who.value < 0 ? 0 : Math.min(1, tm.value / 150, (CUT_MS - tm.value) / OUT) }));
  const cur = cue ? casters[cue.i] : null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, overflow: 'hidden' }}>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.28)' }, dim]} />
      {casters.map((c, i) => <StageSlot key={`${c.side.char}.${c.side.name.en}.${c.fromEnd}`} k={k} c={c} i={i} who={who} tm={tm} />)}
      {cur && cue ? <Words k={k} c={cur} line={cue.line} who={who} tm={tm} name={cur.side.name[lang]} isRTL={isRTL} /> : null}
    </View>
  );
});

const show = (tm: number, from: number) => {
  'worklet';
  return Math.max(0, Math.min(1, (tm - from) / IN, (CUT_MS - tm) / OUT));
};

function StageSlot({ k, c, i, who, tm }: { k: number; c: Caster; i: number; who: SharedValue<number>; tm: SharedValue<number> }) {
  const st = useStage(k, c.side, c.fromEnd);
  const style = useAnimatedStyle(() => ({ opacity: who.value === i ? show(tm.value, 0) : 0 }));
  return (
    <Animated.View style={[{ position: 'absolute', top: st.top, [st.onRight ? 'right' : 'left']: -6 * k, width: st.w, height: st.h }, style]}>
      <Image source={st.art.src} style={{ width: st.w, height: st.h }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

function Words({ k, c, line, who, tm, name, isRTL }: { k: number; c: Caster; line: string; who: SharedValue<number>; tm: SharedValue<number>; name: string; isRTL: boolean }) {
  const st = useStage(k, c.side, c.fromEnd);
  const style = useAnimatedStyle(() => ({ opacity: who.value < 0 ? 0 : show(tm.value, 120) }));
  return (
    <Animated.View style={[{ position: 'absolute', bottom: st.H - st.top + 14 * k, [st.onRight ? 'right' : 'left']: inset(k, st.w), maxWidth: st.W - inset(k, st.w) - 16 * k }, style]}>
      <Bubble k={k} text={line} name={name} tail={st.onRight !== isRTL ? 'end' : 'start'} maxW={st.W * 0.72} />
    </Animated.View>
  );
}
