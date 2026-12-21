import { loadGameSounds } from '@/features/sound';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FACES } from '@/features/characters/faces';
import { GameHeader, HEARTS, hudMidY, useTopY } from '@/features/game/GameHeader';
import { AdBadge, AdBreak, BigButton, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import { BackToGames } from '@/features/game/ui';
import { useAppActive } from '@/features/games/playClock';
import { PauseSheet, useAutoPause } from '@/features/games/pause';
import type { BaseLevel, GameDef } from '@/features/games/types';
import { say } from '@/features/rivals/chats';
import { coopHelpEvery, coopLimit } from '@/features/rivals/brain';
import { makeRivals, type Rival } from '@/features/rivals/rival';
import { buzz, play } from '@/features/sound';
import { fmtTime } from '@/features/versus/art';
import { Bubble, OpeningChat, useChatOn } from '@/features/versus/Chat';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { HARD_BY_COOP_GAME } from './pool';
import { setModes, useModes, type CoopRun } from './store';
import { PIECES } from '@/features/albums/data';
import { DropsRow } from '@/features/albums/DropsRow';
import { useAlbums, type Drop } from '@/features/albums/store';
import { track } from '@/features/quests/bus';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Co-op (was Race): you and a teammate against the clock, 5 games in a row, boards growing and the clock getting
 * tighter (Yazan 2026-11-27). The teammate does one correct piece (a face, a trail) every few seconds (stronger
 * characters help more often). Sizes, clear chances and help timing come from the game's own formula. Clear all 5 to finish; the run's score goes on the Co-op
 * leaderboard. The game's first character is your teammate in your first Co-op.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function CoopScreen({ game }: { game: GameDef<any> }) {
  const [modes, ok] = useModes(game.id);
  // the game's own sounds are read while the Co-op page is up (sound/index.ts)
  useEffect(() => { loadGameSounds(game.id); }, [game.id]);
  const you = useYou();
  const mate = useMemo<Rival>(() => makeRivals(1, { not: [you.char], usedNames: [you.name.en, you.name.ar], first: modes.firsts.coop ? undefined : game.firstChar })[0], [ok]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ok) return <View style={s.root} />;
  return <CoopRunView key={mate.char} game={game} you={you} mate={mate} board={modes.coopBoard} />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CoopRunView({ game: def, you, mate, board }: { game: GameDef<any>; you: Rival; mate: Rival; board: CoopRun[] }) {
  const SIZES = def.formula.coop.sizes;
  const PlayArea = def.PlayArea;
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, isRTL } = useI18n();
  const topY = useTopY(k);
  const [phase, setPhase] = useState<'hello' | 'play' | 'between' | 'over'>('hello');
  const { grant } = useAlbums();
  const [drops, setDrops] = useState<Drop[]>([]);
  const [game, setGame] = useState(0);
  const phaseRef = useRef<string>('hello');
  const [hearts, setHearts] = useState(HEARTS);
  const [score, setScore] = useState(0);
  const levels: BaseLevel[] = useMemo(() => SIZES.map((n, i) => def.boardOfSize(n, i * 31 + Math.random() * 999, HARD_BY_COOP_GAME[Math.min(i, HARD_BY_COOP_GAME.length - 1)])), []); // eslint-disable-line react-hooks/exhaustive-deps
  const helpEvery = coopHelpEvery(def, mate);
  // rival system: each countdown is set from your speed so a normal team clears the run about 60% of the time
  const limitFor = (i: number) => coopLimit(def, def.profile(levels[i]), def.pieces(levels[i]), helpEvery, def.formula.coop.clear[i]);
  // the countdown lives in a ref; only the strip (CoopStrip) redraws each second, never the board (Yazan 2026-12-07)
  const leftRef = useRef(limitFor(0));
  const ticks = useRef(new Set<() => void>());
  const tick = () => ticks.current.forEach((f) => f());
  const [assist, setAssist] = useState(0);
  const [sheet, setSheet] = useState<null | 'hearts' | 'ad'>(null);
  // paused = the pause sheet (Yazan 2026-12-02); boardBusy = a sheet of the board itself (helper ad, stuck)
  const [paused, setPaused] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const [boardBusy, setBoardBusy] = useState(false);
  const [restarts, setRestarts] = useState(0);
  const [cleared, setCleared] = useState(0);
  const helpClock = useRef(0);
  const [hello] = useState(() => say(mate, 'team', lang));
  const [bye] = useState(() => say(mate, 'teamEnd', lang));
  const busy = paused || boardBusy || !!sheet;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const appActive = useAppActive();
  useAutoPause(() => setPaused(true), phase === 'play');

  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      // the countdown stops while the app is in the background
      if (busyRef.current || !appActive.current) return;
      leftRef.current -= 1;
      helpClock.current += 1;
      if (helpClock.current >= helpEvery) { helpClock.current = 0; setAssist((a) => a + 1); }
      tick();
      if (leftRef.current <= 0) endRun(false);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, game]); // eslint-disable-line react-hooks/exhaustive-deps

  const endRun = (all: boolean) => {
    if (phaseRef.current === 'over') return;
    phaseRef.current = 'over';
    setPhase('over');
    track({ t: 'coop', game: def.id, clear: all });
    // clearing every game is the Co-op win: puzzle pieces (Yazan 2026-12-03: 2 per rival-mode win)
    if (all) setDrops(grant(PIECES.rivalWin));
    play(all ? 'win' : 'wrong');
    buzz(all ? 'success' : 'error');
  };
  const onSolved = () => {
    const gained = 1000 + leftRef.current * 10;
    setScore((x) => x + gained);
    setCleared((c) => c + 1);
    if (game + 1 >= SIZES.length) { setTimeout(() => endRun(true), 700); return; }
    setPhase('between');
    setTimeout(() => {
      setGame((g) => g + 1);
      leftRef.current = limitFor(game + 1);
      setHearts(HEARTS);
      helpClock.current = 0;
      tick();
      phaseRef.current = 'play';
      setPhase('play');
    }, 1400);
  };

  // run over: save to the Co-op leaderboard (with the other teams already on it)
  const [savedBoard, setSavedBoard] = useState<CoopRun[] | null>(null);
  useEffect(() => {
    if (phase !== 'over') return;
    const mine: CoopRun = { team: `${you.name.en} + ${mate.name.en}`, teamAr: `${you.name.ar} + ${mate.name.ar}`, char: mate.char, score, mine: true };
    const base = board.length ? board.map((r) => ({ ...r, mine: false })) : seedBoard([you.name.en, you.name.ar, mate.name.en, mate.name.ar]);
    const next = [...base, mine].sort((a, b) => b.score - a.score).slice(0, 12);
    setSavedBoard(next);
    setModes(def.id, (m) => ({ ...m, coopBoard: next, firsts: { ...m.firsts, coop: true } }));
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const lv = levels[game];
  // a full-screen game's score pill shares the hearts' line, so the strip moves up under it
  const stripTop = topY + (def.fullScreen ? 68 : 92) * k;
  const areaTop = stripTop + 70 * k;
  const bottomPad = Math.max(20 * k, insets.bottom + 10 * k);
  const area = lv && phase !== 'hello' ? (
        <PlayArea
          key={`${game}-${restarts}`}
          k={k}
          W={W}
          top={areaTop}
          hudY={hudMidY(topY, k)}
          height={H - areaTop - bottomPad}
          level={lv}
          hearts={hearts}
          setHearts={setHearts}
          locked={phase !== 'play' || paused}
          paused={busy}
          assistTick={assist}
          mate={mate.char}
          onSolved={onSolved}
          onOutOfHearts={() => setSheet('hearts')}
          onBusy={setBoardBusy}
        />
  ) : null;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      {/* a full-screen game (Meteor Slash) plays behind the header and strip */}
      {def.fullScreen ? area : null}
      <GameHeader k={k} title={`${t('game')} ${game + 1}/${SIZES.length}`} hearts={def.hearts ? hearts : undefined} pill={def.fullScreen} onBack={() => { if (phase === 'play') { setAskQuit(true); setPaused(true); } else router.canGoBack() ? router.back() : router.replace('/'); }} onPause={() => { if (phase === 'play') setPaused(true); }} />
      <CoopStrip k={k} top={stripTop} rtl={isRTL} ticks={ticks.current} left={leftRef} help={helpClock} helpEvery={helpEvery}>
        {(progress) => (
          <>
            <MateChip k={k} side={you} label={t('you')} />
            {progress.clock}
            <MateChip k={k} side={mate} end label={mate.name[lang]} progress={progress.help} />
          </>
        )}
      </CoopStrip>
      {!def.fullScreen ? area : null}
      {phase === 'between' ? (
        <Animated.View entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: H * 0.42, left: 0, right: 0, alignItems: 'center', zIndex: 40 }}>
          <View style={{ backgroundColor: C.cream, borderRadius: 22 * k, paddingHorizontal: 26 * k, paddingVertical: 8 * k, boxShadow: `0px ${5 * k}px 0px #D9C3A0` }}>
            <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 30 * k, lineHeight: 38 * k, color: C.brownDark }}>{t('cleared')}</Text>
          </View>
        </Animated.View>
      ) : null}
      {sheet === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('heartForAd')} icon={<AdBadge k={k} />} onPress={() => setSheet('ad')} />
          <BigButton k={k} tone="cream" label={t('giveUp')} onPress={() => { setSheet(null); endRun(false); }} />
          <BackToGames k={k} onPress={() => { setSheet(null); endRun(false); }} />
        </Sheet>
      ) : null}
      {sheet === 'ad' ? <AdBreak k={k} onDone={(ok) => { if (!ok) { setSheet('hearts'); return; } play('heart'); setHearts(1); setSheet(null); }} /> : null}
      {paused ? (
        <PauseSheet
          k={k}
          howTo={def.Tutorial}
          quitWarn
          askQuit={askQuit}
          onContinue={() => { setPaused(false); setAskQuit(false); }}
          // the board starts over, the countdown keeps running from where it is
          onRestart={() => { setRestarts((r) => r + 1); setPaused(false); }}
          // Quit or back outside free play is a loss (Yazan 2026-12-02): the run ends here
          onQuit={() => { setPaused(false); setSheet(null); endRun(false); }}
        />
      ) : null}
      {phase === 'hello' ? <OpeningChat k={k} W={W} H={H} rival={mate} say={hello} onDone={() => { phaseRef.current = 'play'; setPhase('play'); }} /> : null}
      {phase === 'over' && savedBoard ? <CoopEnd k={k} W={W} H={H} games={SIZES.length} mate={mate} line={bye} score={score} cleared={cleared} board={savedBoard} drops={drops} /> : null}
    </View>
  );
}

function MateChip({ k, side, end, label, progress }: { k: number; side: Rival; end?: boolean; label: string; progress?: number }) {
  const { heavyFont, lang, isRTL } = useI18n();
  const face = 50 * k;
  const flip = end ? !isRTL : isRTL;
  return (
    <View style={{ flexDirection: flip ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 * k }}>
      <View style={{ width: face, height: face, borderRadius: face / 2, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${2 * k}px 0px ${C.shadow}` }}>
        <Image source={FACES[side.char]} style={{ width: face * 0.92, height: face * 0.92 }} contentFit="contain" transition={0} />
      </View>
      <View style={{ gap: 3 * k, alignItems: flip ? 'flex-end' : 'flex-start' }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: C.brown, maxWidth: 100 * k }}>{label}</Text>
        {progress === undefined ? null : (
          <View style={{ width: 84 * k, height: 9 * k, borderRadius: 5 * k, backgroundColor: '#E8D3B6', overflow: 'hidden', alignItems: flip ? 'flex-end' : 'flex-start' }}>
            <View style={{ width: `${Math.round(Math.min(1, progress) * 100)}%`, height: '100%', backgroundColor: '#76B761', borderRadius: 5 * k }} />
          </View>
        )}
      </View>
    </View>
  );
}

function CoopEnd({ k, W, H, games, mate, line, score, cleared, board, drops }: { k: number; W: number; H: number; games: number; mate: Rival; line: string; score: number; cleared: number; board: CoopRun[]; drops: Drop[] }) {
  const { t, lang, titleFont, heavyFont, isRTL } = useI18n();
  const chatOn = useChatOn();
  const insets = useSafeAreaInsets();
  const rowH = 40 * k;
  const mineAt = board.findIndex((r) => r.mine);
  const shown = board.slice(0, 8);
  return (
    <Animated.View entering={appear()} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(58,30,16,0.72)', alignItems: 'center', paddingTop: Math.max(40 * k, insets.top + 20 * k), paddingHorizontal: 20 * k, gap: 12 * k, zIndex: 90 }}>
      <Animated.Text maxFontSizeMultiplier={1} entering={appear()} style={{ fontFamily: titleFont, fontSize: 34 * k, lineHeight: (lang === 'ar' ? 52 : 42) * k, color: '#FFD23F' }}>{cleared >= games ? t('cleared') : t('timeUp')}</Animated.Text>
      <Text style={{ fontFamily: heavyFont, fontSize: 18 * k, color: '#FFF8EC' }}>{`${t('teamScore')}: ${score}`}</Text>
      {chatOn ? (
        <Animated.View entering={appear(300)} style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, alignSelf: 'stretch' }}>
          <Image source={FACES[mate.char]} style={{ width: 56 * k, height: 56 * k }} contentFit="contain" />
          <View style={{ flex: 1 }}><Bubble k={k} text={line} name={mate.name[lang]} tail="none" maxW={W - 110 * k} /></View>
        </Animated.View>
      ) : null}
      <Text style={{ fontFamily: titleFont, fontSize: 20 * k, lineHeight: (lang === 'ar' ? 34 : 26) * k, color: '#FFF8EC', marginTop: 4 * k }}>{t('leaderboard')}</Text>
      <View style={{ alignSelf: 'stretch', height: shown.length * (rowH + 5 * k) }}>
        {shown.map((r, i) => <CoopRow key={`${r.team}-${i}`} k={k} i={i} h={rowH} r={r} fromBottom={!!r.mine && mineAt < 8} isRTL={isRTL} />)}
      </View>
      <View style={{ alignSelf: 'stretch', marginTop: 'auto', marginBottom: Math.max(24 * k, insets.bottom + 14 * k), gap: 12 * k }}>
        <DropsRow k={k} drops={drops} dark />
        <BigButton k={k} tone="yellow" label={t('continue')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
    </Animated.View>
  );
}

function CoopRow({ k, i, h, r, fromBottom, isRTL }: { k: number; i: number; h: number; r: CoopRun; fromBottom: boolean; isRTL: boolean }) {
  const { heavyFont, lang } = useI18n();
  const y = useSharedValue(fromBottom ? 8 * (h + 5 * k) : i * (h + 5 * k));
  useEffect(() => { if (fromBottom) y.value = withDelay(600, withTiming(i * (h + 5 * k), { duration: 800, easing: Easing.inOut(Easing.cubic) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], zIndex: fromBottom ? 5 : 1 }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, height: h, borderRadius: 12 * k, backgroundColor: r.mine ? '#FFE7A8' : C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 10 * k, gap: 8 * k }, st]}>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 17 * k, width: 22 * k, textAlign: 'center', color: C.brownSoft }}>{i + 1}</Text>
      <Image source={FACES[r.char as keyof typeof FACES]} style={{ width: 30 * k, height: 30 * k }} contentFit="contain" />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{lang === 'ar' ? r.teamAr ?? r.team : r.team}</Text>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 17 * k, color: C.brownDark }}>{r.score}</Text>
    </Animated.View>
  );
}

/** Other teams already on the Co-op leaderboard the first time it opens. */
function seedBoard(usedNames: string[]): CoopRun[] {
  const teams = makeRivals(14, { usedNames });
  const out: CoopRun[] = [];
  for (let i = 0; i + 1 < teams.length; i += 2) {
    out.push({ team: `${teams[i].name.en} + ${teams[i + 1].name.en}`, teamAr: `${teams[i].name.ar} + ${teams[i + 1].name.ar}`, char: teams[i].char, score: 1800 + Math.round(Math.random() * 4200) });
  }
  return out;
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });

/** The Co-op strip: you, the countdown, your teammate's help bar. It alone redraws each second (the board does not). */
function CoopStrip({ k, top, rtl, ticks, left, help, helpEvery, children }: {
  k: number; top: number; rtl: boolean; ticks: Set<() => void>; left: { current: number }; help: { current: number }; helpEvery: number;
  children: (p: { clock: React.ReactNode; help: number }) => React.ReactNode;
}) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((v) => v + 1);
    ticks.add(f);
    return () => { ticks.delete(f); };
  }, [ticks]);
  const urgent = left.current <= 10;
  const clock = (
    <View style={{ alignItems: 'center', backgroundColor: urgent ? '#E8454F' : C.cream, borderRadius: 18 * k, paddingHorizontal: 16 * k, paddingVertical: 2 * k, boxShadow: `0px ${2 * k}px 0px ${C.shadow}` }}>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 28 * k, lineHeight: 36 * k, color: urgent ? '#FFFFFF' : C.brownDark }}>{fmtTime(Math.max(0, left.current))}</Text>
    </View>
  );
  return (
    <View style={{ position: 'absolute', top, left: 16 * k, right: 16 * k, height: 64 * k, flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {children({ clock, help: help.current / helpEvery })}
    </View>
  );
}
