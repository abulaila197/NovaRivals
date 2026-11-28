import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FACES } from '@/features/characters/faces';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { AdBadge, AdStub, BigButton, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import type { Level } from '@/features/moon/levels';
import { PlayArea } from '@/features/moon/PlayArea';
import { CHATS, fill, pick } from '@/features/rivals/chats';
import { EffectOverlay } from '@/features/rivals/effects';
import { barSeconds, effectMs, effectOf, rivalSolveSeconds, roundScore, type Rival } from '@/features/rivals/rival';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { fmtTime } from './art';
import { CutIn, OpeningChat } from './Chat';
import { ResultCinematic, roundWins, type RoundResult } from './ResultCinematic';

const BACKDROP = require('../../../assets/images/backdrop.webp');
const CUT_MS = 1500;
const TICK = 100;

export type MatchResult = { rounds: RoundResult[]; youWin: boolean; youTotal: number; rivalTotal: number };

type Props = {
  you: Rival;
  rival: Rival;
  levels: Level[];
  /** first game: the player always beats the rival */
  rigged?: boolean;
  /** skip the opening chat (it was already shown) */
  /** false = no opening chat and no end line (League/Tournament: only the featured character talks, Yazan 2026-11-28) */
  talk?: boolean;
  /** rival skill grows with this (League round, Tournament stage) */
  skill?: number;
  /** tier: rival solve time multiplier (lower = quicker rivals) */
  pace?: number;
  title?: string;
  /** Tournament: after losing a round, the player may replay it once by watching an ad (Yazan 2026-11-28) */
  replayWithAd?: boolean;
  onDone: (r: MatchResult) => void;
  onQuit?: () => void;
};

type Cast = { who: 'you' | 'rival'; line: string; at: number } | null;
type Fx = { id: ReturnType<typeof effectOf>; ms: number; until: number } | null;

/**
 * A match against one rival on the same boards: no rival progress bar (Yazan 2026-11-27); the rival's clock runs
 * hidden. Both sides fill a special-effect bar. The rival casts by itself; you cast by tapping your face when it glows.
 * Every effect starts with a 1.5 s cut-in of the caster with a taunt, and locks the board while it plays.
 */
export function Match({ you, rival, levels, rigged, talk = true, skill = 1, pace = 1, title, replayWithAd, onDone, onQuit }: Props) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, isRTL } = useI18n();
  const topY = useTopY(k);
  const [phase, setPhase] = useState<'chat' | 'intro' | 'play' | 'end' | 'result'>(talk ? 'chat' : 'intro');
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [hearts, setHearts] = useState(HEARTS);
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState<null | 'hearts' | 'ad' | 'lost' | 'replayAd'>(null);
  const replayed = useRef(new Set<number>());
  const resultsRef = useRef<RoundResult[]>([]);
  const [, setFrame] = useState(0);
  const [cast, setCast] = useState<Cast>(null);
  const [fx, setFx] = useState<Fx>(null);
  const [endText, setEndText] = useState('');

  const lv = levels[round];
  // hidden rival clock for this round
  const clock = useRef({ you: 0, rival: 0, target: 0, youBar: 0, rivalBar: 0, frozenUntil: 0, lockUntil: 0, castWait: 0, mistakes: 0 });
  const startRound = () => {
    const c = clock.current;
    c.you = 0; c.rival = 0; c.mistakes = 0; c.frozenUntil = 0; c.lockUntil = 0;
    c.target = rigged ? Number.POSITIVE_INFINITY : rivalSolveSeconds(lv.n, rival.char, skill) * pace;
    // screenshot builds only: a fast rival, so a lost round can be captured
    if (process.env.EXPO_PUBLIC_SHOTS === '1' && (globalThis as { __nrFastRival?: boolean }).__nrFastRival) c.target = 4;
    c.castWait = 3 + Math.random() * 4;
    // first game: the rival strikes early, so the player sees an effect on the ambush board
    if (rigged) { c.rivalBar = 0.6; c.castWait = 1; }
    setHearts(HEARTS);
    setFx(null);
    setCast(null);
  };
  useEffect(() => {
    if (phase !== 'intro') return;
    startRound();
    const id = setTimeout(() => setPhase('play'), 1100);
    return () => clearTimeout(id);
  }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = paused || !!sheet;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  // the game clock: 10 ticks a second
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      if (busyRef.current) return;
      const c = clock.current;
      const now = Date.now();
      const dt = TICK / 1000;
      c.you += dt;
      c.youBar = Math.min(1, c.youBar + dt / barSeconds(you));
      const frozen = now < c.frozenUntil;
      if (!frozen) {
        c.rival += dt;
        c.rivalBar = Math.min(1, c.rivalBar + dt / barSeconds(rival));
      }
      // rival casts when its bar is full, after a short random wait, if nothing else is playing
      if (c.rivalBar >= 1 && !frozen && now > c.lockUntil) {
        c.castWait -= dt;
        if (c.castWait <= 0) {
          c.rivalBar = 0;
          c.castWait = 1 + Math.random() * 3;
          const ms = effectMs(rival, you);
          c.lockUntil = now + CUT_MS + ms;
          setCast({ who: 'rival', line: fill(pick(CHATS[rival.char].taunt), lang, rival), at: now });
          buzz('medium');
          setTimeout(() => { setCast(null); setFx({ id: effectOf(rival), ms, until: Date.now() + ms }); }, CUT_MS);
          setTimeout(() => setFx(null), CUT_MS + ms);
        }
      }
      // the rival finishes first: round over
      if (c.rival >= c.target) finishRound(false);
      setFrame((f) => f + 1);
    }, TICK);
    return () => clearInterval(id);
  }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const youCast = () => {
    const c = clock.current;
    const now = Date.now();
    if (phase !== 'play' || c.youBar < 1 || now < c.lockUntil || busy) return;
    c.youBar = 0;
    const ms = effectMs(you, rival);
    c.lockUntil = now + CUT_MS;
    setCast({ who: 'you', line: fill(pick(CHATS[you.char].taunt), lang, you), at: now });
    buzz('medium');
    // your effect hits the rival after the cut-in: its clock stops for the effect's time
    setTimeout(() => { setCast(null); clock.current.frozenUntil = Date.now() + ms; }, CUT_MS);
  };

  const finished = useRef(false);
  const finishRound = (youFirst: boolean, gaveUp = false) => {
    if (finished.current) return;
    finished.current = true;
    const c = clock.current;
    const youSec = gaveUp || !youFirst ? null : c.you;
    // when you finish first, the rival still crosses the line a little later (shown on the result screen)
    const rivalSec = youFirst ? Math.max(c.rival + 2 + Math.random() * 8, rigged ? c.you + 6 + Math.random() * 10 : c.target) : c.rival;
    const res: RoundResult = {
      you: { sec: youSec, score: roundScore(c.you, lv.n, c.mistakes, youSec !== null) },
      rival: { sec: rivalSec, score: roundScore(rivalSec, lv.n, 0, true) },
    };
    if (youSec !== null && res.you.score <= res.rival.score) res.you.score = res.rival.score + 10 + Math.round(Math.random() * 40);
    if (youSec === null) { play('wrong'); buzz('error'); }
    setEndText(youSec !== null ? t('youFinished') : `${rival.name[lang]} ${t('finished')}`);
    setFx(null);
    setCast(null);
    setSheet(null);
    const all = [...resultsRef.current, res];
    resultsRef.current = all;
    setResults(all);
    setPhase('end');
    setTimeout(() => {
      finished.current = false;
      // Tournament: a lost round can be replayed once with an ad
      if (youSec === null && replayWithAd && !replayed.current.has(round)) { setSheet('lost'); return; }
      nextRound(all);
    }, 1500);
  };
  /** Best of N: the match ends as soon as one side has won more than half the rounds (2-0 ends a best of 3). */
  const nextRound = (all: RoundResult[]) => {
    const need = Math.floor(levels.length / 2) + 1;
    const won = roundWins(all);
    if (won.you >= need || won.rival >= need || all.length >= levels.length) setPhase('result');
    else { setRound(all.length); setPhase('intro'); }
  };
  const replayRound = () => {
    replayed.current.add(round);
    const all = resultsRef.current.slice(0, -1);
    resultsRef.current = all;
    setResults(all);
    setSheet(null);
    setPhase('intro');
  };

  const youTotal = results.reduce((a, r) => a + r.you.score, 0);
  const rivalTotal = results.reduce((a, r) => a + r.rival.score, 0);
  const wins = roundWins(results);
  const youWin = wins.you > wins.rival;
  const endLine = useMemo(() => fill(pick(CHATS[rival.char][youWin ? 'lose' : 'win']), lang, rival), [phase === 'result']); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- layout ----------
  const c = clock.current;
  const now = Date.now();
  const stripTop = topY + 92 * k;
  const stripH = 64 * k;
  const areaTop = stripTop + stripH + 6 * k;
  const bottomPad = Math.max(20 * k, insets.bottom + 10 * k);
  const frozen = now < c.frozenUntil;
  const locked = phase !== 'play' || now < c.lockUntil || !!cast || !!fx;
  const boardTop = areaTop + 52 * k + 20 * k;

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <GameHeader k={k} title={title ?? `${t('round')} ${round + 1}/${levels.length}`} hearts={hearts} onBack={onQuit} onSettings={setPaused} />

      {/* you vs rival strip: faces, effect bars, your play time in the middle */}
      <View style={{ position: 'absolute', top: stripTop, left: 16 * k, right: 16 * k, height: stripH, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <SideChip k={k} side={you} bar={c.youBar} ready={c.youBar >= 1 && !locked} onPress={youCast} label={t('you')} />
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 22 * k, lineHeight: 28 * k, color: C.brownDark }}>{fmtTime(c.you)}</Text>
        </View>
        <SideChip k={k} side={rival} bar={c.rivalBar} end frozen={frozen} frozenMs={frozen ? c.frozenUntil - now : 0} effect={effectOf(you)} />
      </View>

      {lv ? (
        <PlayArea
          key={`${round}-${replayed.current.has(round) ? 'r' : ''}`}
          k={k}
          W={W}
          top={areaTop}
          height={H - areaTop - bottomPad}
          level={lv}
          hearts={hearts}
          setHearts={setHearts}
          locked={locked}
          boardOverlay={fx ? <EffectOverlay key={fx.until} id={fx.id} size={Math.min(W - 28 * k, H - areaTop - bottomPad - 52 * k - 66 * k - 40 * k, 640)} ms={fx.ms} /> : null}
          onSolved={() => finishRound(true)}
          onOutOfHearts={() => setSheet('hearts')}
          onBusy={setPaused}
          onAction={(a) => { if (a.kind === 'wrong') clock.current.mistakes += 1; }}
        />
      ) : null}

      {phase === 'intro' ? (
        <Animated.View entering={ZoomIn.springify().damping(10)} exiting={FadeOut} pointerEvents="none" style={{ position: 'absolute', top: boardTop + 60 * k, left: 0, right: 0, alignItems: 'center', zIndex: 40 }}>
          <Banner k={k} text={`${t('round')} ${round + 1}`} />
        </Animated.View>
      ) : null}
      {phase === 'end' ? (
        <Animated.View entering={ZoomIn.springify().damping(10)} exiting={FadeOut} pointerEvents="none" style={{ position: 'absolute', top: boardTop + 60 * k, left: 0, right: 0, alignItems: 'center', zIndex: 40 }}>
          <Banner k={k} text={endText} />
        </Animated.View>
      ) : null}

      {cast ? <CutIn key={cast.at} k={k} W={W} side={cast.who === 'you' ? you : rival} fromEnd={cast.who === 'rival'} line={cast.line} y={boardTop + 30 * k} /> : null}

      {sheet === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('heartForAd')} icon={<AdBadge k={k} />} onPress={() => setSheet('ad')} />
          <BigButton k={k} tone="cream" label={t('giveUp')} onPress={() => finishRound(false, true)} />
        </Sheet>
      ) : null}
      {sheet === 'lost' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{`${t('roundLost')} ${round + 1}`}</SheetTitle>
          <BigButton k={k} tone="yellow" label={t('replayRound')} icon={<AdBadge k={k} />} onPress={() => setSheet('replayAd')} />
          <BigButton k={k} tone="cream" label={t('continue')} onPress={() => { setSheet(null); nextRound(resultsRef.current); }} />
        </Sheet>
      ) : null}
      {sheet === 'replayAd' ? <AdStub k={k} onDone={replayRound} /> : null}
      {sheet === 'ad' ? <AdStub k={k} onDone={() => { play('heart'); setHearts(1); setSheet(null); }} /> : null}

      {phase === 'chat' ? <OpeningChat k={k} W={W} H={H} rival={rival} y={boardTop + 30 * k} onDone={() => setPhase('intro')} /> : null}
      {phase === 'result' ? (
        <ResultCinematic k={k} W={W} H={H} you={you} rival={rival} rounds={results} endLine={talk ? endLine : undefined} onContinue={() => onDone({ rounds: results, youWin, youTotal, rivalTotal })} />
      ) : null}
    </View>
  );
}

function Banner({ k, text }: { k: number; text: string }) {
  const { titleFont, lang } = useI18n();
  return (
    <View style={{ backgroundColor: C.cream, borderRadius: 22 * k, paddingHorizontal: 26 * k, paddingVertical: 8 * k, boxShadow: `0px ${5 * k}px 0px #D9C3A0, 0px ${10 * k}px ${24 * k}px rgba(58,30,16,0.3)` }}>
      <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 46 : 38) * k, color: C.brownDark }}>{text}</Text>
    </View>
  );
}

/** A side's face with its name and special-effect bar. Your chip glows and can be tapped when the bar is full. */
function SideChip({ k, side, bar, end, ready, onPress, label, frozen, frozenMs, effect }: { k: number; side: Rival; bar: number; end?: boolean; ready?: boolean; onPress?: () => void; label?: string; frozen?: boolean; frozenMs?: number; effect?: ReturnType<typeof effectOf> }) {
  const { lang, heavyFont, isRTL } = useI18n();
  const glow = useSharedValue(0);
  useEffect(() => { glow.value = ready ? withRepeat(withTiming(1, { duration: 520 }), -1, true) : withTiming(0); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const glowSt = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 1 + glow.value * 0.12 }] }));
  const face = 50 * k;
  const rowDir = (end ? !isRTL : isRTL) ? 'row-reverse' : 'row';
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={label ?? side.name[lang]} style={{ flexDirection: rowDir, alignItems: 'center', gap: 8 * k }}>
      <View style={{ width: face, height: face }}>
        <Animated.View style={[{ position: 'absolute', top: -5 * k, left: -5 * k, width: face + 10 * k, height: face + 10 * k, borderRadius: face, backgroundColor: '#FFD23F', boxShadow: `0px 0px ${14 * k}px #FFD23F` }, glowSt]} />
        <View style={{ width: face, height: face, borderRadius: face / 2, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }}>
          <Image source={FACES[side.char]} style={{ width: face * 0.92, height: face * 0.92 }} contentFit="contain" transition={0} />
        </View>
      </View>
      <View style={{ gap: 3 * k, alignItems: (end ? !isRTL : isRTL) ? 'flex-end' : 'flex-start' }}>
        <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: C.brown, maxWidth: 100 * k }}>{label ?? side.name[lang]}</Text>
        <View style={{ width: 84 * k, height: 9 * k, borderRadius: 5 * k, backgroundColor: '#E8D3B6', overflow: 'hidden', alignItems: (end ? !isRTL : isRTL) ? 'flex-end' : 'flex-start' }}>
          <View style={{ width: `${Math.round(bar * 100)}%`, height: '100%', borderRadius: 5 * k, backgroundColor: bar >= 1 ? '#F0A030' : '#C9A27A' }} />
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
