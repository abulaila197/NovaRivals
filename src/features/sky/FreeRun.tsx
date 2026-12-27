import { GOAL_UNIT, RUN_PER, runXp } from '@/features/level/xp';
import { useTaughtDone } from '@/features/first/taught';
import { takeIntroLine } from '@/features/first/introLine';
import { track } from '@/features/quests/bus';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameHeader, useTopY } from '@/features/game/GameHeader';
import { useSparks } from '@/features/game/sparks';
import { AdBadge, AdBreak, BigButton, BoxSheet, Sheet, SheetTitle } from '@/features/game/ui';
import { BackToGames, leaveToGames } from '@/features/game/ui';
import { rollBox, useWallet, type BoxPrize } from '@/features/game/wallet';
import { freePieces, RUN_PIECE_MIN } from '@/features/albums/data';
import { DropsRow } from '@/features/albums/DropsRow';
import { useAlbums, type Drop } from '@/features/albums/store';
import { PauseSheet, useAutoPause, useGameClock } from '@/features/games/pause';
import { useGameProgress } from '@/features/games/progress';
import { recordSolve } from '@/features/rivals/brain';
import { cutInLine, say } from '@/features/rivals/chats';
import { effectMs, effectOf, makeRivals, type Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { OpeningChat } from '@/features/versus/Chat';
import { useRivalFx } from '@/features/versus/director';
import { LiveView, useLive } from '@/features/engine/live';
import { FxClockContext } from '@/features/rivals/fxClock';
import { SolveTimer } from '@/features/rivals/solveTime';
import { useYou } from '@/features/versus/you';
import { parseChallenge } from '@/features/social/links';
import { ChallengePill, ShareRow, useShareKit } from '@/features/social/share';
import { GAMES } from '@/features/games/registry';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { type EngineEvent } from './engine';
import { Field } from './Field';
import { SKY_FORMULA } from './formula';
import { freeRunLevel } from './levels';
import { skyProfile } from './profile';
import { HelperRow, SKY_HELPERS, SkyToast, soundOf, useSkyHelpers, useSkyHost } from './PlayArea';
import { SkyTutorial } from './Tutorial';

/** the game's own first character breaks into the first climb, this many seconds in (like level 1 of the other games) */
const FIRST_CUT_IN_S = 22;

/** Free play: an endless climb (Yazan 2026-12-02: no levels, your floor + best floor). No hearts (Yazan 2026-12-06):
 * a fall ends the climb, with one ad continue per climb (back 5 floors). The tower gets harder as you go up (tune.ts dFree). */
export function SkyFreePlay() {
  const { taught, setTaught, score: best, level } = useGameProgress('sky-tower');
  const taughtDone = useTaughtDone(setTaught);
  if (level === null) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }} />;
  if (!taught) return <SkyTutorial onDone={taughtDone} />;
  return <FreeRun best={best} />;
}

type Over = null | { kind: 'fell' } | { kind: 'ad' } | { kind: 'end' } | { kind: 'box'; prize: BoxPrize; drops: Drop[] };

function FreeRun({ best }: { best: number }) {
  const { k, W, H } = useFrame();
  const { t, isRTL, heavyFont, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const topY = useTopY(k);
  const you = useYou();
  const params = useLocalSearchParams();
  const ch = useMemo(() => { const c = parseChallenge(params); return c && c.g === 'sky-tower' && 's' in c ? c : null; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const kit = useShareKit();
  const { level: runs, advance, addScore, score: savedBest, addPts } = useGameProgress('sky-tower');
  const { goalFor, claimBox } = useWallet();
  const { grant } = useAlbums();
  // puzzle pieces this run gave (a run counts as a finish from RUN_PIECE_MIN points, so quitting at once gives nothing)
  const [drops, setDrops] = useState<Drop[]>([]);
  const [run, setRun] = useState(0);
  // a challenge plays the friend's run (same seed) every time; otherwise each run is new
  const seed = useMemo(() => (ch ? ch.s : (Date.now() ^ (run * 0x9e3779b9)) >>> 0), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  const engine = useSkyHost(() => ({ seed, opts: { kind: 'free' } }), [run]);
  // the rival system learns your speed from Free play too: the time you reached your last new floor
  const timer = useRef(new SolveTimer(SKY_FORMULA.speed));
  const lastPoint = useRef(0);
  useEffect(() => { timer.current.reset(); lastPoint.current = 0; }, [run]);
  // the floor changes many times a climb: only its own text redraws (engine/live)
  const scoreL = useLive(0);
  const score = scoreL.v;
  const [over, setOver] = useState<Over>(null);
  const continued = useRef(false);
  const [paused, setPaused] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const startBest = useRef(best);
  const helpers = useSkyHelpers(engine, (h) => timer.current.act(engine.t, h));
  // no power in Free play: powers are for rival modes only (Yazan 2026-12-03)
  useAutoPause(() => setPaused(true), !over);

  // the first climb: the game's first character (Nimbus) breaks in with its effect and one line, then leaves
  const firstRun = (runs ?? 0) === 0 && run === 0;
  const caster = useMemo<Rival | null>(() => (firstRun ? makeRivals(1, { first: you.char !== 'nimbus' ? 'nimbus' : undefined, not: [you.char], usedNames: [you.name.en, you.name.ar] })[0] : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [talk, setTalk] = useState<string | null>(null);
  const gc = useGameClock(paused || !!over);
  // the cut-in, then the effect, on the UI thread; a pause holds them where they are (director.tsx)
  const fxd = useRivalFx(k, [caster ? { side: caster, fromEnd: true } : null], paused || !!over);
  const cast = fxd.cutting;
  const fx = fxd.fx;
  // a run that ends stops any cut-in or effect where it is, so nothing carries on into the next run (Yazan 2026-12-08)
  useEffect(() => { if (over) { fxd.clear(); setTalk(null); } }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const cutDone = useRef(false);
  useEffect(() => {
    if (!caster) return;
    gc.after(FIRST_CUT_IN_S * 1000, () => {
      if (cutDone.current) return;
      cutDone.current = true;
      const ms = effectMs(caster, you);
      fxd.cast({ side: caster, fromEnd: true }, say(caster, 'taunt', lang), { id: effectOf(caster), ms }, { onFx: () => setTalk(takeIntroLine() ? t('introLine') : cutInLine('sky-tower', caster, lang, 0)) });
    });
    return () => gc.clear();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // a run is saved once, whichever way it ends (fall, clock, Run over, Quit)
  const ended = useRef(false);
  const endRun = () => {
    if (ended.current) return;
    ended.current = true;
    const final = engine.best;
    // a climb of at least 20 floors over 15 s teaches (not when the Jetpack was used, or a long idle is capped)
    const learn = timer.current.learnable(lastPoint.current);
    if (learn !== null && final >= 20 && lastPoint.current >= 15) {
      const lv = freeRunLevel(engine.seed, final);
      recordSolve({ id: 'sky-tower', formula: SKY_FORMULA }, learn, skyProfile(lv));
    }
    if (final > savedBest) addScore(final - savedBest);
    // a new best run gets its own jingle (Yazan 2026-12-14 sounds)
    if (final > savedBest && savedBest > 0) play('newBest');
    advance();
    setDrops(final >= RUN_PIECE_MIN ? grant(freePieces()) : []);
    track({ t: 'free', game: 'sky-tower', xp: runXp(final, RUN_PER['sky-tower']) });
    if (ch && final > ch.p) track({ t: 'chWin' });
    const total = addPts(final);
    if (goalFor('sky-tower', total.before, total.after, GOAL_UNIT['sky-tower'])) { const prize = rollBox(SKY_HELPERS); setOver({ kind: 'box', prize, drops: grant(prize.pieces) }); return; }
    setOver({ kind: 'end' });
  };
  const onEvents = (ev: EngineEvent[]) => {
    helpers.seen(ev);
    soundOf(ev);
    for (const e of ev) {
      if (e.type === 'floor') { scoreL.set(e.best); lastPoint.current = engine.t; timer.current.act(engine.t); }
      else if (e.type === 'fall') {
        if (continued.current) endRun(); else setOver({ kind: 'fell' });
      }
    }
  };
  // a new run is a new game: it costs Sparks (Yazan 2026-12-03)
  const { pay } = useSparks();
  const again = () => pay(() => {
    ended.current = false;
    continued.current = false;
    scoreL.set(0);
    startBest.current = Math.max(startBest.current, engine.best);
    setOver(null);
    setRun((r) => r + 1);
  });

  /**
   * Quit in the pause sheet ends the run like Run over does: score, best and rewards are saved, then the end sheet
   * (Yazan 2026-12-27: leaving used to lose the run without a word). A run with no points yet just leaves.
   */
  const quitRun = () => {
    if (!over && engine.best <= 0) { leaveToGames(); return; }
    setPaused(false);
    setAskQuit(false);
    if (!over || over.kind === 'fell') endRun();
  };
  /** Restart in the pause sheet: a run with points is saved first (its end sheet has Play again), then a new one starts */
  const restartRun = () => { if (engine.best > 0) quitRun(); else { setPaused(false); again(); } };

  const running = !paused && !over && !helpers.busy && !cast && !talk;
  // a rival effect locks your helpers and power (it changes the climb itself)
  const canUse = running && !fx;
  const zoneTop = topY + 58 * k;
  const bottomPad = Math.max(20 * k, insets.bottom + 10 * k);
  const helpH = 72 * k;
  const bestNow = Math.max(startBest.current, score);
  const newBest = score > startBest.current && startBest.current > 0;

  return (
    <FxClockContext.Provider value={fxd.clock}>
    <View style={s.root}>
      <Field
        host={engine}
        W={W}
        H={H}
        oy={zoneTop}
        k={k}
        char={you.char}
        running={running}
        canSteer={running}
        fx={fx}
        onEvents={onEvents}
      >
        {/* your floor and best, top left */}
        <View pointerEvents="none" style={{ position: 'absolute', top: zoneTop + 2 * k, [isRTL ? 'right' : 'left']: 18 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <LiveView live={scoreL}>{(sc) => (
            <>
              <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 40 * k, lineHeight: 46 * k, color: '#FFFFFF', textShadowColor: 'rgba(58,30,16,0.85)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 4 * k }}>{sc.toLocaleString('en-US')}</Text>
              <Text style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 18) * k, color: '#FFFFFF', textShadowColor: 'rgba(58,30,16,0.8)', textShadowOffset: { width: 0, height: 1 * k }, textShadowRadius: 3 * k }}>{`${t('best')} ${Math.max(startBest.current, sc).toLocaleString('en-US')}`}</Text>
            </>
          )}</LiveView>
        </View>
        <SkyToast k={k} W={W} y={zoneTop + 64 * k} toast={helpers.toast} />
        <HelperRow k={k} y={H - bottomPad - helpH} h={helpH} isRTL={isRTL} counts={helpers.wallet.helpers} label={(h) => t(h)} onPress={(h) => { if (canUse) helpers.press(h); else if (fx) helpers.say(t('skyPowerWait')); }} />
        {helpers.sheetEl(k)}
      </Field>
      <GameHeader k={k} title={t('skyTower')} onBack={() => { if (over) { if (over.kind === 'fell') endRun(); else if (over.kind === 'end') leaveToGames(); return; } setAskQuit(true); setPaused(true); }} onPause={() => { if (!over) setPaused(true); }} />

      {fxd.stage}
      {talk && caster ? <OpeningChat force={talk === t('introLine')} k={k} W={W} H={H} rival={caster} say={talk} onDone={() => setTalk(null)} /> : null}

      {over?.kind === 'fell' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('skyFellTitle')}</SheetTitle>
          <Text style={{ textAlign: 'center', fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownSoft }}>{t('skyOneMore')}</Text>
          <BigButton k={k} tone="yellow" label={t('skyKeepClimbing')} icon={<AdBadge k={k} />} onPress={() => setOver({ kind: 'ad' })} />
          <BigButton k={k} tone="cream" label={t('msRunOver')} onPress={endRun} />
        </Sheet>
      ) : null}
      {/* one ad continue per climb: on from 5 floors back (the engine already put you there) */}
      {over?.kind === 'ad' ? <AdBreak k={k} onDone={(ok) => { if (!ok) { setOver({ kind: 'fell' }); return; } continued.current = true; play('heart'); helpers.say(t('skyFell')); setOver(null); }} /> : null}
      {over?.kind === 'end' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{ch ? (score > ch.p ? t('chWin') : t('chLoseScore').replace('{name}', ch.name)) : newBest ? t('msNewBest') : t('msRunOver')}</SheetTitle>
          <Animated.View entering={appear()} style={{ alignItems: 'center' }}>
            <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 54 * k, lineHeight: 62 * k, color: newBest ? '#E08A1E' : C.brownDark }}>{score.toLocaleString('en-US')}</Text>
            <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownSoft }}>{`${t('best')} ${bestNow.toLocaleString('en-US')}`}</Text>
          </Animated.View>
          <DropsRow k={k} drops={drops} />
          <BigButton k={k} label={t('playAgain')} onPress={again} />
          <ShareRow
            k={k}
            onShare={() => kit.shareCard({ game: GAMES['sky-tower'], line: t('best') + ' ' + bestNow.toLocaleString('en-US'), big: score.toLocaleString('en-US') })}
            onChallenge={() => kit.shareChallenge({ g: 'sky-tower', name: kit.you.name[lang], s: seed, p: score }, GAMES['sky-tower'])}
          />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {over?.kind === 'box' ? <BoxSheet k={k} prize={over.prize} drops={over.drops} more={SKY_HELPERS} onCollect={() => { claimBox(over.prize); setOver({ kind: 'end' }); }} /> : null}
      {ch && !over ? <ChallengePill k={k} y={topY + 60 * k} text={t('chTargetScore').replace('{name}', ch.name).replace('{score}', ch.p.toLocaleString('en-US'))} /> : null}
      {kit.host}
      {paused ? <PauseSheet k={k} howTo={SkyTutorial} askQuit={askQuit} onContinue={() => { setPaused(false); setAskQuit(false); }} onRestart={restartRun} onQuit={quitRun} /> : null}
    </View>
    </FxClockContext.Provider>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
