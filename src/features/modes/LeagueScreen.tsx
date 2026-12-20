import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { roundWins } from '@/features/versus/ResultCinematic';
import { track } from '@/features/quests/bus';
import { Match } from '@/features/versus/Match';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame, listWidth } from '@/theme/scale';
import { FaceOff } from './FaceOff';
import { TierCaption, Unlocked } from './TierBits';
import { matchBoards } from './pool';
import { newLeague, playLeagueDay, setModes, sortTable, useModes, winTier, type LeagueState } from './store';
import { TIER_INFO, TIERS, tierIndex, tierTitle, type Tier } from './tiers';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * League (Yazan 2026-11-27): 8 players. An 8-way face-off, then one game against each of the 7 rivals; after each
 * game the leaderboard shows the rank change as a motion (none if nothing changed). The game's first character
 * finishes 2nd in the player's first League.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function LeagueScreen({ game, tier }: { game: GameDef<any>; tier: Tier }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, titleFont, isRTL } = useI18n();
  const you = useYou();
  const { addSparks } = useWallet();
  const { pay } = useSparks();
  const [modes, ok] = useModes(game.id);
  const [view, setView] = useState<'hub' | 'faceoff' | 'hello' | 'match' | 'end'>('hub');
  const L = modes.leagues[tier];
  const info = TIER_INFO[tier];
  const tf = game.formula.tiers[tier];
  const PRIZE = info.league;
  const title = tierTitle('league', tier, lang);
  const nextTier = TIERS[TIERS.indexOf(tier) + 1];
  const put = (f: (l: LeagueState | undefined) => LeagueState | undefined) => setModes(game.id, (m) => ({ ...m, leagues: { ...m.leagues, [tier]: f(m.leagues[tier]) } }));

  // first visit / finished league -> a new one
  useEffect(() => {
    if (!ok || (L && !L.done) || view !== 'hub') return;
    if (!L) start();
  }, [ok]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => {
    // the game's first character is in the player's very first League only
    const first = !modes.firsts.league && tier === 'bronze';
    put(() => newLeague(game, you, tier, first));
    setView('faceoff');
  };

  const sides: Rival[] = useMemo(() => (L ? [you, ...L.rivals] : []), [L, you]);
  const todayRival = useMemo(() => {
    if (!L || L.done) return null;
    const pair = L.days[L.day].find(([a, b]) => a === -1 || b === -1);
    if (!pair) return null;
    return L.rivals[pair[0] === -1 ? pair[1] : pair[0]];
  }, [L]);
  const boards = useMemo(() => (L ? matchBoards(game, tf.sizes, L.day, tierIndex(tier)) : []), [L?.day, view === 'match']); // eslint-disable-line react-hooks/exhaustive-deps
  const helloRival = useMemo(() => (L ? featuredRival(L.rivals, !!L.first, game.firstChar) : null), [L?.rivals]); // eslint-disable-line react-hooks/exhaustive-deps

  // once the rank change has played, it is not played again
  useEffect(() => {
    if (!L || view !== 'hub') return;
    const now = sortTable(L.table).map((r) => r.who);
    if (now.join() === L.prevOrder.join()) return;
    const id = setTimeout(() => put((l) => (l ? { ...l, prevOrder: now } : l)), 2200);
    return () => clearTimeout(id);
  }, [L?.day, view]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ok || !L) return <View style={s.root} />;
  const order = sortTable(L.table);
  const place = order.findIndex((r) => r.who === -1);

  if (view === 'match' && todayRival) {
    return (
      <Match
        game={game}
        you={you}
        rival={todayRival}
        levels={boards}
        talk={todayRival.char === helloRival?.char}
        ctx={{ target: tf.target, tierIdx: tierIndex(tier), stars: tf.stars, newMode: !modes.firsts.league && L.day === 0 }}
        replayWithAd
        onQuit={() => setView('hub')}
        onDone={(r) => {
          track({ t: 'match', game: game.id, mode: 'league', tier, win: r.youWin, hits: r.hits, clean: r.clean, sweep: r.youWin && roundWins(r.rounds).rival === 0 });
          const next = playLeagueDay(game, L, r.youWin, r.youTotal, r.rivalTotal);
          setModes(game.id, (m) => ({ ...m, leagues: { ...m.leagues, [tier]: next }, firsts: next.done ? { ...m.firsts, league: true } : m.firsts }));
          setView(next.done ? 'end' : 'hub');
        }}
      />
    );
  }

  const top = Math.max(34 * k, insets.top + 6 * k) + 60 * k;
  const rowH = 52 * k;
  const listW = listWidth(k, W);
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <TopBar k={k} title={t('league')} />
      <View style={{ position: 'absolute', top: top - 6 * k, left: (W - listW) / 2, width: listW }}>
        <TierCaption k={k} mode="league" tier={tier} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 22 * k, lineHeight: (lang === 'ar' ? 36 : 28) * k, color: C.brownDark, textAlign: 'center', marginBottom: 8 * k }}>
          {L.done ? t('leaderboard') : `${t('game')} ${L.day + 1}/7`}
        </Text>
        <View style={{ height: rowH * 8 + 7 * 6 * k }}>
          {order.map((row, i) => (
            <TableRowView key={row.who} k={k} w={listW} h={rowH} gap={6 * k} from={L.prevOrder.indexOf(row.who)} to={i} side={row.who === -1 ? you : L.rivals[row.who]} isYou={row.who === -1} pts={row.pts} wl={`${row.w}-${row.l}`} isRTL={isRTL} youLabel={t('you')} />
          ))}
        </View>
      </View>
      <View style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: Math.max(26 * k, insets.bottom + 16 * k), gap: 10 * k }}>
        {L.done ? (
          <BigButton k={k} tone="yellow" label={t('playAgain')} onPress={start} />
        ) : todayRival ? (
          <BigButton k={k} label={`${t('play')}: ${todayRival.name[lang]}`} icon={<Image source={FACES[todayRival.char]} style={{ width: 34 * k, height: 34 * k }} contentFit="contain" />} onPress={() => pay(() => setView('match'))} />
        ) : null}
      </View>

      {view === 'faceoff' ? <FaceOff k={k} W={W} H={H} sides={sides} youIndex={0} title={title} onDone={() => setView('hello')} /> : null}
      {view === 'hello' && helloRival ? <OpeningChat k={k} W={W} H={H} rival={helloRival} onDone={() => setView('hub')} /> : null}
      {view === 'end' ? (
        <LeagueEnd
          speaker={helloRival ?? L.rivals[0]}
          k={k}
          W={W}
          H={H}
          L={L}
          place={place}
          unlocked={place === 0 && !L.rewarded && nextTier ? tierTitle('league', nextTier, lang) : undefined}
          onClose={() => {
            if (!L.rewarded) {
              track({ t: 'league', game: game.id, tier, place });
              if (place < PRIZE.length) { addSparks(PRIZE[place]); play(place === 0 && nextTier ? 'leagueUp' : 'sparkGain'); }
              // 1st place opens the next tier (Yazan 2026-11-28)
              if (place === 0) winTier(game.id, 'league', tier);
            }
            put((l) => (l ? { ...l, rewarded: true } : l));
            setView('hub');
          }}
        />
      ) : null}
    </View>
  );
}

/** A leaderboard row that slides from its old place to its new one. */
function TableRowView({ k, w, h, gap, from, to, side, isYou, pts, wl, isRTL, youLabel }: { k: number; w: number; h: number; gap: number; from: number; to: number; side: Rival; isYou: boolean; pts: number; wl: string; isRTL: boolean; youLabel: string }) {
  const { lang, heavyFont } = useI18n();
  const y = useSharedValue((from < 0 ? to : from) * (h + gap));
  const moved = from >= 0 && from !== to;
  const lift = useSharedValue(0);
  useEffect(() => {
    if (!moved) { y.value = to * (h + gap); return; }
    lift.value = withDelay(350, withTiming(1, { duration: 200 }));
    y.value = withDelay(450, withTiming(to * (h + gap), { duration: 700, easing: Easing.inOut(Easing.cubic) }));
    lift.value = withDelay(1200, withTiming(0, { duration: 250 }));
    if (isYou) setTimeout(() => play(to < from ? 'place' : 'tap'), 500);
  }, [to, from]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: 1 + lift.value * 0.04 }], zIndex: lift.value > 0 ? 5 : 1 }));
  const dir = isRTL ? 'row-reverse' : 'row';
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, width: w, height: h, borderRadius: 16 * k, backgroundColor: isYou ? '#FFE7A8' : C.cream, flexDirection: dir, alignItems: 'center', paddingHorizontal: 12 * k, gap: 10 * k, boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }, st]}>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, width: 26 * k, textAlign: 'center', color: to === 0 ? '#C99A1E' : C.brownSoft }}>{to + 1}</Text>
      <Image source={FACES[side.char]} style={{ width: 40 * k, height: 40 * k }} contentFit="contain" transition={0} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{isYou ? youLabel : side.name[lang]}</Text>
      {moved ? (
        <Animated.Text maxFontSizeMultiplier={1} entering={appear(1150)} style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: 14 * k, color: to < from ? '#4F9A3A' : '#C0573F' }}>{to < from ? `▲${from - to}` : `▼${to - from}`}</Animated.Text>
      ) : null}
      <Text style={{ fontFamily: 'Baloo2_700Bold', fontSize: 14 * k, color: C.brownSoft, width: 34 * k, textAlign: 'center' }}>{wl}</Text>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, color: C.brownDark, width: 34 * k, textAlign: 'center' }}>{pts}</Text>
    </Animated.View>
  );
}

/** speaker: the featured character, who opened the League, closes it too. */
function LeagueEnd({ k, W, H, L, place, unlocked, onClose, speaker }: { k: number; W: number; H: number; L: LeagueState; place: number; unlocked?: string; onClose: () => void; speaker: Rival }) {
  const { t, lang, titleFont } = useI18n();
  const chatOn = useChatOn();
  const [line] = useState(() => say(speaker, place === 0 ? 'lose' : 'win', lang));
  useEffect(() => { play(place === 0 ? 'win' : 'heart'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View entering={appear()} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(58,30,16,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 * k, gap: 18 * k, zIndex: 90 }}>
      <Animated.Text maxFontSizeMultiplier={1} entering={appear()} style={{ fontFamily: titleFont, fontSize: 40 * k, lineHeight: (lang === 'ar' ? 60 : 48) * k, color: '#FFD23F', textShadowColor: '#3A1E10', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 }}>
        {place === 0 ? t('champion') : `#${place + 1}`}
      </Animated.Text>
      {chatOn ? (
        <Animated.View entering={appear(400)} style={{ alignItems: 'center', gap: 10 * k }}>
          <Image source={FACES[speaker.char]} style={{ width: 72 * k, height: 72 * k }} contentFit="contain" />
          <Bubble k={k} text={line} name={speaker.name[lang]} tail="none" maxW={W - 48 * k} />
        </Animated.View>
      ) : null}
      {unlocked ? <Unlocked k={k} text={`${unlocked} ${t('unlocked')}`} /> : null}
      <Animated.View entering={appear(900)} style={{ alignSelf: 'stretch' }}>
        <BigButton k={k} tone="yellow" label={t('continue')} onPress={onClose} />
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
