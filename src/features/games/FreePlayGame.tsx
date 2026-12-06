import { track } from '@/features/quests/bus';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { usePlayer } from '@/features/characters/store';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { AdBadge, AdBreak, BigButton, BoxSheet, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import { BackToGames } from '@/features/game/ui';
import { rollBox, useWallet, type BoxPrize } from '@/features/game/wallet';
import { useSparks } from '@/features/game/sparks';
import { freePieces } from '@/features/albums/data';
import { DropsRow } from '@/features/albums/DropsRow';
import { useAlbums, type Drop } from '@/features/albums/store';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { useFrame } from '@/theme/scale';
import { cutInLine, say } from '@/features/rivals/chats';
import { effectMs, effectOf, makeRivals, type Rival } from '@/features/rivals/rival';
import { CutIn, OpeningChat, WarmArt } from '@/features/versus/Chat';
import { useYou } from '@/features/versus/you';
import { recordSolve } from '@/features/rivals/brain';
import { SolveTimer } from '@/features/rivals/solveTime';
import { clockText } from '@/features/social/links';
import { ShareRow, useShareKit } from '@/features/social/share';
import { PauseSheet, useAutoPause, useGameClock } from './pause';
import { rankAfterLoss, rankAfterWin, roundScore, useGameProgress } from './progress';
import { RankPill } from './RankPill';
import type { BaseLevel, GameDef } from './types';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/** About 1 level in 100 gets a rival drop-in (spread out, not on a fixed beat). */
function dropIn(l: number) {
  let x = Math.imul(l ^ 0x5bd1e995, 0x27d4eb2d) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 0x2c1b3c6d) >>> 0;
  x = (x ^ (x >>> 12)) >>> 0;
  return x % 100 === 7;
}

type Overlay = null | { kind: 'rankDrop' } | { kind: 'hearts' } | { kind: 'ad' } | { kind: 'win' } | { kind: 'box'; prize: BoxPrize; drops: Drop[] };

/**
 * A game's free play: one board after another, forever (500 boards, then they come back turned and recoloured).
 * No rivals, only a rare cut-in. The same screen for every game; the game gives its board, rules and How to play.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function FreePlayGame({ game }: { game: GameDef<any> }) {
  const { level, advance, rank, setRank, addScore, taught, setTaught } = useGameProgress(game.id);
  if (level === null) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }} />;
  // How to play shows the first time the game is opened, before level 1 (Yazan 2026-11-28)
  const Tutorial = game.Tutorial;
  if (!taught) return <Tutorial onDone={setTaught} />;
  return <FreeGame key={game.id} game={game} level={level} advance={advance} rank={rank} setRank={setRank} addScore={addScore} />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function FreeGame({ game, level, advance, rank, setRank, addScore }: { game: GameDef<any>; level: number; advance: () => void; rank: number; setRank: (r: number) => void; addScore: (pts: number) => void }) {
  const PlayArea = game.PlayArea;
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { countGame, claimBox } = useWallet();
  const { grant } = useAlbums();
  // puzzle pieces this win gave (shown on the win sheet)
  const [drops, setDrops] = useState<Drop[]>([]);
  const lv: BaseLevel = useMemo(() => game.getLevel(level), [level]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hearts, setHearts] = useState(HEARTS);
  const [attempt, setAttempt] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const boxDue = useRef(false);
  // play time stops while paused or in the background (game clock); the brain learns from the clean time (SolveTimer)
  const [paused, setPaused] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const gc = useGameClock(paused);
  const playStart = useRef(0);
  const clock = useRef({ now: () => (gc.now() - playStart.current) / 1000, reset: () => { playStart.current = gc.now(); } }).current;
  const timer = useRef(new SolveTimer(game.formula.speed));
  const [rankMove, setRankMove] = useState<{ from: number; to: number } | null>(null);
  const topY = useTopY(k);
  const you = useYou();
  const { lang } = useI18n();
  // after the first game a rival only drops in now and then: about 1 level in 100 (Yazan 2026-11-28). Free play has
  // no race: halfway through, the rival cuts in, plays its effect, says one line and leaves, like level 1.
  const ambush = useMemo<Rival | null>(() => (level > 0 && dropIn(level) ? makeRivals(1, { not: [you.char], usedNames: [you.name.en, you.name.ar] })[0] : null), [level]); // eslint-disable-line react-hooks/exhaustive-deps
  // Level 1 before the player has a character (Yazan 2026-11-28, Moon Camp = the app's first game): halfway through,
  // the game's first character jumps in with its effect, then tells the player to finish 5 levels to open League,
  // Tournament and Co-op. Solving it gives Bibo. In any other game, level 1 has the game's own first character cut in
  // the same way, with a line from its own list.
  const { player } = usePlayer();
  const intro = game.id === 'moon-camp' && level === 0 && !player.firstGame;
  const firstMeet = level === 0 && !intro;
  const introRival = useMemo<Rival | null>(() => (intro || firstMeet ? makeRivals(1, { first: intro || you.char !== game.firstChar ? game.firstChar : undefined, not: intro ? ['bibo'] : [you.char], usedNames: [you.name.en, you.name.ar] })[0] : null), [intro, firstMeet]); // eslint-disable-line react-hooks/exhaustive-deps
  const placed = useRef(0);
  const introFired = useRef(false);
  const [introTalk, setIntroTalk] = useState(false);
  const caster = ambush ?? introRival;
  // the line it says after its effect: level 1 tells you what opens after 5 levels; later cut-ins pick from the
  // character's own list for what happened before (cutInLine)
  const [talkLine, setTalkLine] = useState('');
  const fireIntro = () => {
    if (!caster || introFired.current) return;
    introFired.current = true;
    // a short beat after the halfway face, so it does not look automatic (Yazan 2026-11-28)
    gc.after(1000, () => { if (!solvedRef.current) cutIn(); });
  };
  const cutIn = () => {
    if (!caster) return;
    const ms = effectMs(caster, you);
    setTalkLine(intro ? t('introLine') : cutInLine(game.id, caster, lang, level));
    setCast({ at: Date.now(), line: say(caster, 'taunt', lang) });
    // on game time: a pause in the middle holds the effect with the time it has left
    gc.after(1500, () => { setCast(null); setFx({ at: Date.now(), ms, end: gc.now() + ms }); });
    gc.after(1500 + ms, () => { setFx(null); if (!solvedRef.current) setIntroTalk(true); });
  };
  const [cast, setCast] = useState<{ at: number; line: string } | null>(null);
  const [fx, setFx] = useState<{ at: number; ms: number; end: number } | null>(null);
  // back from a pause: the effect plays on for exactly the time it had left
  useEffect(() => {
    if (!paused) setFx((x) => (x ? { ...x, at: Date.now(), ms: Math.max(300, x.end - gc.now()) } : x));
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps
  const solvedRef = useRef(false);
  const lastSecs = useRef(0);
  const kit = useShareKit();
  useAutoPause(() => setPaused(true), !solvedRef.current && !overlay);
  useEffect(() => { solvedRef.current = false; placed.current = 0; introFired.current = false; gc.clear(); clock.reset(); timer.current.reset(); }, [level]);
  const areaTop = topY + 96 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);

  // a new board, or the same board again after every heart is lost, is a new game: it costs Sparks (Yazan 2026-12-03)
  const { pay } = useSparks();
  const restart = () => pay(() => {
    // starting over after losing every heart costs a little rank
    const to = rankAfterLoss(rank);
    setRankMove({ from: rank, to });
    setRank(to);
    setHearts(HEARTS);
    setAttempt((a) => a + 1);
    clock.reset();
    timer.current.reset();
    timer.current.restarted();
    setOverlay({ kind: 'rankDrop' });
  });
  /** Pause > Restart: the board from the start, no rank cost; the clock starts again and this board teaches nothing. */
  const restartFromPause = () => {
    gc.clear();
    setCast(null);
    setFx(null);
    setIntroTalk(false);
    placed.current = 0;
    setHearts(HEARTS);
    setAttempt((a) => a + 1);
    clock.reset();
    timer.current.reset();
    timer.current.restarted();
    setPaused(false);
  };
  const next = () => pay(() => { setHearts(HEARTS); setOverlay(null); advance(); });
  const goNext = () => {
    if (boxDue.current) { boxDue.current = false; const prize = rollBox(game.helpers); setOverlay({ kind: 'box', prize, drops: grant(prize.pieces) }); return; }
    next();
  };

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <GameHeader k={k} title={`${t('level')} ${lv.number}`} hearts={game.hearts ? hearts : undefined} onBack={() => { setAskQuit(true); setPaused(true); }} onPause={() => { if (!solvedRef.current) setPaused(true); }} />
      <PlayArea
        key={`${level}-${attempt}`}
        noPower
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={lv}
        hearts={hearts}
        setHearts={setHearts}
        locked={paused || !!overlay || !!cast || !!fx || introTalk}
        boardFx={caster && fx ? { id: effectOf(caster), ms: fx.ms, at: fx.at } : null}
        onSolved={({ mistakes, bonus }) => {
          const secs = clock.now();
          lastSecs.current = secs;
          const par = game.par(lv);
          const to = rankAfterWin(rank, lv.n, secs, mistakes, par);
          // the rival system learns your speed in this game from free play too (not on boards a rival broke into)
          const learn = timer.current.learnable(secs);
          if (!caster && learn !== null) recordSolve(game, learn, game.profile(lv));
          addScore(roundScore(secs, par, mistakes, true) + (bonus ?? 0));
          setRankMove({ from: rank, to });
          setRank(to);
          solvedRef.current = true; setCast(null); setFx(null); setIntroTalk(false);
          // level 1 of the first open: Bibo joins you (name it), then Moon Camp goes on at level 2
          if (intro) { setTimeout(() => { advance(); router.replace('/first'); }, 900); return; }
          track({ t: 'free', game: game.id }); boxDue.current = countGame(game.id); setDrops(grant(freePieces())); setTimeout(() => setOverlay({ kind: 'win' }), 650); }}
        onAction={(a) => {
          timer.current.act(clock.now(), a.helper);
          if (a.kind === 'restart') timer.current.restarted();
          if (a.kind === 'unplace') placed.current = Math.max(0, placed.current - 1);
          if (a.kind !== 'place') return;
          placed.current += 1;
          if (caster && placed.current >= Math.ceil(game.pieces(lv) / 2)) fireIntro();
        }}
        onOutOfHearts={() => setOverlay({ kind: 'hearts' })}
      />
      <WarmArt k={k} sides={[caster]} />
      {cast && caster ? <CutIn key={cast.at} k={k} W={W} side={caster} fromEnd line={cast.line} /> : null}
      {introTalk && caster ? <OpeningChat force={intro} k={k} W={W} H={H} rival={caster} say={talkLine} onDone={() => setIntroTalk(false)} /> : null}
      {overlay?.kind === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('heartForAd')} icon={<AdBadge k={k} />} onPress={() => setOverlay({ kind: 'ad' })} />
          <BigButton k={k} tone="cream" label={t('restart')} onPress={restart} />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'rankDrop' && rankMove ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('restart')}</SheetTitle>
          <RankPill k={k} rank={rankMove.to} from={rankMove.from} />
          <BigButton k={k} label={t('go')} onPress={() => setOverlay(null)} />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'ad' ? <AdBreak k={k} onDone={(ok) => { if (!ok) { setOverlay({ kind: 'hearts' }); return; } play('heart'); setHearts(1); setOverlay(null); }} /> : null}
      {overlay?.kind === 'win' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t(game.doneKey)}</SheetTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 * k }}>
            {lv.faces.map((f: CharId, i: number) => (
              <Animated.View key={f} entering={appear(80 + i * 70)}>
                <Image source={FACES[f]} style={{ width: 44 * k, height: 44 * k }} contentFit="contain" />
              </Animated.View>
            ))}
          </View>
          {rankMove ? <RankPill k={k} rank={rankMove.to} from={rankMove.from} /> : null}
          <DropsRow k={k} drops={drops} />
          <BigButton k={k} label={t('next')} onPress={goNext} />
          <ShareRow
            k={k}
            onShare={() => kit.shareCard({ game, line: t('shareLevel').replace('{n}', String(lv.number)), big: clockText(lastSecs.current) })}
            onChallenge={() => kit.shareChallenge({ g: game.id, name: kit.you.name[lang], l: level, t: lastSecs.current }, game)}
          />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {paused ? <PauseSheet k={k} howTo={game.Tutorial} askQuit={askQuit} onContinue={() => { setPaused(false); setAskQuit(false); }} onRestart={restartFromPause} onQuit={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
      {kit.host}
      {overlay?.kind === 'box' ? <BoxSheet k={k} prize={overlay.prize} drops={overlay.drops} onCollect={() => { claimBox(overlay.prize); next(); }} /> : null}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
