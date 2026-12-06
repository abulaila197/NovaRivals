import { track } from '@/features/quests/bus';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { useSparks } from '@/features/game/sparks';
import { AdBadge, AdBreak, BigButton, BoxSheet, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import { BackToGames } from '@/features/game/ui';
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
import { CutIn, OpeningChat } from '@/features/versus/Chat';
import { SolveTimer } from '@/features/rivals/solveTime';
import { useYou } from '@/features/versus/you';
import { parseChallenge } from '@/features/social/links';
import { ChallengePill, ShareRow, useShareKit } from '@/features/social/share';
import { GAMES } from '@/features/games/registry';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { bladeOf } from './blades';
import { Engine, type EngineEvent } from './engine';
import { Field } from './Field';
import { SLASH_FORMULA } from './formula';
import { freeRunLevel } from './levels';
import { slashProfile } from './profile';
import { HelperRow, SLASH_HELPERS, SlashHud, soundOf, useSlashHelpers } from './PlayArea';
import { Script } from './script';
import { SlashTutorial } from './Tutorial';

const BACKDROP = require('../../../assets/images/backdrop.webp');
/** the game's own first character breaks into the first run, this many seconds in (like level 1 of the other games) */
const FIRST_CUT_IN_S = 24;

/** Free play: an endless run (Yazan 2026-12-02: no levels, score + best score; a mine costs 1 of 3 hearts; out of
 * hearts, one ad continue per run). The run gets harder as it goes (tune.ts dFree). */
export function SlashFreePlay() {
  const { taught, setTaught, score: best, level } = useGameProgress('meteor-slash');
  if (level === null) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }} />;
  if (!taught) return <SlashTutorial onDone={setTaught} />;
  return <FreeRun best={best} />;
}

type Over = null | { kind: 'out' } | { kind: 'ad' } | { kind: 'end' } | { kind: 'box'; prize: BoxPrize; drops: Drop[] };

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
  const { level: runs, advance, addScore, score: savedBest } = useGameProgress('meteor-slash');
  const { countGame, claimBox } = useWallet();
  const { grant } = useAlbums();
  // puzzle pieces this run gave (a run counts as a finish from RUN_PIECE_MIN points, so quitting at once gives nothing)
  const [drops, setDrops] = useState<Drop[]>([]);
  const [run, setRun] = useState(0);
  // a challenge plays the friend's run (same seed) every time; otherwise each run is new
  const seed = useMemo(() => (ch ? ch.s : (Date.now() ^ (run * 0x9e3779b9)) >>> 0), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  const engine = useMemo(() => new Engine(new Script(seed, { kind: 'free' }), W, H, k, seed), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  // the rival system learns your speed from Free play too: the time of your last point on this run's own meteors
  const timer = useRef(new SolveTimer(SLASH_FORMULA.speed));
  const lastPoint = useRef(0);
  useEffect(() => { timer.current.reset(); lastPoint.current = 0; }, [run]);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const heartsRef = useRef(HEARTS);
  const [over, setOver] = useState<Over>(null);
  const continued = useRef(false);
  const [paused, setPaused] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const startBest = useRef(best);
  const snd = useRef({ cut: 0 });
  const helpers = useSlashHelpers(engine, (h) => timer.current.act(engine.rt, h));
  useAutoPause(() => setPaused(true), !over);

  // the first run: the game's first character (Ember) breaks in with its effect and one line, then leaves
  const firstRun = (runs ?? 0) === 0 && run === 0;
  const caster = useMemo<Rival | null>(() => (firstRun ? makeRivals(1, { first: you.char !== 'ember' ? 'ember' : undefined, not: [you.char], usedNames: [you.name.en, you.name.ar] })[0] : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [cast, setCast] = useState<{ at: number; line: string } | null>(null);
  const [fx, setFx] = useState<{ at: number; ms: number; end: number } | null>(null);
  const [talk, setTalk] = useState<string | null>(null);
  const gc = useGameClock(paused || !!over);
  const cutDone = useRef(false);
  useEffect(() => {
    if (!caster) return;
    gc.after(FIRST_CUT_IN_S * 1000, () => {
      if (cutDone.current) return;
      cutDone.current = true;
      const ms = effectMs(caster, you);
      setCast({ at: Date.now(), line: say(caster, 'taunt', lang) });
      gc.after(1500, () => { setCast(null); setFx({ at: Date.now(), ms, end: gc.now() + ms }); });
      gc.after(1500 + ms, () => { setFx(null); setTalk(cutInLine('meteor-slash', caster, lang, 0)); });
    });
    return () => gc.clear();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // back from a pause: the effect plays on for the time it had left
  useEffect(() => { if (!paused) setFx((x) => (x ? { ...x, at: Date.now(), ms: Math.max(300, x.end - gc.now()) } : x)); }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  const endRun = () => {
    const final = engine.score;
    // a run of at least 20 points over 20 s teaches (not when Blast was used, or a long idle is capped)
    const learn = timer.current.learnable(lastPoint.current);
    if (learn !== null && final >= 20 && lastPoint.current >= 20) {
      const lv = freeRunLevel(engine.script.seed, final, lastPoint.current);
      recordSolve({ id: 'meteor-slash', formula: SLASH_FORMULA }, learn, slashProfile(lv));
    }
    if (final > savedBest) addScore(final - savedBest);
    advance();
    setDrops(final >= RUN_PIECE_MIN ? grant(freePieces()) : []);
    track({ t: 'free', game: 'meteor-slash' });
    if (countGame('meteor-slash')) { const prize = rollBox(SLASH_HELPERS); setOver({ kind: 'box', prize, drops: grant(prize.pieces) }); return; }
    setOver({ kind: 'end' });
  };
  const onEvents = (ev: EngineEvent[]) => {
    soundOf(ev, snd.current);
    for (const e of ev) {
      if (e.type === 'score') { setScore(e.total); lastPoint.current = engine.rt; timer.current.act(engine.rt); }
      else if (e.type === 'heart') { const h = Math.min(HEARTS, heartsRef.current + 1); heartsRef.current = h; setHearts(h); }
      else if (e.type === 'blocked') helpers.setShield(false);
      else if (e.type === 'mine') {
        const h = Math.max(0, heartsRef.current - 1);
        heartsRef.current = h;
        setHearts(h);
        if (h <= 0) { if (continued.current) endRun(); else setOver({ kind: 'out' }); }
      }
    }
  };
  // a new run is a new game: it costs Sparks (Yazan 2026-12-03)
  const { pay } = useSparks();
  const again = () => pay(() => {
    continued.current = false;
    heartsRef.current = HEARTS;
    setHearts(HEARTS);
    setScore(0);
    startBest.current = Math.max(startBest.current, engine.score);
    helpers.setShield(false);
    setOver(null);
    setRun((r) => r + 1);
  });

  const running = !paused && !over && !helpers.sheet && !cast && !talk;
  // rival effects never stop your blade, except Argo's freeze
  const canCut = running && !(fx && caster && effectOf(caster) === 'freeze');
  const zoneTop = topY + 58 * k;
  const bottomPad = Math.max(20 * k, insets.bottom + 10 * k);
  const helpH = 66 * k;
  const bestNow = Math.max(startBest.current, score);
  const newBest = score > startBest.current && startBest.current > 0;

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <Field
        key={run}
        engine={engine}
        W={W}
        H={H}
        oy={zoneTop}
        k={k}
        blade={blade}
        running={running}
        canCut={canCut}
        fx={caster && fx ? { id: effectOf(caster), ms: fx.ms, at: fx.at } : null}
        onEvents={onEvents}
      >
        {/* score and best, top left */}
        <View pointerEvents="none" style={{ position: 'absolute', top: zoneTop + 2 * k, [isRTL ? 'right' : 'left']: 18 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 40 * k, lineHeight: 46 * k, color: C.brownDark, textShadowColor: 'rgba(255,248,236,0.9)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 3 * k }}>{score.toLocaleString('en-US')}</Text>
          <Text style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 18) * k, color: C.brownSoft }}>{`${t('best')} ${bestNow.toLocaleString('en-US')}`}</Text>
        </View>
        <SlashHud k={k} W={W} y={zoneTop + 2 * k} toast={helpers.toast} shield={helpers.shield} />
        <HelperRow k={k} y={H - bottomPad - helpH} h={helpH} isRTL={isRTL} counts={helpers.wallet.helpers} label={(h) => t(h)} onPress={(h) => { if (canCut) helpers.press(h); }} />
        {helpers.sheetEl(k)}
      </Field>
      <GameHeader k={k} title={t('meteorSlash')} hearts={hearts} onBack={() => { setAskQuit(true); setPaused(true); }} onPause={() => { if (!over) setPaused(true); }} />

      {cast && caster ? <CutIn key={cast.at} k={k} W={W} side={caster} fromEnd line={cast.line} y={zoneTop + 110 * k} /> : null}
      {talk && caster ? <OpeningChat k={k} W={W} H={H} rival={caster} say={talk} y={zoneTop + 110 * k} onDone={() => setTalk(null)} /> : null}

      {over?.kind === 'out' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('msKeepGoing')} icon={<AdBadge k={k} />} onPress={() => setOver({ kind: 'ad' })} />
          <BigButton k={k} tone="cream" label={t('msRunOver')} onPress={endRun} />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {/* one ad continue per run: all 3 hearts back */}
      {over?.kind === 'ad' ? <AdBreak k={k} onDone={(ok) => { if (!ok) { setOver({ kind: 'out' }); return; } continued.current = true; play('heart'); heartsRef.current = HEARTS; setHearts(HEARTS); setOver(null); }} /> : null}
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
            onShare={() => kit.shareCard({ game: GAMES['meteor-slash'], line: t('best') + ' ' + bestNow.toLocaleString('en-US'), big: score.toLocaleString('en-US') })}
            onChallenge={() => kit.shareChallenge({ g: 'meteor-slash', name: kit.you.name[lang], s: seed, p: score }, GAMES['meteor-slash'])}
          />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {over?.kind === 'box' ? <BoxSheet k={k} prize={over.prize} drops={over.drops} onCollect={() => { claimBox(over.prize); setOver({ kind: 'end' }); }} /> : null}
      {ch && !over ? <ChallengePill k={k} y={topY + 60 * k} text={t('chTargetScore').replace('{name}', ch.name).replace('{score}', ch.p.toLocaleString('en-US'))} /> : null}
      {kit.host}
      {paused ? <PauseSheet k={k} howTo={SlashTutorial} askQuit={askQuit} onContinue={() => { setPaused(false); setAskQuit(false); }} onRestart={() => { setPaused(false); again(); }} onQuit={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
