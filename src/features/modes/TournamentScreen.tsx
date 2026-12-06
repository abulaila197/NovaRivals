import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { TopBar } from '@/components/TopBar';
import { FACES } from '@/features/characters/faces';
import type { GameDef } from '@/features/games/types';
import { BigButton } from '@/features/game/ui';
import { useWallet } from '@/features/game/wallet';
import { useSparks } from '@/features/game/sparks';
import { say } from '@/features/rivals/chats';
import { featuredRival, type Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { Bubble, OpeningChat, useChatOn } from '@/features/versus/Chat';
import { track } from '@/features/quests/bus';
import { Match } from '@/features/versus/Match';
import { roundWins } from '@/features/versus/ResultCinematic';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { FaceOff } from './FaceOff';
import { matchBoards } from './pool';
import { newTournament, playTourStage, setModes, tourOpponent, useModes, winTier, type TourState } from './store';
import { TierCaption, Unlocked } from './TierBits';
import { TIER_INFO, TIERS, tierIndex, tierTitle, type Tier } from './tiers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Tournament (Yazan 2026-11-27): the same 8-way face-off, then a knockout bracket (quarter-final, semi-final, final).
 * Winners slide forward on the bracket, losers grey out. In the player's first Tournament the game's first character
 * waits in the other half and meets them in the final.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function TournamentScreen({ game, tier }: { game: GameDef<any>; tier: Tier }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, titleFont } = useI18n();
  const { pay } = useSparks();
  const you = useYou();
  const { addSparks } = useWallet();
  const [modes, ok] = useModes(game.id);
  const [view, setView] = useState<'hub' | 'faceoff' | 'hello' | 'match' | 'end'>('hub');
  const T = modes.tours[tier];
  const finished = !!T && T.stages[T.stage].length === 1;
  const info = TIER_INFO[tier];
  const tf = game.formula.tiers[tier];
  const PRIZE = info.cup;
  const title = tierTitle('tournament', tier, lang);
  const nextTier = TIERS[TIERS.indexOf(tier) + 1];
  const put = (next: TourState | undefined) => setModes(game.id, (m) => ({ ...m, tours: { ...m.tours, [tier]: next } }));

  useEffect(() => { if (ok && !T) start(); }, [ok]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => {
    // the game's first character waits in the final of the player's very first Tournament only
    setModes(game.id, (m) => ({ ...m, tours: { ...m.tours, [tier]: newTournament(game, you, tier, !m.firsts.tournament && tier === 'bronze') } }));
    setView('faceoff');
  };
  const sides: Rival[] = useMemo(() => (T ? [you, ...T.rivals] : []), [T, you]);
  const oppIdx = T ? tourOpponent(T) : null;
  const opp = T && oppIdx !== null ? T.rivals[oppIdx] : null;
  const boards = useMemo(() => (T ? matchBoards(game, tf.sizes, 1 + T.stage * 2, tierIndex(tier)) : []), [T?.stage, view === 'match']); // eslint-disable-line react-hooks/exhaustive-deps
  const helloRival = useMemo(() => (T ? featuredRival(T.rivals, !!T.first, game.firstChar) : null), [T?.rivals]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ok || !T) return <View style={s.root} />;
  const stageName = [t('quarterFinal'), t('semiFinal'), t('final')][Math.min(2, T.stage)];

  if (view === 'match' && opp) {
    return (
      <Match
        game={game}
        you={you}
        rival={opp}
        levels={boards}
        talk={opp.char === helloRival?.char}
        ctx={{ target: game.formula.tourTargets[Math.min(2, T.stage)], tierIdx: tierIndex(tier), stars: tf.stars, newMode: !modes.firsts.tournament && T.stage === 0 }}
        replayWithAd
        onQuit={() => setView('hub')}
        onDone={(r) => {
          track({ t: 'match', game: game.id, mode: 'tournament', tier, win: r.youWin, hits: r.hits, clean: r.clean, sweep: r.youWin && roundWins(r.rounds).rival === 0 });
          let next = playTourStage(game, T, roundWins(r.rounds));
          // knocked out: the rest of the bracket plays out
          while (next.out && next.stages[next.stage].length > 1) next = playTourStage(game, next, null);
          const done = next.stages[next.stage].length === 1;
          setModes(game.id, (m) => ({ ...m, tours: { ...m.tours, [tier]: next }, firsts: done ? { ...m.firsts, tournament: true } : m.firsts }));
          setView('hub');
        }}
      />
    );
  }

  const top = Math.max(34 * k, insets.top + 6 * k) + 60 * k;
  const bracketH = Math.min(H - top - 62 * k - Math.max(26 * k, insets.bottom + 16 * k) - 96 * k, 640 * k);
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <TopBar k={k} title={t('tournament')} />
      <View style={{ position: 'absolute', top: top - 6 * k, left: 0, right: 0 }}><TierCaption k={k} mode="tournament" tier={tier} /></View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ position: 'absolute', top: top + 20 * k, left: 0, right: 0, fontFamily: titleFont, fontSize: 22 * k, lineHeight: (lang === 'ar' ? 36 : 28) * k, color: C.brownDark, textAlign: 'center' }}>
        {finished ? t('champion') : T.out ? t('knockedOut') : stageName}
      </Text>
      <Bracket k={k} W={W} top={top + 62 * k} h={bracketH} T={T} sides={sides} />
      <View style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: Math.max(26 * k, insets.bottom + 16 * k) }}>
        {finished ? (
          <BigButton k={k} tone="yellow" label={t('continue')} onPress={() => setView('end')} />
        ) : opp ? (
          <BigButton k={k} label={`${t('play')}: ${opp.name[lang]}`} icon={<Image source={FACES[opp.char]} style={{ width: 34 * k, height: 34 * k }} contentFit="contain" />} onPress={() => pay(() => setView('match'))} />
        ) : null}
      </View>
      {view === 'faceoff' ? <FaceOff k={k} W={W} H={H} sides={sides} youIndex={0} title={title} onDone={() => setView('hello')} /> : null}
      {view === 'hello' && helloRival ? <OpeningChat k={k} W={W} H={H} rival={helloRival} onDone={() => setView('hub')} /> : null}
      {view === 'end' ? (
        <TourEnd
          speaker={helloRival ?? T.rivals[0]}
          k={k}
          W={W}
          H={H}
          T={T}
          unlocked={T.stages[T.stage][0] === -1 && nextTier ? tierTitle('tournament', nextTier, lang) : undefined}
          onClose={() => {
            const champ = T.stages[T.stage][0];
            const inFinal = (T.stages[2] ?? []).includes(-1);
            if (!T.rewarded) {
              track({ t: 'tour', game: game.id, tier, result: champ === -1 ? 'champion' : inFinal ? 'final' : 'out' });
              if (champ === -1) { addSparks(PRIZE.champion); winTier(game.id, 'tournament', tier); play('leagueUp'); } else if (inFinal) { addSparks(PRIZE.final); play('sparkGain'); }
            }
            put(undefined);
            setView('hub');
            setTimeout(start, 50);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * Knockout bracket (Yazan 2026-11-28): four quarter-finalists on top, four below, meeting at the champion in the middle.
 * Each played match shows its result between the two players. Winners slide in from the slot they won from.
 */
const ROW = [0.05, 0.22, 0.37];
function Bracket({ k, W, top, h, T, sides }: { k: number; W: number; top: number; h: number; T: TourState; sides: Rival[] }) {
  const { isRTL } = useI18n();
  const face = Math.min(40 * k, (W - 24 * k) / 8 - 14 * k, h * 0.08);
  const champSize = face * 1.5;
  const posOf = (stage: number, i: number) => {
    if (stage >= 3) return { x: W / 2, y: top + h / 2 };
    const half = 8 >> (stage + 1);
    const lower = i >= half;
    const j = lower ? i - half : i;
    const x = 12 * k + (W - 24 * k) * ((j + 0.5) / half);
    return { x: isRTL ? W - x : x, y: top + h * (lower ? 1 - ROW[stage] : ROW[stage]) };
  };
  const lines: string[] = [];
  const pills: { key: string; x: number; y: number; a: number; b: number; flip: boolean; vertical: boolean; you: boolean; fresh: boolean }[] = [];
  for (let st = 0; st < 3; st++) {
    const pairs = 4 >> st;
    for (let p = 0; p < pairs; p++) {
      const a = posOf(st, p * 2);
      const b = posOf(st, p * 2 + 1);
      const n = posOf(st + 1, p);
      let px = n.x;
      let py: number;
      if (st < 2) {
        py = (a.y + n.y) / 2;
        lines.push(`M${a.x} ${a.y} V${py} H${b.x} V${b.y} M${n.x} ${py} V${n.y}`);
      } else {
        py = n.y;
        px = n.x + champSize / 2 + 34 * k;
        lines.push(`M${a.x} ${a.y} V${b.y}`);
      }
      const sc = T.scores[`${st}-${p}`];
      const slots = T.stages[st];
      if (sc && slots) pills.push({ key: `${st}-${p}`, x: px, y: py, a: sc[0], b: sc[1], flip: a.x > b.x, vertical: st === 2, you: slots[p * 2] === -1 || slots[p * 2 + 1] === -1, fresh: st === T.stage - 1 });
    }
  }
  const c = posOf(3, 0);
  return (
    <>
      <Svg width={W} height={top + h + 10} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
        {lines.map((d, i) => <Path key={`s${i}`} d={d} stroke="rgba(58,30,16,0.18)" strokeWidth={6 * k} fill="none" strokeLinejoin="round" transform={`translate(0 ${2 * k})`} />)}
        {lines.map((d, i) => <Path key={i} d={d} stroke="#C9A27A" strokeWidth={3 * k} fill="none" strokeLinejoin="round" />)}
      </Svg>
      {T.stages.length < 4 ? (
        <View style={{ position: 'absolute', left: c.x - champSize / 2 - 4 * k, top: c.y - champSize / 2 - 4 * k, width: champSize + 8 * k, height: champSize + 8 * k, borderRadius: champSize, backgroundColor: C.cream, borderWidth: 3 * k, borderColor: '#C9A27A', alignItems: 'center', justifyContent: 'center', opacity: 0.85 }}>
          <Svg width={champSize * 0.55} height={champSize * 0.4} viewBox="0 0 44 32"><Path d="M3 28 L6 8 L15 17 L22 3 L29 17 L38 8 L41 28 Z" fill="#E8D3B0" stroke="#C9A27A" strokeWidth={2.5} strokeLinejoin="round" /></Svg>
        </View>
      ) : null}
      {T.stages.map((slots, st) =>
        slots.map((who, i) => {
          const lost = T.stages[st + 1] ? !T.stages[st + 1].includes(who) : false;
          const p = posOf(st, i);
          const from = st > 0 ? posOf(st - 1, T.stages[st - 1].indexOf(who)) : p;
          const side = who === -1 ? sides[0] : sides[who + 1];
          return <Slot key={`${st}-${i}-${who}`} k={k} x={p.x} y={p.y} fx={from.x} fy={from.y} face={st === 3 ? champSize / 1.6 : face} side={side} isYou={who === -1} lost={lost} champion={st === 3} delay={st === T.stage ? 300 : 0} animate={st > 0 && st === T.stage} />;
        }),
      )}
      {pills.map(({ key, ...pl }) => <ScorePill key={key} k={k} {...pl} />)}
    </>
  );
}

/** A match result between two bracket players: side by side for the rows, stacked for the final. */
function ScorePill({ k, x, y, a, b, flip, vertical, you, fresh }: { k: number; x: number; y: number; a: number; b: number; flip: boolean; vertical: boolean; you: boolean; fresh: boolean }) {
  const { titleFont } = useI18n();
  const [l, r] = flip ? [b, a] : [a, b];
  const w = (vertical ? 30 : 44) * k;
  const hh = (vertical ? 50 : 24) * k;
  const num = (n: number, win: boolean) => (
    <Text style={{ fontFamily: titleFont, fontSize: 15 * k, lineHeight: 18 * k, color: win ? C.brownDark : '#9B7B5E' }}>{n}</Text>
  );
  return (
    <Animated.View
      entering={fresh ? appear(950) : undefined}
      style={{ position: 'absolute', left: x - w / 2, top: y - hh / 2, width: w, height: hh, borderRadius: 12 * k, backgroundColor: you ? '#FFD23F' : '#FFF6E6', borderWidth: 2 * k, borderColor: you ? '#B88B26' : '#C9A27A', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 3 * k, direction: 'ltr', boxShadow: `0px ${2 * k}px ${4 * k}px ${C.shadow}` }}
    >
      {num(l, l > r)}
      <View style={vertical ? { width: 10 * k, height: 2 * k, backgroundColor: '#C9A27A' } : { width: 6 * k, height: 2 * k, backgroundColor: '#C9A27A' }} />
      {num(r, r > l)}
    </Animated.View>
  );
}

function Slot({ k, x, y, fx, fy, face, side, isYou, lost, champion, delay, animate }: { k: number; x: number; y: number; fx: number; fy: number; face: number; side: Rival; isYou: boolean; lost: boolean; champion: boolean; delay: number; animate: boolean }) {
  const p = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return;
    p.value = withDelay(delay, withTiming(1, { duration: 650, easing: Easing.inOut(Easing.cubic) }));
    if (isYou) setTimeout(() => play('place'), delay + 600);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const size = champion ? face * 1.6 : face;
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: (fx - x) * (1 - p.value) }, { translateY: (fy - y) * (1 - p.value) }, { scale: 1 + (champion ? 0.2 * Math.sin(p.value * Math.PI) : 0) }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - size / 2 - 4 * k, top: y - size / 2 - 4 * k, width: size + 8 * k, height: size + 8 * k, borderRadius: size, backgroundColor: isYou ? '#FFD23F' : C.cream, alignItems: 'center', justifyContent: 'center', opacity: lost ? 0.35 : 1, boxShadow: `0px ${2 * k}px ${6 * k}px ${C.shadow}` }, st]}>
      <Image source={FACES[side.char]} style={{ width: size, height: size }} contentFit="contain" transition={0} />
      {champion ? (
        <Animated.View entering={appear(900)} style={{ position: 'absolute', top: -size * 0.32, right: -size * 0.22, transform: [{ rotate: '22deg' }] }}>
          <Svg width={size * 0.7} height={size * 0.5} viewBox="0 0 44 32"><Path d="M3 28 L6 8 L15 17 L22 3 L29 17 L38 8 L41 28 Z" fill="#FFD23F" stroke="#B88B26" strokeWidth={2.5} strokeLinejoin="round" /></Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** speaker: the featured character, who opened the Tournament, closes it too. */
function TourEnd({ k, W, H, T, unlocked, onClose, speaker }: { k: number; W: number; H: number; T: TourState; unlocked?: string; onClose: () => void; speaker: Rival }) {
  const { t, lang, titleFont } = useI18n();
  const chatOn = useChatOn();
  const champ = T.stages[T.stage][0];
  const youWon = champ === -1;
  const [line] = useState(() => say(speaker, youWon ? 'lose' : 'win', lang));
  useEffect(() => { play(youWon ? 'win' : 'heart'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View entering={appear()} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(58,30,16,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 * k, gap: 18 * k, zIndex: 90 }}>
      <Animated.Text maxFontSizeMultiplier={1} entering={appear()} style={{ fontFamily: titleFont, fontSize: 40 * k, lineHeight: (lang === 'ar' ? 60 : 48) * k, color: '#FFD23F', textShadowColor: '#3A1E10', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 }}>
        {youWon ? t('champion') : t('knockedOut')}
      </Animated.Text>
      {chatOn ? (
        <Animated.View entering={appear(400)} style={{ alignItems: 'center', gap: 10 * k }}>
          <Image source={FACES[speaker.char]} style={{ width: 72 * k, height: 72 * k }} contentFit="contain" />
          <Bubble k={k} text={line} name={speaker.name[lang]} tail="none" maxW={W - 48 * k} />
        </Animated.View>
      ) : null}
      {unlocked ? <Unlocked k={k} text={`${unlocked} ${t('unlocked')}`} /> : null}
      <Animated.View entering={appear(900)} style={{ alignSelf: 'stretch' }}>
        <BigButton k={k} tone="yellow" label={t('playAgain')} onPress={onClose} />
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
