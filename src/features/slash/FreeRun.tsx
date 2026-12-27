import { GOAL_UNIT, RUN_PER, runXp } from '@/features/level/xp';
import { useTaughtDone } from '@/features/first/taught';
import { takeIntroLine } from '@/features/first/introLine';
import { track } from '@/features/quests/bus';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameHeader, hudMidY, useTopY } from '@/features/game/GameHeader';
import { useSparks } from '@/features/game/sparks';
import { AdBadge, AdBreak, BigButton, BoxSheet, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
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
import { bladeOf } from './blades';
import { type EngineEvent } from './engine';
import { SlashHost } from './host';
import { Field } from './Field';
import { SLASH_FORMULA } from './formula';
import { freeRunLevel } from './levels';
import { slashProfile } from './profile';
import { HelperRow, SLASH_HELPERS, SlashHud, soundOf, useSlashHelpers } from './PlayArea';
import { SlashTutorial } from './Tutorial';
import { HEARTS, RUN_S } from './tune';
import { fmtTime } from '@/features/versus/art';

const BACKDROP = require('../../../assets/images/backdrop.webp');
/** the game's own first character breaks into the first run, this many seconds in (like level 1 of the other games) */
const FIRST_CUT_IN_S = 24;

/** Free play: a 90 s run with 3 hearts (Yazan 2026-12-13: no levels, score + best score; a mine takes a heart, the
 * heart comet gives one back, no hearts left ends the run; the last 15 s are the final rush). It gets harder as it goes. */
export function SlashFreePlay() {
  const { taught, setTaught, score: best, level } = useGameProgress('meteor-slash');
  const taughtDone = useTaughtDone(setTaught);
  if (level === null) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }} />;
  if (!taught) return <SlashTutorial onDone={taughtDone} />;
  return <FreeRun best={best} />;
}

type Over = null | { kind: 'end' } | { kind: 'box'; prize: BoxPrize; drops: Drop[] } | { kind: 'hearts' } | { kind: 'ad' };

function FreeRun({ best }: { best: number }) {
  const { k, W, H } = useFrame();
  const { t, isRTL, heavyFont, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const topY = useTopY(k);
  const you = useYou();
  const params = useLocalSearchParams();
  const ch = useMemo(() => { const c = parseChallenge(params); return c && c.g === 'meteor-slash' && 's' in c ? c : null; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const kit = useShareKit();
  const blade = useMemo(() => bladeOf(you.char), [you.char]);
  const { level: runs, advance, addScore, score: savedBest, addPts } = useGameProgress('meteor-slash');
  const { goalFor, claimBox } = useWallet();
  const { grant } = useAlbums();
  // puzzle pieces this run gave (a run counts as a finish from RUN_PIECE_MIN points, so quitting at once gives nothing)
  const [drops, setDrops] = useState<Drop[]>([]);
  const [run, setRun] = useState(0);
  // a challenge plays the friend's run (same seed) every time; otherwise each run is new
  const seed = useMemo(() => (ch ? ch.s : (Date.now() ^ (run * 0x9e3779b9)) >>> 0), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  const engine = useMemo(() => new SlashHost({ seed, mode: { kind: 'free' }, secs: RUN_S, hearts: true }), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  // the rival system learns your speed from Free play too: the time of your last point on this run's own meteors
  const timer = useRef(new SolveTimer(SLASH_FORMULA.speed));
  const lastPoint = useRef(0);
  useEffect(() => { timer.current.reset(); lastPoint.current = 0; }, [run]);
  // score and clock change many times a run: only their own text redraws (engine/live)
  const scoreL = useLive(0);
  const score = scoreL.v;
  const heartsL = useLive(HEARTS);
  // the run ended on hearts, not on the clock (the end sheet says so)
  const [outOfHearts, setOutOfHearts] = useState(false);
  const [over, setOver] = useState<Over>(null);
  // the clock on screen (whole seconds left; the engine keeps the real one, so pauses hold it)
  const leftL = useLive(RUN_S);
  useEffect(() => {
    const id = setInterval(() => leftL.set(Math.ceil(engine.timeLeft)), 200);
    return () => clearInterval(id);
  }, [engine]);
  const [paused, setPaused] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const startBest = useRef(best);
  const snd = useRef({ cut: 0 });
  const helpers = useSlashHelpers(engine, (h) => timer.current.act(engine.rt, h));
  useAutoPause(() => setPaused(true), !over);

  // the first run: the game's first character (Ember) breaks in with its effect and one line, then leaves
  const firstRun = (runs ?? 0) === 0 && run === 0;
  const caster = useMemo<Rival | null>(() => (firstRun ? makeRivals(1, { first: you.char !== 'ember' ? 'ember' : undefined, not: [you.char], usedNames: [you.name.en, you.name.ar] })[0] : null), []); // eslint-disable-line react-hooks/exhaustive-deps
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
      fxd.cast({ side: caster, fromEnd: true }, say(caster, 'taunt', lang), { id: effectOf(caster), ms }, { onFx: () => setTalk(takeIntroLine() ? t('introLine') : cutInLine('meteor-slash', caster, lang, 0)) });
    });
    return () => gc.clear();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // a run is saved once, whichever way it ends (fall, clock, Run over, Quit)
  const ended = useRef(false);
  const endRun = () => {
    if (ended.current) return;
    ended.current = true;
    const final = engine.score;
    // a run of at least 20 points over 20 s teaches (not when Blast was used, or a long idle is capped)
    const learn = timer.current.learnable(lastPoint.current);
    if (learn !== null && final >= 20 && lastPoint.current >= 20) {
      const lv = freeRunLevel(engine.seed, final, lastPoint.current);
      recordSolve({ id: 'meteor-slash', formula: SLASH_FORMULA }, learn, slashProfile(lv));
    }
    if (final > savedBest) addScore(final - savedBest);
    // a new best run gets its own jingle (Yazan 2026-12-14 sounds)
    if (final > savedBest && savedBest > 0) play('newBest');
    advance();
    setDrops(final >= RUN_PIECE_MIN ? grant(freePieces()) : []);
    track({ t: 'free', game: 'meteor-slash', xp: runXp(final, RUN_PER['meteor-slash']) });
    if (ch && final > ch.p) track({ t: 'chWin' });
    const total = addPts(final);
    if (goalFor('meteor-slash', total.before, total.after, GOAL_UNIT['meteor-slash'])) { const prize = rollBox(SLASH_HELPERS); setOver({ kind: 'box', prize, drops: grant(prize.pieces) }); return; }
    setOver({ kind: 'end' });
  };
  const onEvents = (ev: EngineEvent[]) => {
    helpers.seen(ev);
    soundOf(ev, snd.current);
    for (const e of ev) {
      if (e.type === 'score') { scoreL.set(e.total); lastPoint.current = engine.rt; timer.current.act(engine.rt); }
      else if (e.type === 'blocked') helpers.setShield(false);
      else if (e.type === 'hearts') heartsL.set(e.n);
      else if (e.type === 'timeup' && !overRef.current) { overRef.current = true; setOutOfHearts(false); play('win'); endRun(); }
      // out of hearts: once per run, an ad brings all 3 back (Yazan 2026-12-20); after that the run ends
      else if (e.type === 'out' && !overRef.current) {
        overRef.current = true;
        play('roundLose');
        if (!continued.current) setOver({ kind: 'hearts' });
        else { setOutOfHearts(true); endRun(); }
      }
    }
  };
  // a new run is a new game: it costs Sparks (Yazan 2026-12-03)
  const { pay } = useSparks();
  const overRef = useRef(false);
  /** the run's one ad continue was used */
  const continued = useRef(false);
  const again = () => pay(() => {
    ended.current = false;
    overRef.current = false;
    continued.current = false;
    leftL.set(RUN_S);
    scoreL.set(0);
    heartsL.set(HEARTS);
    startBest.current = Math.max(startBest.current, engine.score);
    helpers.setShield(false);
    setOver(null);
    setRun((r) => r + 1);
  });

  /**
   * Quit in the pause sheet ends the run like Run over does: score, best and rewards are saved, then the end sheet
   * (Yazan 2026-12-27: leaving used to lose the run without a word). A run with no points yet just leaves.
   */
  const quitRun = () => {
    if (!over && engine.score <= 0) { leaveToGames(); return; }
    setPaused(false);
    setAskQuit(false);
    if (!over || over.kind === 'hearts') { overRef.current = true; endRun(); }
  };
  /** Restart in the pause sheet: a run with points is saved first (its end sheet has Play again), then a new one starts */
  const restartRun = () => { if (engine.score > 0) quitRun(); else { setPaused(false); again(); } };

  const running = !paused && !over && !helpers.busy && !cast && !talk;
  // rival effects never stop your blade, except Argo's freeze
  const canCut = running && !(fx && caster && effectOf(caster) === 'freeze');
  const zoneTop = topY + 58 * k;
  const bottomPad = Math.max(20 * k, insets.bottom + 10 * k);
  const helpH = 66 * k;
  const bestNow = Math.max(startBest.current, score);
  const newBest = score > startBest.current && startBest.current > 0;

  return (
    <FxClockContext.Provider value={fxd.clock}>
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <Field
        host={engine}
        W={W}
        H={H}
        oy={zoneTop}
        k={k}
        blade={blade}
        running={running}
        canCut={canCut}
        fx={fx}
        onEvents={onEvents}
      >
        {/* score and best, top left */}
        <View pointerEvents="none" style={{ position: 'absolute', top: zoneTop + 2 * k, [isRTL ? 'right' : 'left']: 18 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <LiveView live={scoreL}>{(sc) => (
            <>
              <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 40 * k, lineHeight: 46 * k, color: C.brownDark, textShadowColor: 'rgba(255,248,236,0.9)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 3 * k }}>{sc.toLocaleString('en-US')}</Text>
              <Text style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 18) * k, color: C.brownSoft }}>{`${t('best')} ${Math.max(startBest.current, sc).toLocaleString('en-US')}`}</Text>
            </>
          )}</LiveView>
        </View>
        {/* the run's clock on the header's hearts line, red in the final rush */}
        <View pointerEvents="none" style={{ position: 'absolute', top: hudMidY(topY, k) - 16 * k, left: 0, right: 0, alignItems: 'center' }}>
          <LiveView live={leftL}>{(left) => <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 26 * k, lineHeight: 32 * k, color: left <= 10 ? '#E5484D' : C.brownDark }}>{fmtTime(left)}</Text>}</LiveView>
        </View>
        <SlashHud k={k} W={W} y={zoneTop + 2 * k} toast={helpers.toast} shield={helpers.shield} hearts={heartsL} />
        <HelperRow k={k} y={H - bottomPad - helpH} h={helpH} isRTL={isRTL} counts={helpers.wallet.helpers} label={(h) => t(h)} onPress={(h) => { if (canCut) helpers.press(h); }} />
        {helpers.sheetEl(k)}
      </Field>
      <GameHeader k={k} title={t('meteorSlash')} onBack={() => { if (over) { if (over.kind === 'hearts') { setOutOfHearts(true); endRun(); } else if (over.kind === 'end') leaveToGames(); return; } setAskQuit(true); setPaused(true); }} onPause={() => { if (!over) setPaused(true); }} />

      {fxd.stage}
      {talk && caster ? <OpeningChat force={talk === t('introLine')} k={k} W={W} H={H} rival={caster} say={talk} onDone={() => setTalk(null)} /> : null}

      {over?.kind === 'end' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{ch ? (score > ch.p ? t('chWin') : t('chLoseScore').replace('{name}', ch.name)) : newBest ? t('msNewBest') : outOfHearts ? t('msNoHearts') : t('msRunOver')}</SheetTitle>
          <Animated.View entering={appear()} style={{ alignItems: 'center' }}>
            <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 54 * k, lineHeight: 62 * k, color: newBest ? '#E08A1E' : C.brownDark }}>{score.toLocaleString('en-US')}</Text>
            <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownSoft }}>{`${t('best')} ${bestNow.toLocaleString('en-US')}`}</Text>
          </Animated.View>
          <DropsRow k={k} drops={drops} />
          <BigButton k={k} label={t('playAgain')} onPress={again} />
          <ShareRow
            k={k}
            onShare={() => kit.shareCard({ game: GAMES['meteor-slash'], line: t('best') + ' ' + bestNow.toLocaleString('en-US'), big: score.toLocaleString('en-US') })}
            onChallenge={() => kit.shareChallenge({ g: 'meteor-slash', name: kit.you.name[lang], s: seed, p: score }, GAMES['meteor-slash'])}
          />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {over?.kind === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>{[0, 1, 2].map((i) => <HeartIcon key={i} k={k} on={false} size={34} />)}</View>
          <Text style={{ textAlign: 'center', fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownSoft }}>{t('msRefillLine')}</Text>
          <BigButton k={k} tone="yellow" label={t('msRefill')} icon={<AdBadge k={k} />} onPress={() => setOver({ kind: 'ad' })} />
          <BigButton k={k} tone="cream" label={t('msRunOver')} onPress={() => { setOutOfHearts(true); endRun(); }} />
        </Sheet>
      ) : null}
      {over?.kind === 'ad' ? (
        <AdBreak k={k} onDone={(ok) => {
          if (!ok) { setOver({ kind: 'hearts' }); return; }
          continued.current = true;
          overRef.current = false;
          engine.exec((e) => { 'worklet'; e.refill(); });
          heartsL.set(HEARTS);
          play('heart');
          setOver(null);
        }} />
      ) : null}
      {over?.kind === 'box' ? <BoxSheet k={k} prize={over.prize} drops={over.drops} more={SLASH_HELPERS} onCollect={() => { claimBox(over.prize); setOver({ kind: 'end' }); }} /> : null}
      {ch && !over ? <ChallengePill k={k} y={topY + 60 * k} text={t('chTargetScore').replace('{name}', ch.name).replace('{score}', ch.p.toLocaleString('en-US'))} /> : null}
      {kit.host}
      {paused ? <PauseSheet k={k} howTo={SlashTutorial} askQuit={askQuit} onContinue={() => { setPaused(false); setAskQuit(false); }} onRestart={restartRun} onQuit={quitRun} /> : null}
    </View>
    </FxClockContext.Provider>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
