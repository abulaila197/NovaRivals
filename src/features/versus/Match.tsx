import { Image } from 'expo-image';
import { useNavigation } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FACES } from '@/features/characters/faces';
import { GameHeader, hudMidY, HEARTS, useTopY } from '@/features/game/GameHeader';
import { AdBadge, AdBreak, BigButton, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import { BackToGames } from '@/features/game/ui';
import { roundScore } from '@/features/games/progress';
import type { BaseLevel, GameDef, MatchFeed } from '@/features/games/types';
import { say } from '@/features/rivals/chats';
import { lostProgress, matchChance, recordMatch, recordSolve, replayChance, rivalTime, roundChance, type Ctx } from '@/features/rivals/brain';
import { SolveTimer } from '@/features/rivals/solveTime';
import { useAppActive } from '@/features/games/playClock';
import { PauseSheet, useAutoPause, useGameClock } from '@/features/games/pause';
import { chaseSpeed, makePlan, planAt, type Mood, type Plan } from '@/features/rivals/chase';
import { barSeconds, effectMs, effectOf, type Rival } from '@/features/rivals/rival';
import { CHAR_BY_ID } from '@/features/characters/data';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { fmtTime } from './art';
import { OpeningChat } from './Chat';
import { CUT_MS, useRivalFx } from './director';
import { effectSound } from '@/features/sound/effects';
import { FxClockContext } from '@/features/rivals/fxClock';
import { ResultCinematic, roundWins, type RoundResult } from './ResultCinematic';
import { PIECES } from '@/features/albums/data';
import { useAlbums, type Drop } from '@/features/albums/store';
import { track } from '@/features/quests/bus';
import { useTimers } from '@/features/game/timers';
import { GameGuard } from '@/features/game/GameGuard';

const BACKDROP = require('../../../assets/images/backdrop.webp');
/** screenshot builds only: show the rival hot or tilting */
const SHOT_MOOD = process.env.EXPO_PUBLIC_SHOTS === '1' ? ((globalThis as { __nrMood?: Mood }).__nrMood ?? null) : null;
const TICK = 100;

/** hits: rival effects that landed on you; clean: no mistakes in any round (both for missions) */
export type MatchResult = { rounds: RoundResult[]; youWin: boolean; youTotal: number; rivalTotal: number; hits: number; clean: boolean };

type Props = {
  /** the game being played: its boards, rules and its own rival formula */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  game: GameDef<any>;
  you: Rival;
  rival: Rival;
  levels: BaseLevel[];
  /** false = no opening chat and no end line (League/Tournament: only the featured character talks, Yazan 2026-11-28) */
  talk?: boolean;
  /** the mode's target win chance and tier (rival system: League tier, Tournament stage) */
  ctx: Ctx;
  title?: string;
  /** Tournament: after losing a round, the player may replay it once by watching an ad (Yazan 2026-11-28) */
  replayWithAd?: boolean;
  onDone: (r: MatchResult) => void;
  onQuit?: () => void;
};

/** an effect on your board: `until` is on game time (a pause holds it), `key` restarts its look after a pause */

/**
 * A match against one rival on the same boards: no rival progress bar (Yazan 2026-11-27); the rival's clock runs
 * hidden. Both sides fill a special-effect bar. The rival casts by itself; you cast by tapping your face when it glows.
 * Every effect starts with a 1.5 s cut-in of the caster with a taunt, and locks the board while it plays.
 */
export function Match({ game, you, rival, levels, talk = true, ctx, title, replayWithAd, onDone, onQuit }: Props) {
  const timers = useTimers([]);
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, isRTL, heavyFont } = useI18n();
  const topY = useTopY(k);
  const [phase, setPhase] = useState<'chat' | 'intro' | 'play' | 'end' | 'result'>(talk ? 'chat' : 'intro');
  // no iPhone edge swipe-back while the match is on screen (Yazan 2026-12-21: board swipes near the edge left the
  // game); the League / Tournament hub around it keeps its swipe (app/_layout)
  const nav = useNavigation();
  useEffect(() => {
    nav.setOptions({ gestureEnabled: false, fullScreenGestureEnabled: false });
    return () => nav.setOptions({ gestureEnabled: true, fullScreenGestureEnabled: false });
  }, [nav]);
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [hearts, setHearts] = useState(HEARTS);
  // paused = the pause sheet (Yazan 2026-12-02); boardBusy = a sheet of the board itself (helper ad, stuck)
  const [paused, setPaused] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const [boardBusy, setBoardBusy] = useState(false);
  const [restarts, setRestarts] = useState(0);
  const [sheet, setSheet] = useState<null | 'hearts' | 'ad' | 'lost' | 'replayAd'>(null);
  const replayed = useRef(new Set<number>());
  const resultsRef = useRef<RoundResult[]>([]);
  // the match clock ticks 10 times a second: only the strip and a timed board's numbers follow it, never the board
  // itself (Yazan 2026-12-07: smooth games)
  const ticks = useRef(new Set<() => void>());
  const [timeLock, setTimeLock] = useState(false);
  const timeLockRef = useRef(false);
  const [endText, setEndText] = useState('');

  const lv = levels[round];
  const f = game.formula;
  const PlayArea = game.PlayArea;
  // rival system: your chance to win this match, and the round chance that gives it in a best of 3 (so 2-1 happens)
  const P = useMemo(() => matchChance(game, rival, ctx), []); // eslint-disable-line react-hooks/exhaustive-deps
  const pRound = useMemo(() => roundChance(P), [P]);
  const stars = CHAR_BY_ID[rival.char].stars;
  // hidden rival clock for this round: it follows its plan step by step
  const clock = useRef({ you: 0, rival: 0, youBar: 0, rivalBar: 0, frozenUntil: 0, lockUntil: 0, lockT: 0, fullFor: 0, lastCast: -99, mistakes: 0, placed: 0, best: 0, delay: 0, step: 0, mood: null as Mood });
  const plan = useRef<Plan>({ steps: [], total: 1 });
  // for missions: rival effects that hit you and mistakes over the whole match
  const tally = useRef({ hits: 0, mistakes: 0 });
  // your clean time for the brain: play time minus time lost to effects, long pauses capped
  const timer = useRef(new SolveTimer(f.speed));
  const playT = () => clock.current.you - clock.current.lockT;
  const startRound = () => {
    const c = clock.current;
    const again = replayed.current.has(round);
    c.you = 0; c.rival = 0; c.mistakes = 0; c.placed = 0; c.best = 0; c.frozenUntil = 0; c.lockUntil = 0; c.lockT = 0; c.fullFor = 0; c.lastCast = -99; c.step = 0; c.mood = null;
    timer.current.reset();
    const prof = game.profile(lv);
    // ad replay (Yazan 2026-11-28): a real second chance, + the game's boost on this round, and the rival starts tired
    const p = again ? replayChance(game, pRound) : pRound;
    let total = rivalTime(game, rival, prof, p, round);
    // screenshot builds only: a fast rival, so a lost round can be captured
    if (process.env.EXPO_PUBLIC_SHOTS === '1' && (globalThis as { __nrFastRival?: boolean }).__nrFastRival) total = 4;
    plan.current = makePlan(f, rival, prof.steps, total);
    c.delay = again ? 2 : 0;
    if (again) c.rivalBar = 0;
    setHearts(HEARTS);
    rfx.current.clear();
  };
  useEffect(() => {
    if (phase !== 'intro') return;
    startRound();
    play('count');
    const id = setTimeout(() => { play('go'); setPhase('play'); }, 1100);
    return () => clearTimeout(id);
  }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = paused || boardBusy || !!sheet;
  // effects, cut-ins and freezes run on game time: a pause (or a call) holds them with the time they have left
  const gc = useGameClock(busy);
  // cut-ins and effects: on the UI thread, held by the same pause (director.tsx)
  const fxd = useRivalFx(k, [{ side: you, fromEnd: false }, { side: rival, fromEnd: true }], busy);
  const rfx = useRef(fxd);
  rfx.current = fxd;
  useAutoPause(() => setPaused(true), phase === 'play');
  const busyRef = useRef(busy);
  const appActive = useAppActive();
  busyRef.current = busy;

  // the game clock: 10 ticks a second
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      // both clocks stop while the app is in the background, so the rival never wins while you are away
      if (busyRef.current || !appActive.current) return;
      const c = clock.current;
      const now = gc.now();
      const dt = TICK / 1000;
      const pl = plan.current;
      c.you += dt;
      if (now < c.lockUntil) c.lockT += dt;
      c.youBar = Math.min(1, c.youBar + dt / barSeconds(f, you));
      const frozen = now < c.frozenUntil;
      const youProg = c.placed / game.pieces(lv);
      let at = planAt(pl, c.rival);
      if (!frozen) {
        if (c.delay > 0) c.delay -= dt;
        else c.rival += dt * chaseSpeed(f, youProg, at.faces, at.prog);
        c.rivalBar = Math.min(1, c.rivalBar + dt / barSeconds(f, rival));
        // each step it finishes: a face placed fills its bar, a mistake drains it
        at = planAt(pl, c.rival);
        for (; c.step < at.i; c.step++) {
          const st = pl.steps[c.step];
          if (st.mistake) c.rivalBar = Math.max(0, c.rivalBar - f.bar.onMistake);
          if (st.place) c.rivalBar = Math.min(1, c.rivalBar + f.bar.onPlace);
        }
        c.mood = at.mood;
      }
      // rival casts when its bar is full and the moment is good: you are ahead, the board is late in its plan, or it
      // has waited a while (1-star rivals cast at once). Spaced out, never right before it finishes (game's formula).
      if (c.rivalBar >= 1 && !frozen) c.fullFor += dt;
      const goodMoment = stars <= 1 || youProg > at.faces || at.prog > f.bar.late || c.fullFor >= f.bar.waitS;
      const leftS = game.timed ? game.timed - c.you : pl.total - c.rival;
      if (c.rivalBar >= 1 && !frozen && now > c.lockUntil && goodMoment && c.you - c.lastCast >= f.bar.gapS && leftS > f.bar.endS) {
        c.rivalBar = 0;
        c.fullFor = 0;
        c.lastCast = c.you;
        tally.current.hits += 1;
        const ms = Math.max(1500, effectMs(rival, you));
        c.lockUntil = now + CUT_MS + ms;
        buzz('medium');
        play('rivalFx');
        rfx.current.cast({ side: rival, fromEnd: true }, say(rival, 'taunt', lang), { id: effectOf(rival), ms });
        // the effect's own sound as it lands on your board, after the cut-in (Yazan 2026-12-14 sounds)
        timers.after(() => play(effectSound(rival.char)), CUT_MS);
      }
      // the rival finishes first: round over (a timed round ends on the board's clock instead)
      if (!game.timed && c.rival >= pl.total) finishRound(false);
      const lk = gc.now() < c.lockUntil;
      if (lk !== timeLockRef.current) { timeLockRef.current = lk; setTimeLock(lk); }
      ticks.current.forEach((fn) => fn());
    }, TICK);
    return () => clearInterval(id);
  }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const youCast = () => {
    const c = clock.current;
    const now = gc.now();
    if (phase !== 'play' || c.youBar < 1 || now < c.lockUntil || busy) return;
    c.youBar = 0;
    track({ t: 'cast', game: game.id });
    const ms = effectMs(you, rival);
    c.lockUntil = now + CUT_MS;
    buzz('medium');
    // your effect hits the rival after the cut-in: its clock stops for the effect's time
    rfx.current.cast({ side: you, fromEnd: false }, say(you, 'taunt', lang), null, { onCut: () => { clock.current.frozenUntil = gc.now() + ms; } });
  };

  /** a timed round: the rival's points now (its plan covers the target; past its end it keeps the same pace) */
  const rivalPts = (extra = 0) => {
    const c = clock.current;
    const pl = plan.current;
    const tgt = game.pieces(lv);
    const rt = c.rival + extra;
    return Math.round(rt >= pl.total ? (tgt * rt) / pl.total : tgt * planAt(pl, rt).faces);
  };
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const rivalPtsRef = useRef(rivalPts);
  rivalPtsRef.current = rivalPts;
  const feed: MatchFeed = useMemo(() => ({
    subscribe: (fn) => { ticks.current.add(fn); return () => { ticks.current.delete(fn); }; },
    timeLeft: () => (game.timed && phaseRef.current === 'play' ? Math.max(0, game.timed - clock.current.you) : null),
    rivalScore: () => rivalPtsRef.current(),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  /** a timed round is over: the most points wins (a tie goes to you). `out`: you ended it early (no hearts left), so
   * the rival's points are what it reaches by the end of the round's full clock. */
  const finishTimed = (score: number, out = false) => {
    if (finished.current) return;
    finished.current = true;
    const c = clock.current;
    tally.current.mistakes += c.mistakes;
    const rp = rivalPts(out && game.timed ? Math.max(0, game.timed - c.you) : 0);
    const youWon = score >= rp;
    // your pace teaches the brain: the time you would take to reach the board's target at this pace
    const tgt = game.pieces(lv);
    const lt = timer.current.learnable(playT());
    if (lt !== null && score >= tgt * (f.speed.learnLost?.minProg ?? 0.3)) recordSolve(game, (lt * tgt) / score, game.profile(lv));
    const secs = game.timed ?? c.you;
    const res: RoundResult = { you: { sec: youWon ? secs : null, score }, rival: { sec: secs, score: rp } };
    if (youWon) play('win'); else { play('roundLose'); buzz('error'); }
    setEndText(youWon ? t('youWonRound') : `${rival.name[lang]} ${t('wonRound')}`);
    rfx.current.clear();
    setSheet(null);
    const all = [...resultsRef.current, res];
    resultsRef.current = all;
    setResults(all);
    setPhase('end');
    timers.after(() => {
      finished.current = false;
      if (!youWon && replayWithAd && !replayed.current.has(round)) { setSheet('lost'); return; }
      nextRound(all);
    }, 1500);
  };
  const finished = useRef(false);
  const finishRound = (youFirst: boolean, gaveUp = false) => {
    if (finished.current) return;
    finished.current = true;
    const c = clock.current;
    tally.current.mistakes += c.mistakes;
    const youSec = gaveUp || !youFirst ? null : c.you;
    // your speed teaches the brain (time lost to effects does not count)
    const learn = youSec !== null ? timer.current.learnable(playT()) : null;
    if (learn !== null) recordSolve(game, learn, game.profile(lv));
    // games that learn from lost rounds too: the rival finished first, and how far you got by then tells how long you
    // would have taken. Without this only your quicker rounds teach, and rivals drift too fast.
    const lost = f.speed.learnLost;
    if (lost && !youFirst && !gaveUp) {
      const t = timer.current.learnable(playT());
      const prog = lostProgress(game, game.profile(lv), c.placed, game.pieces(lv));
      if (t !== null && prog >= lost.minProg) recordSolve(game, t / prog, game.profile(lv));
    }
    // when you finish first, the rival still crosses the line a little later (shown on the result screen)
    const rivalSec = youFirst ? Math.max(c.you + 0.4 + Math.random() * 1.5, plan.current.total) : c.rival;
    const res: RoundResult = {
      you: { sec: youSec, score: roundScore(c.you, game.par(lv), c.mistakes, youSec !== null) },
      rival: { sec: rivalSec, score: roundScore(rivalSec, game.par(lv), 0, true) },
    };
    if (youSec !== null && res.you.score <= res.rival.score) res.you.score = res.rival.score + 10 + Math.round(Math.random() * 40);
    if (youSec === null) { play('roundLose'); buzz('error'); } else play('win');
    setEndText(youSec !== null ? t('youFinished') : `${rival.name[lang]} ${t('finished')}`);
    rfx.current.clear();
    setSheet(null);
    const all = [...resultsRef.current, res];
    resultsRef.current = all;
    setResults(all);
    setPhase('end');
    timers.after(() => {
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
  /** Pause > Restart: the board starts over, the round keeps the time already played (the rival keeps its lead). */
  const restartBoard = () => {
    const c = clock.current;
    c.placed = 0;
    timer.current.restarted();
    setRestarts((r) => r + 1);
    setPaused(false);
  };
  /** Pause > Quit or the back arrow (confirmed; Yazan 2026-12-02: a loss outside free play): the match is given up and counts as a loss; the rounds left go to the rival. */
  const finishMatch = () => { recordMatch(game, rival, youWin, P); onDone({ rounds: results, youWin, youTotal, rivalTotal, hits: tally.current.hits, clean: tally.current.mistakes === 0 }); };
  const forfeit = () => {
    setPaused(false);
    const need = Math.floor(levels.length / 2) + 1;
    const all = [...resultsRef.current];
    while (roundWins(all).rival < need) {
      const l = levels[all.length] ?? lv;
      const sec = game.par(l);
      all.push({ you: { sec: null, score: 0 }, rival: { sec, score: roundScore(sec, game.par(l), 0, true) } });
    }
    gc.clear();
    recordMatch(game, rival, false, P);
    onDone({ rounds: all, youWin: false, youTotal: all.reduce((a, r) => a + r.you.score, 0), rivalTotal: all.reduce((a, r) => a + r.rival.score, 0), hits: tally.current.hits, clean: false });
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
  const endLine = useMemo(() => say(rival, youWin ? 'lose' : 'win', lang), [phase === 'result']); // eslint-disable-line react-hooks/exhaustive-deps
  // a won match gives puzzle pieces, once (Yazan 2026-12-03: 2 per League / Tournament win)
  const { grant } = useAlbums();
  const [drops, setDrops] = useState<Drop[]>([]);
  const granted = useRef(false);
  useEffect(() => {
    if (phase !== 'result' || !youWin || granted.current) return;
    granted.current = true;
    setDrops(grant(PIECES.rivalWin));
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- layout ----------
  // a full-screen game's score pill shares the hearts' line, so the strip moves up under it
  const stripTop = topY + (game.fullScreen ? 68 : 92) * k;
  const stripH = 64 * k;
  const areaTop = stripTop + stripH + 6 * k;
  const bottomPad = Math.max(20 * k, insets.bottom + 10 * k);
  const locked = phase !== 'play' || timeLock || fxd.cutting || !!fxd.fx;
  const boardTop = areaTop + 52 * k + 20 * k;
  const area = lv ? (
        <GameGuard game={game.id}><PlayArea
          key={`${round}-${replayed.current.has(round) ? 'r' : ''}-${restarts}`}
          k={k}
          W={W}
          top={areaTop}
          hudY={hudMidY(topY, k)}
          height={H - areaTop - bottomPad}
          level={lv}
          hearts={hearts}
          setHearts={setHearts}
          locked={locked || paused}
          paused={busy}
          boardFx={fxd.fx}
          onSolved={() => finishRound(true)}
          feed={game.timed ? feed : undefined}
          onTimeUp={game.timed ? finishTimed : undefined}
          onOutOfHearts={() => setSheet('hearts')}
          onBusy={setBoardBusy}
          onAction={(a) => {
            const cc = clock.current;
            timer.current.act(playT(), a.helper);
            if (a.kind === 'restart') timer.current.restarted();
            if (a.kind === 'wrong') { cc.mistakes += 1; cc.youBar = Math.max(0, cc.youBar - f.bar.onMistake); }
            // the bar fills only for new progress, so cutting a correct trail and drawing it again earns nothing
            if (a.kind === 'place') { cc.placed += 1; if (cc.placed > cc.best) { cc.best = cc.placed; cc.youBar = Math.min(1, cc.youBar + f.bar.onPlace); } }
            // Star Links: a correct trail that gets cut no longer counts in the chase
            if (a.kind === 'unplace') cc.placed = Math.max(0, cc.placed - 1);
          }}
        /></GameGuard>
  ) : null;

  return (
    <FxClockContext.Provider value={fxd.clock}>
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      {/* a full-screen game (Meteor Slash) plays behind the header and strip */}
      {game.fullScreen ? area : null}
      <GameHeader k={k} title={title ?? `${t('round')} ${round + 1}/${levels.length}`} hearts={game.hearts ? hearts : undefined} pill={game.fullScreen} onBack={() => { if (phase === 'play' || phase === 'intro' || phase === 'end') { setAskQuit(true); setPaused(true); } else onQuit?.(); }} onPause={() => { if (phase === 'play' || phase === 'intro') setPaused(true); }} />

      {/* you vs rival strip: faces, effect bars, your play time in the middle (it alone follows the clock) */}
      <Strip k={k} top={stripTop} h={stripH} you={you} rival={rival} clock={clock} now={gc.now} feed={feed} timed={game.timed} locked={locked} playing={phase === 'play'} onCast={youCast} />

      {lv && !game.fullScreen ? area : null}

      {phase === 'intro' ? (
        <Animated.View entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: boardTop + 60 * k, left: 0, right: 0, alignItems: 'center', zIndex: 40 }}>
          <Banner k={k} text={`${t('round')} ${round + 1}`} />
        </Animated.View>
      ) : null}
      {phase === 'end' ? (
        <Animated.View entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: boardTop + 60 * k, left: 0, right: 0, alignItems: 'center', zIndex: 40 }}>
          <Banner k={k} text={endText} />
        </Animated.View>
      ) : null}

      {fxd.stage}

      {sheet === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('heartForAd')} icon={<AdBadge k={k} />} onPress={() => setSheet('ad')} />
          <BigButton k={k} tone="cream" label={t('giveUp')} onPress={() => finishRound(false, true)} />
          <BackToGames k={k} onPress={forfeit} />
        </Sheet>
      ) : null}
      {sheet === 'lost' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{`${t('roundLost')} ${round + 1}`}</SheetTitle>
          <Text style={{ textAlign: 'center', fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownSoft }}>{t('replayEasier')}</Text>
          <BigButton k={k} tone="yellow" label={t('replayRound')} icon={<AdBadge k={k} />} onPress={() => setSheet('replayAd')} />
          <BigButton k={k} tone="cream" label={t('continue')} onPress={() => { setSheet(null); nextRound(resultsRef.current); }} />
          <BackToGames k={k} onPress={forfeit} />
        </Sheet>
      ) : null}
      {sheet === 'replayAd' ? <AdBreak k={k} onDone={(ok) => (ok ? replayRound() : setSheet('lost'))} /> : null}
      {sheet === 'ad' ? <AdBreak k={k} onDone={(ok) => { if (!ok) { setSheet('hearts'); return; } play('heart'); setHearts(1); setSheet(null); }} /> : null}

      {paused ? (
        <PauseSheet
          k={k}
          howTo={game.Tutorial}
          quitWarn
          askQuit={askQuit}
          onContinue={() => { setPaused(false); setAskQuit(false); }}
          onRestart={phase === 'play' ? restartBoard : undefined}
          onQuit={forfeit}
        />
      ) : null}
      {phase === 'chat' ? <OpeningChat k={k} W={W} H={H} rival={rival} onDone={() => setPhase('intro')} /> : null}
      {phase === 'result' ? (
        <ResultCinematic k={k} W={W} H={H} you={you} rival={rival} rounds={results} endLine={talk ? endLine : undefined} drops={drops} onContinue={finishMatch} onLeave={finishMatch} />
      ) : null}
    </View>
    </FxClockContext.Provider>
  );
}

function Banner({ k, text }: { k: number; text: string }) {
  const { titleFont, lang } = useI18n();
  return (
    <View style={{ backgroundColor: C.cream, borderRadius: 22 * k, paddingHorizontal: 26 * k, paddingVertical: 8 * k, boxShadow: `0px ${5 * k}px 0px #D9C3A0, 0px ${10 * k}px ${24 * k}px rgba(58,30,16,0.3)` }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 46 : 38) * k, color: C.brownDark }}>{text}</Text>
    </View>
  );
}

/** A side's face with its name and special-effect bar. Your chip glows and can be tapped when the bar is full. The
 * rival's face burns orange when it is hot and wobbles when it tilts (rival system: hot / tilt). */
type Clock = { you: number; youBar: number; rivalBar: number; frozenUntil: number; mood: Mood };
/** The you vs rival strip: redraws itself on each tick of the match clock (the rest of the screen does not). */
function Strip({ k, top, h, you, rival, clock, now, feed, timed, locked, playing, onCast }: { k: number; top: number; h: number; you: Rival; rival: Rival; clock: { current: Clock }; now: () => number; feed: MatchFeed; timed?: number; locked: boolean; playing: boolean; onCast: () => void }) {
  const { t, isRTL } = useI18n();
  const [, setTick] = useState(0);
  useEffect(() => feed.subscribe(() => setTick((x) => x + 1)), [feed]);
  const c = clock.current;
  const n = now();
  const frozen = n < c.frozenUntil;
  return (
    <View style={{ position: 'absolute', top, left: 16 * k, right: 16 * k, height: h, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <SideChip k={k} side={you} bar={c.youBar} ready={c.youBar >= 1 && !locked} onPress={onCast} label={t('you')} />
      <View style={{ alignItems: 'center' }}>
        {/* a timed round counts down (red in the final rush) */}
        <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 22 * k, lineHeight: 28 * k, color: timed && timed - c.you <= 10 ? '#E5484D' : C.brownDark }}>{fmtTime(timed ? Math.max(0, Math.ceil(timed - c.you)) : c.you)}</Text>
      </View>
      <SideChip k={k} side={rival} bar={c.rivalBar} end frozen={frozen} frozenMs={frozen ? c.frozenUntil - n : 0} effect={effectOf(you)} mood={playing ? (SHOT_MOOD ?? c.mood) : null} />
    </View>
  );
}

function SideChip({ k, side, bar, end, ready, onPress, label, frozen, frozenMs, effect, mood }: { k: number; side: Rival; bar: number; end?: boolean; ready?: boolean; onPress?: () => void; label?: string; frozen?: boolean; frozenMs?: number; effect?: ReturnType<typeof effectOf>; mood?: Mood }) {
  const { lang, heavyFont, isRTL } = useI18n();
  const glow = useSharedValue(0);
  const heat = useSharedValue(0);
  const tilt = useSharedValue(0);
  useEffect(() => { glow.value = ready ? withRepeat(withTiming(1, { duration: 520 }), -1, true) : withTiming(0); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    heat.value = mood === 'hot' ? withRepeat(withTiming(1, { duration: 380 }), -1, true) : withTiming(0, { duration: 300 });
    tilt.value = mood === 'tilt' ? withRepeat(withTiming(1, { duration: 260 }), -1, true) : withTiming(0.5, { duration: 200 });
  }, [mood]); // eslint-disable-line react-hooks/exhaustive-deps
  const glowSt = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 1 + glow.value * 0.12 }] }));
  const heatSt = useAnimatedStyle(() => ({ opacity: heat.value * 0.9, transform: [{ scale: 1.02 + heat.value * 0.1 }] }));
  const tiltSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${mood === 'tilt' ? (tilt.value - 0.5) * 18 : 0}deg` }] }));
  const face = 50 * k;
  const rowDir = (end ? !isRTL : isRTL) ? 'row-reverse' : 'row';
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={label ?? side.name[lang]} style={{ flexDirection: rowDir, alignItems: 'center', gap: 8 * k }}>
      <View style={{ width: face, height: face }}>
        <Animated.View style={[{ position: 'absolute', top: -5 * k, left: -5 * k, width: face + 10 * k, height: face + 10 * k, borderRadius: face, backgroundColor: '#FFD23F', boxShadow: `0px 0px ${14 * k}px #FFD23F` }, glowSt]} />
        <Animated.View style={[{ position: 'absolute', top: -5 * k, left: -5 * k, width: face + 10 * k, height: face + 10 * k, borderRadius: face, backgroundColor: '#FF7A2F', boxShadow: `0px 0px ${16 * k}px #FF5A1F` }, heatSt]} />
        <Animated.View style={[{ width: face, height: face, borderRadius: face / 2, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: `0px ${2 * k}px 0px ${C.shadow}` }, tiltSt]}>
          <Image source={FACES[side.char]} style={{ width: face * 0.92, height: face * 0.92 }} contentFit="contain" transition={0} />
        </Animated.View>
      </View>
      <View style={{ gap: 3 * k, alignItems: (end ? !isRTL : isRTL) ? 'flex-end' : 'flex-start' }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: C.brown, maxWidth: 100 * k }}>{label ?? side.name[lang]}</Text>
        <View style={{ width: 84 * k, height: 9 * k, borderRadius: 5 * k, backgroundColor: '#E8D3B6', overflow: 'hidden', alignItems: (end ? !isRTL : isRTL) ? 'flex-end' : 'flex-start' }}>
          <View style={{ width: `${Math.round(bar * 100)}%`, height: '100%', borderRadius: 5 * k, backgroundColor: bar >= 1 ? '#F0A030' : '#C9A27A' }} />
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
