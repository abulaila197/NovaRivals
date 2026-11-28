import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { TopBar } from '@/components/TopBar';
import { FACES } from '@/features/characters/faces';
import { BigButton } from '@/features/game/ui';
import { useWallet } from '@/features/game/wallet';
import { CHATS, fill, pick } from '@/features/rivals/chats';
import { FIRST_CHAR, type Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { Bubble, OpeningChat } from '@/features/versus/Chat';
import { Match } from '@/features/versus/Match';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { FaceOff } from './FaceOff';
import { matchBoards } from './pool';
import { newTournament, playTourStage, setModes, tourOpponent, useModes, type TourState } from './store';

const BACKDROP = require('../../../assets/images/backdrop.webp');
const PRIZE = { champion: 40, final: 20 };

/**
 * Tournament (Yazan 2026-11-27): the same 8-way face-off, then a knockout bracket (quarter-final, semi-final, final).
 * Winners slide forward on the bracket, losers grey out. In the player's first Tournament the game's first character
 * waits in the other half and meets them in the final.
 */
export function TournamentScreen() {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, titleFont } = useI18n();
  const you = useYou();
  const { addSparks } = useWallet();
  const [modes, ok] = useModes();
  const [view, setView] = useState<'hub' | 'faceoff' | 'hello' | 'match' | 'end'>('hub');
  const T = modes.tour;
  const finished = !!T && T.stages[T.stage].length === 1;

  useEffect(() => { if (ok && !T) start(); }, [ok]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => {
    setModes((m) => ({ ...m, tour: newTournament(you, !m.firsts.tournament) }));
    setView('faceoff');
  };
  const sides: Rival[] = useMemo(() => (T ? [you, ...T.rivals] : []), [T, you]);
  const oppIdx = T ? tourOpponent(T) : null;
  const opp = T && oppIdx !== null ? T.rivals[oppIdx] : null;
  const boards = useMemo(() => (T ? matchBoards(1 + T.stage * 2) : []), [T?.stage, view === 'match']); // eslint-disable-line react-hooks/exhaustive-deps
  const helloRival = useMemo(() => (T ? (T.first ? T.rivals.find((r) => r.char === FIRST_CHAR) ?? T.rivals[0] : pick(T.rivals)) : null), [T?.rivals]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ok || !T) return <View style={s.root} />;
  const stageName = [t('quarterFinal'), t('semiFinal'), t('final')][Math.min(2, T.stage)];

  if (view === 'match' && opp) {
    return (
      <Match
        you={you}
        rival={opp}
        levels={boards}
        skill={1 + T.stage}
        title={stageName}
        onQuit={() => setView('hub')}
        onDone={(r) => {
          let next = playTourStage(T, r.youWin);
          // knocked out: the rest of the bracket plays out
          while (next.out && next.stages[next.stage].length > 1) next = playTourStage(next, null);
          const done = next.stages[next.stage].length === 1;
          setModes((m) => ({ ...m, tour: next, firsts: done ? { ...m.firsts, tournament: true } : m.firsts }));
          setView('hub');
        }}
      />
    );
  }

  const top = Math.max(34 * k, insets.top + 6 * k) + 60 * k;
  const bracketH = Math.min(H * 0.6, 520 * k);
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <TopBar k={k} title={t('tournament')} />
      <Text numberOfLines={1} style={{ position: 'absolute', top, left: 0, right: 0, fontFamily: titleFont, fontSize: 22 * k, lineHeight: (lang === 'ar' ? 36 : 28) * k, color: C.brownDark, textAlign: 'center' }}>
        {finished ? t('champion') : T.out ? t('knockedOut') : stageName}
      </Text>
      <Bracket k={k} W={W} top={top + 40 * k} h={bracketH} T={T} sides={sides} />
      <View style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: Math.max(26 * k, insets.bottom + 16 * k) }}>
        {finished ? (
          <BigButton k={k} tone="yellow" label={t('continue')} onPress={() => setView('end')} />
        ) : opp ? (
          <BigButton k={k} label={`${t('play')}: ${opp.name[lang]}`} icon={<Image source={FACES[opp.char]} style={{ width: 34 * k, height: 34 * k }} contentFit="contain" />} onPress={() => setView('match')} />
        ) : null}
      </View>
      {view === 'faceoff' ? <FaceOff k={k} W={W} H={H} sides={sides} youIndex={0} title={t('tournament')} onDone={() => setView('hello')} /> : null}
      {view === 'hello' && helloRival ? <OpeningChat k={k} W={W} H={H} rival={helloRival} onDone={() => setView('hub')} /> : null}
      {view === 'end' ? (
        <TourEnd
          k={k}
          W={W}
          H={H}
          T={T}
          onClose={() => {
            const champ = T.stages[T.stage][0];
            const inFinal = (T.stages[2] ?? []).includes(-1);
            if (!T.rewarded) {
              if (champ === -1) addSparks(PRIZE.champion); else if (inFinal) addSparks(PRIZE.final);
            }
            setModes((m) => ({ ...m, tour: undefined }));
            setView('hub');
            setTimeout(start, 50);
          }}
        />
      ) : null}
    </View>
  );
}

/** Knockout bracket drawn left to right: 8, 4, 2, 1. Winners slide in from the slot they won from. */
function Bracket({ k, W, top, h, T, sides }: { k: number; W: number; top: number; h: number; T: TourState; sides: Rival[] }) {
  const { isRTL } = useI18n();
  const cols = 4;
  const colW = (W - 24 * k) / cols;
  const face = Math.min(40 * k, h / 8 - 10 * k);
  const posOf = (stage: number, i: number) => {
    const count = 8 / Math.pow(2, stage);
    const slotH = h / count;
    const x = 12 * k + stage * colW + colW / 2;
    return { x: isRTL ? W - x : x, y: top + slotH * i + slotH / 2 };
  };
  const lines: string[] = [];
  for (let st = 0; st < 3; st++) {
    const count = 8 / Math.pow(2, st);
    for (let i = 0; i < count; i += 2) {
      const a = posOf(st, i);
      const b = posOf(st, i + 1);
      const n = posOf(st + 1, i / 2);
      const mx = (a.x + n.x) / 2;
      lines.push(`M${a.x} ${a.y} H${mx} V${b.y} H${b.x} M${mx} ${(a.y + b.y) / 2} H${n.x}`);
    }
  }
  return (
    <>
      <Svg width={W} height={top + h + 10} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
        {lines.map((d, i) => <Path key={i} d={d} stroke="#C9A27A" strokeWidth={3 * k} fill="none" strokeLinejoin="round" />)}
      </Svg>
      {T.stages.map((slots, st) =>
        slots.map((who, i) => {
          const lost = T.stages[st + 1] ? !T.stages[st + 1].includes(who) : false;
          const p = posOf(st, i);
          const from = st > 0 ? posOf(st - 1, T.stages[st - 1].indexOf(who)) : p;
          const side = who === -1 ? sides[0] : sides[who + 1];
          return <Slot key={`${st}-${i}-${who}`} k={k} x={p.x} y={p.y} fx={from.x} fy={from.y} face={face} side={side} isYou={who === -1} lost={lost} champion={st === 3} delay={st === T.stage ? 300 : 0} animate={st > 0 && st === T.stage} />;
        }),
      )}
    </>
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
        <Animated.View entering={ZoomIn.delay(900).springify().damping(8)} style={{ position: 'absolute', top: -size * 0.5 }}>
          <Svg width={size * 0.7} height={size * 0.5} viewBox="0 0 44 32"><Path d="M3 28 L6 8 L15 17 L22 3 L29 17 L38 8 L41 28 Z" fill="#FFD23F" stroke="#B88B26" strokeWidth={2.5} strokeLinejoin="round" /></Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function TourEnd({ k, W, H, T, onClose }: { k: number; W: number; H: number; T: TourState; onClose: () => void }) {
  const { t, lang, titleFont } = useI18n();
  const champ = T.stages[T.stage][0];
  const youWon = champ === -1;
  const speaker = youWon ? T.rivals[(T.stages[2] ?? []).find((x) => x !== -1) ?? 0] : T.rivals[champ];
  const [line] = useState(() => fill(pick(CHATS[speaker.char][youWon ? 'lose' : 'win']), lang, speaker));
  useEffect(() => { play(youWon ? 'win' : 'heart'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View entering={FadeIn} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(58,30,16,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 * k, gap: 18 * k, zIndex: 90 }}>
      <Animated.Text entering={ZoomIn.springify().damping(8)} style={{ fontFamily: titleFont, fontSize: 40 * k, lineHeight: (lang === 'ar' ? 60 : 48) * k, color: '#FFD23F', textShadowColor: '#3A1E10', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 }}>
        {youWon ? t('champion') : t('knockedOut')}
      </Animated.Text>
      <Animated.View entering={FadeInDown.delay(400)} style={{ alignItems: 'center', gap: 10 * k }}>
        <Image source={FACES[speaker.char]} style={{ width: 72 * k, height: 72 * k }} contentFit="contain" />
        <Bubble k={k} text={line} name={speaker.name[lang]} tail="none" maxW={W - 48 * k} />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(900)} style={{ alignSelf: 'stretch' }}>
        <BigButton k={k} tone="yellow" label={t('newTournament')} onPress={onClose} />
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
