import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, SlideInRight, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CHAR_BY_ID } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { AdBadge, AdStub, BigButton, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import type { Level } from '@/features/moon/levels';
import { PlayArea } from '@/features/moon/PlayArea';
import { CHATS, fill, pick } from '@/features/rivals/chats';
import { FIRST_CHAR, makeRivals, type Rival } from '@/features/rivals/rival';
import { buzz, play } from '@/features/sound';
import { artOf, fmtTime } from '@/features/versus/art';
import { Bubble } from '@/features/versus/Chat';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { boardOfSize } from './pool';
import { setModes, useModes, type CoopRun } from './store';

const BACKDROP = require('../../../assets/images/backdrop.webp');
/** 5 games, boards growing and the clock shrinking (Yazan 2026-11-27). */
const SIZES = [5, 6, 7, 8, 9];
const SHRINK = [1, 0.9, 0.8, 0.72, 0.65];
const limitFor = (n: number, i: number) => Math.round((n * n * 2.2 + 20) * SHRINK[i]);

/**
 * Co-op (was Race): you and a teammate against the clock, 5 games in a row. The teammate places a correct face every
 * few seconds (stronger characters help more often). Clear all 5 to finish; the run's score goes on the Co-op
 * leaderboard. The game's first character is your teammate in your first Co-op.
 */
export function CoopScreen() {
  const [modes, ok] = useModes();
  const you = useYou();
  const mate = useMemo<Rival>(() => makeRivals(1, { not: [you.char], usedNames: [you.name.en, you.name.ar], first: modes.firsts.coop ? undefined : FIRST_CHAR })[0], [ok]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ok) return <View style={s.root} />;
  return <CoopRunView key={mate.char} you={you} mate={mate} board={modes.coopBoard} />;
}

function CoopRunView({ you, mate, board }: { you: Rival; mate: Rival; board: CoopRun[] }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, isRTL } = useI18n();
  const topY = useTopY(k);
  const [phase, setPhase] = useState<'hello' | 'play' | 'between' | 'over'>('hello');
  const [game, setGame] = useState(0);
  const phaseRef = useRef<string>('hello');
  const [hearts, setHearts] = useState(HEARTS);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(limitFor(SIZES[0], 0));
  const leftRef = useRef(left);
  const [assist, setAssist] = useState(0);
  const [sheet, setSheet] = useState<null | 'hearts' | 'ad'>(null);
  const [paused, setPaused] = useState(false);
  const [cleared, setCleared] = useState(0);
  const levels: Level[] = useMemo(() => SIZES.map((n, i) => boardOfSize(n, i * 31 + Math.random() * 999)), []);
  const helpEvery = 16 - CHAR_BY_ID[mate.char].stars * 1.5;
  const helpClock = useRef(0);
  const [hello] = useState(() => fill(pick(CHATS[mate.char].team), lang, mate));
  const [bye] = useState(() => fill(pick(CHATS[mate.char].teamEnd), lang, mate));
  const busy = paused || !!sheet;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      if (busyRef.current) return;
      leftRef.current -= 1;
      setLeft(leftRef.current);
      if (leftRef.current <= 0) { endRun(false); return; }
      helpClock.current += 1;
      if (helpClock.current >= helpEvery) { helpClock.current = 0; setAssist((a) => a + 1); }
    }, 1000);
    return () => clearInterval(id);
  }, [phase, game]); // eslint-disable-line react-hooks/exhaustive-deps

  const endRun = (all: boolean) => {
    if (phaseRef.current === 'over') return;
    phaseRef.current = 'over';
    setPhase('over');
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
      leftRef.current = limitFor(SIZES[game + 1], game + 1);
      setLeft(leftRef.current);
      setHearts(HEARTS);
      helpClock.current = 0;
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
    setModes((m) => ({ ...m, coopBoard: next, firsts: { ...m.firsts, coop: true } }));
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const lv = levels[game];
  const stripTop = topY + 92 * k;
  const areaTop = stripTop + 70 * k;
  const bottomPad = Math.max(20 * k, insets.bottom + 10 * k);
  const urgent = left <= 10;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <GameHeader k={k} title={`${t('game')} ${game + 1}/${SIZES.length}`} hearts={hearts} onSettings={setPaused} />
      <View style={{ position: 'absolute', top: stripTop, left: 16 * k, right: 16 * k, height: 64 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <MateChip k={k} side={you} label={t('you')} />
        <View style={{ alignItems: 'center', backgroundColor: urgent ? '#E8454F' : C.cream, borderRadius: 18 * k, paddingHorizontal: 16 * k, paddingVertical: 2 * k, boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }}>
          <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 28 * k, lineHeight: 36 * k, color: urgent ? '#FFFFFF' : C.brownDark }}>{fmtTime(left)}</Text>
        </View>
        <MateChip k={k} side={mate} end label={mate.name[lang]} progress={helpClock.current / helpEvery} />
      </View>
      {lv && phase !== 'hello' ? (
        <PlayArea
          key={game}
          k={k}
          W={W}
          top={areaTop}
          height={H - areaTop - bottomPad}
          level={lv}
          hearts={hearts}
          setHearts={setHearts}
          locked={phase !== 'play'}
          assistTick={assist}
          onSolved={onSolved}
          onOutOfHearts={() => setSheet('hearts')}
          onBusy={setPaused}
        />
      ) : null}
      {phase === 'between' ? (
        <Animated.View entering={ZoomIn.springify().damping(10)} exiting={FadeOut} pointerEvents="none" style={{ position: 'absolute', top: H * 0.42, left: 0, right: 0, alignItems: 'center', zIndex: 40 }}>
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
        </Sheet>
      ) : null}
      {sheet === 'ad' ? <AdStub k={k} onDone={() => { play('heart'); setHearts(1); setSheet(null); }} /> : null}
      {phase === 'hello' ? <TeamChat k={k} W={W} H={H} mate={mate} line={hello} onGo={() => { phaseRef.current = 'play'; setPhase('play'); }} /> : null}
      {phase === 'over' && savedBoard ? <CoopEnd k={k} W={W} H={H} mate={mate} line={bye} score={score} cleared={cleared} board={savedBoard} /> : null}
    </View>
  );
}

function MateChip({ k, side, end, label, progress }: { k: number; side: Rival; end?: boolean; label: string; progress?: number }) {
  const { heavyFont, lang, isRTL } = useI18n();
  const face = 50 * k;
  const flip = end ? !isRTL : isRTL;
  return (
    <View style={{ flexDirection: flip ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 * k }}>
      <View style={{ width: face, height: face, borderRadius: face / 2, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }}>
        <Image source={FACES[side.char]} style={{ width: face * 0.92, height: face * 0.92 }} contentFit="contain" transition={0} />
      </View>
      <View style={{ gap: 3 * k, alignItems: flip ? 'flex-end' : 'flex-start' }}>
        <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: C.brown, maxWidth: 100 * k }}>{label}</Text>
        {progress === undefined ? null : (
          <View style={{ width: 84 * k, height: 9 * k, borderRadius: 5 * k, backgroundColor: '#E8D3B6', overflow: 'hidden', alignItems: flip ? 'flex-end' : 'flex-start' }}>
            <View style={{ width: `${Math.round(Math.min(1, progress) * 100)}%`, height: '100%', backgroundColor: '#76B761', borderRadius: 5 * k }} />
          </View>
        )}
      </View>
    </View>
  );
}

/** Co-op opening chat: the teammate jumps in with its team line. */
function TeamChat({ k, W, H, mate, line, onGo }: { k: number; W: number; H: number; mate: Rival; line: string; onGo: () => void }) {
  const { t, lang, isRTL } = useI18n();
  const art = artOf(mate);
  const h = Math.min(H * 0.32, 250 * k);
  const w = (art.w / art.h) * h;
  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.55)', zIndex: 80 }}>
      <Animated.View entering={SlideInRight.springify().damping(15)} style={{ position: 'absolute', bottom: H * 0.2, [isRTL ? 'left' : 'right']: -w * 0.05, width: w, height: h }}>
        <Image source={art.src} style={{ width: w, height: h }} contentFit="contain" transition={0} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(300)} style={{ position: 'absolute', top: H * 0.16, left: 20 * k, right: 20 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <Bubble k={k} text={line} name={mate.name[lang]} tail="end" maxW={W * 0.72} />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(700)} style={{ position: 'absolute', bottom: Math.max(28 * k, H * 0.06), left: 24 * k, right: 24 * k }}>
        <BigButton k={k} label={t('go')} onPress={onGo} />
      </Animated.View>
    </Animated.View>
  );
}

function CoopEnd({ k, W, H, mate, line, score, cleared, board }: { k: number; W: number; H: number; mate: Rival; line: string; score: number; cleared: number; board: CoopRun[] }) {
  const { t, lang, titleFont, heavyFont, isRTL } = useI18n();
  const insets = useSafeAreaInsets();
  const rowH = 40 * k;
  const mineAt = board.findIndex((r) => r.mine);
  const shown = board.slice(0, 8);
  return (
    <Animated.View entering={FadeIn} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(58,30,16,0.72)', alignItems: 'center', paddingTop: Math.max(40 * k, insets.top + 20 * k), paddingHorizontal: 20 * k, gap: 12 * k, zIndex: 90 }}>
      <Animated.Text entering={ZoomIn.springify().damping(8)} style={{ fontFamily: titleFont, fontSize: 34 * k, lineHeight: (lang === 'ar' ? 52 : 42) * k, color: '#FFD23F' }}>{cleared >= SIZES.length ? t('cleared') : t('timeUp')}</Animated.Text>
      <Text style={{ fontFamily: heavyFont, fontSize: 18 * k, color: '#FFF8EC' }}>{`${t('teamScore')}: ${score}`}</Text>
      <Animated.View entering={FadeInDown.delay(300)} style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, alignSelf: 'stretch' }}>
        <Image source={FACES[mate.char]} style={{ width: 56 * k, height: 56 * k }} contentFit="contain" />
        <View style={{ flex: 1 }}><Bubble k={k} text={line} name={mate.name[lang]} tail="none" maxW={W - 110 * k} /></View>
      </Animated.View>
      <Text style={{ fontFamily: titleFont, fontSize: 20 * k, lineHeight: (lang === 'ar' ? 34 : 26) * k, color: '#FFF8EC', marginTop: 4 * k }}>{t('leaderboard')}</Text>
      <View style={{ alignSelf: 'stretch', height: shown.length * (rowH + 5 * k) }}>
        {shown.map((r, i) => <CoopRow key={`${r.team}-${i}`} k={k} i={i} h={rowH} r={r} fromBottom={!!r.mine && mineAt < 8} isRTL={isRTL} />)}
      </View>
      <View style={{ alignSelf: 'stretch', marginTop: 'auto', marginBottom: Math.max(24 * k, insets.bottom + 14 * k) }}>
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
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{lang === 'ar' ? r.teamAr ?? r.team : r.team}</Text>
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
