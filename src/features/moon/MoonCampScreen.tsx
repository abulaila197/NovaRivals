import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FACES } from '@/features/characters/faces';
import { usePlayer } from '@/features/characters/store';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { AdBadge, AdStub, BigButton, BoxSheet, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import { rollBox, useWallet, type BoxPrize } from '@/features/game/wallet';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { useFrame } from '@/theme/scale';
import { CHATS, fill, pick } from '@/features/rivals/chats';
import { EffectOverlay } from '@/features/rivals/effects';
import { barSeconds, effectMs, effectOf, FIRST_CHAR, makeRivals, roundScore, type Rival } from '@/features/rivals/rival';
import { Bubble, CutIn, OpeningChat } from '@/features/versus/Chat';
import { useYou } from '@/features/versus/you';
import { getLevel } from './levels';
import { PlayArea } from './PlayArea';
import { boardProfile } from './profile';
import { recordSolve } from '@/features/rivals/brain';
import { rankAfterLoss, rankAfterWin, useMoonProgress } from './progress';
import { RankPill } from './RankPill';
import { MoonTutorial } from './Tutorial';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/** About 1 level in 100 gets a rival drop-in (spread out, not on a fixed beat). */
function dropIn(l: number) {
  let x = Math.imul(l ^ 0x5bd1e995, 0x27d4eb2d) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 0x2c1b3c6d) >>> 0;
  x = (x ^ (x >>> 12)) >>> 0;
  return x % 100 === 7;
}

type Overlay = null | { kind: 'rankDrop' } | { kind: 'hearts' } | { kind: 'ad' } | { kind: 'win' } | { kind: 'box'; prize: BoxPrize };

/** Moon Camp free play: one board after another, forever (500 boards, then they come back turned and recoloured). No rivals. */
export function MoonCampScreen() {
  const { level, advance, rank, setRank, addScore, taught, setTaught } = useMoonProgress();
  if (level === null) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }} />;
  // How to play shows the first time Moon Camp is opened, before level 1 (Yazan 2026-11-28)
  if (!taught) return <MoonTutorial onDone={setTaught} />;
  return <MoonCampGame level={level} advance={advance} rank={rank} setRank={setRank} addScore={addScore} />;
}

function MoonCampGame({ level, advance, rank, setRank, addScore }: { level: number; advance: () => void; rank: number; setRank: (r: number) => void; addScore: (pts: number) => void }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { countGame, claimBox } = useWallet();
  const lv = useMemo(() => getLevel(level), [level]);
  const [hearts, setHearts] = useState(HEARTS);
  const [attempt, setAttempt] = useState(0);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const boxDue = useRef(false);
  const startedAt = useRef(Date.now());
  const [rankMove, setRankMove] = useState<{ from: number; to: number } | null>(null);
  const topY = useTopY(k);
  const you = useYou();
  const { lang } = useI18n();
  // after the first game a rival only drops in now and then: about 1 level in 100 (Yazan 2026-11-28)
  const ambush = useMemo<Rival | null>(() => (level > 0 && dropIn(level) ? makeRivals(1, { not: [you.char], usedNames: [you.name.en, you.name.ar] })[0] : null), [level]); // eslint-disable-line react-hooks/exhaustive-deps
  const [chatDone, setChatDone] = useState(false);
  // Level 1 before the player has a character (Yazan 2026-11-28): halfway through, Moon Camp's first character jumps
  // in with its effect, then tells the player to finish 5 levels to open League, Tournament and Co-op. Solving it gives Bibo.
  const { player } = usePlayer();
  const intro = level === 0 && !player.firstGame;
  const introRival = useMemo<Rival | null>(() => (intro ? makeRivals(1, { first: FIRST_CHAR, not: ['bibo'] })[0] : null), [intro]);
  const placed = useRef(0);
  const introFired = useRef(false);
  const [introTalk, setIntroTalk] = useState(false);
  const caster = ambush ?? introRival;
  const fireIntro = () => {
    if (!introRival || introFired.current) return;
    introFired.current = true;
    const ms = effectMs(introRival, you);
    setCast({ at: Date.now(), line: fill(pick(CHATS[introRival.char].taunt), lang, introRival) });
    setTimeout(() => { setCast(null); setFx({ at: Date.now(), ms }); }, 1500);
    setTimeout(() => { setFx(null); if (!solvedRef.current) setIntroTalk(true); }, 1500 + ms);
  };
  const [cast, setCast] = useState<{ at: number; line: string } | null>(null);
  const [fx, setFx] = useState<{ at: number; ms: number } | null>(null);
  const solvedRef = useRef(false);
  useEffect(() => { setChatDone(false); solvedRef.current = false; placed.current = 0; startedAt.current = Date.now(); }, [level]);
  useEffect(() => {
    if (!ambush || !chatDone) return;
    const every = barSeconds(ambush) * 1000;
    const id = setInterval(() => {
      if (solvedRef.current) return;
      const ms = effectMs(ambush, you);
      setCast({ at: Date.now(), line: fill(pick(CHATS[ambush.char].taunt), lang, ambush) });
      setTimeout(() => { setCast(null); setFx({ at: Date.now(), ms }); }, 1500);
      setTimeout(() => setFx(null), 1500 + ms);
    }, every * 0.6);
    return () => clearInterval(id);
  }, [ambush, chatDone]); // eslint-disable-line react-hooks/exhaustive-deps
  const areaTop = topY + 96 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);

  const restart = () => {
    // starting over after losing every heart costs a little rank
    const to = rankAfterLoss(rank);
    setRankMove({ from: rank, to });
    setRank(to);
    setHearts(HEARTS);
    setAttempt((a) => a + 1);
    startedAt.current = Date.now();
    setOverlay({ kind: 'rankDrop' });
  };
  const next = () => { setHearts(HEARTS); setOverlay(null); advance(); };
  const goNext = () => {
    if (boxDue.current) { boxDue.current = false; setOverlay({ kind: 'box', prize: rollBox() }); return; }
    next();
  };

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <GameHeader k={k} title={`${t('level')} ${lv.number}`} hearts={hearts} />
      <PlayArea
        key={`${level}-${attempt}`}
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={lv}
        hearts={hearts}
        setHearts={setHearts}
        locked={!!overlay || !!cast || !!fx || introTalk || (!!ambush && !chatDone)}
        boardOverlay={caster && fx ? <EffectOverlay key={fx.at} id={effectOf(caster)} size={Math.min(W - 28 * k, H - areaTop - bottomPad - 158 * k, 640)} ms={fx.ms} /> : null}
        onSolved={({ mistakes }) => {
          const secs = (Date.now() - startedAt.current) / 1000;
          const to = rankAfterWin(rank, lv.n, secs, mistakes);
          // the rival system learns your speed from free play too (not on boards a rival broke into)
          if (!caster) recordSolve(secs, boardProfile(lv).T0);
          addScore(roundScore(secs, lv.n, mistakes, true));
          setRankMove({ from: rank, to });
          setRank(to);
          solvedRef.current = true; setCast(null); setFx(null); setIntroTalk(false);
          // level 1 of the first open: Bibo joins you (name it), then Moon Camp goes on at level 2
          if (intro) { setTimeout(() => { advance(); router.replace('/first'); }, 900); return; }
          boxDue.current = countGame(); setTimeout(() => setOverlay({ kind: 'win' }), 650); }}
        onAction={(a) => {
          if (a.kind !== 'place') return;
          placed.current += 1;
          if (intro && placed.current >= Math.ceil(lv.n / 2)) fireIntro();
        }}
        onOutOfHearts={() => setOverlay({ kind: 'hearts' })}
      />
      {cast && caster ? <CutIn key={cast.at} k={k} W={W} side={caster} fromEnd line={cast.line} y={areaTop + 110 * k} /> : null}
      {introTalk && introRival ? <OpeningChat force k={k} W={W} H={H} rival={introRival} say={t('introLine')} y={areaTop + 110 * k} onDone={() => setIntroTalk(false)} /> : null}
      {ambush && !chatDone ? <OpeningChat k={k} W={W} H={H} rival={ambush} y={areaTop + 110 * k} onDone={() => setChatDone(true)} /> : null}
      {overlay?.kind === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('heartForAd')} icon={<AdBadge k={k} />} onPress={() => setOverlay({ kind: 'ad' })} />
          <BigButton k={k} tone="cream" label={t('restart')} onPress={restart} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'rankDrop' && rankMove ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('restart')}</SheetTitle>
          <RankPill k={k} rank={rankMove.to} from={rankMove.from} />
          <BigButton k={k} label={t('go')} onPress={() => setOverlay(null)} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'ad' ? <AdStub k={k} onDone={() => { play('heart'); setHearts(1); setOverlay(null); }} /> : null}
      {overlay?.kind === 'win' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('campDone')}</SheetTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 * k }}>
            {lv.faces.map((f, i) => (
              <Animated.View key={f} entering={ZoomIn.delay(80 + i * 70).springify().damping(10)}>
                <Image source={FACES[f]} style={{ width: 44 * k, height: 44 * k }} contentFit="contain" />
              </Animated.View>
            ))}
          </View>
          {rankMove ? <RankPill k={k} rank={rankMove.to} from={rankMove.from} /> : null}
          {ambush ? <Bubble k={k} text={fill(pick(CHATS[ambush.char].lose), lang, ambush)} name={ambush.name[lang]} tail="none" maxW={300 * k} /> : null}
          <BigButton k={k} label={t('next')} onPress={goNext} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'box' ? <BoxSheet k={k} prize={overlay.prize} onCollect={() => { claimBox(overlay.prize); next(); }} /> : null}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
