import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';
import { DropsRow } from '@/features/albums/DropsRow';
import type { Drop } from '@/features/albums/store';
import { BigButton } from '@/features/game/ui';
import { BackToGames } from '@/features/game/ui';
import type { Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { fitArts, fmtTime } from './art';
import { VsLine } from './VsLine';
import { Bubble } from './Chat';
import { LiveView, useLive } from '@/features/engine/live';

export type RoundResult = { you: { sec: number | null; score: number }; rival: { sec: number | null; score: number } };

/** Times for the count-up and the winner moment. */
const COUNT_MS = 1400;
const ROW_MS = 260;

/**
 * Result screen (from Yazan's recording, 2026-11-28): split screen with a character on each side, a zigzag VS line
 * between them in our colours, big scores that count up, each round's time, and a winner moment (rays, crown, bounce;
 * the loser side dims).
 */
export function ResultCinematic({ k, W, H, you, rival, rounds, endLine, drops = [], onContinue, onLeave, label }: { k: number; W: number; H: number; you: Rival; rival: Rival; rounds: RoundResult[]; endLine?: string; drops?: Drop[]; onContinue: () => void; onLeave?: () => void; label?: string }) {
  const { t, isRTL, lang } = useI18n();
  const youTotal = rounds.reduce((a, r) => a + r.you.score, 0);
  const rivTotal = rounds.reduce((a, r) => a + r.rival.score, 0);
  // the match goes to whoever won more rounds (a round = first to finish the board)
  const won = roundWins(rounds);
  const youWin = won.you > won.rival;
  const [stage, setStage] = useState<'rows' | 'count' | 'winner'>('rows');
  useEffect(() => {
    const a = setTimeout(() => setStage('count'), 500 + rounds.length * ROW_MS);
    const b = setTimeout(() => { setStage('winner'); play(youWin ? 'win' : 'wrong'); }, 500 + rounds.length * ROW_MS + COUNT_MS + 200);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the player's side is the reading start (left in English, right in Arabic)
  const half = W / 2;
  const sides = [
    { who: you, total: youTotal, win: youWin, col: ['#F7B26D', '#E9844A'] as const, times: rounds.map((r) => r.you.sec), wins: rounds.map((r) => r.you.sec !== null) },
    { who: rival, total: rivTotal, win: !youWin, col: ['#7FC6E8', '#4E95CC'] as const, times: rounds.map((r) => r.rival.sec), wins: rounds.map((r) => r.you.sec === null) },
  ];
  const ordered = isRTL ? [sides[1], sides[0]] : sides;
  // both characters at the same height (times their own size), each centred in its half
  const arts = fitArts(ordered.map((sd) => sd.who), H * 0.4, half * 0.98);
  return (
    <Animated.View entering={appear()} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, zIndex: 90, overflow: 'hidden', backgroundColor: '#3A1E10' }}>
      {ordered.map((sd, i) => (
        <SidePanel key={i} art={arts[i]} k={k} x={i === 0 ? 0 : half} w={half} H={H} side={sd} stage={stage} label={label} isPlayer={sd.who === you} youLabel={t('you')} rounds={rounds.length} lang={lang} />
      ))}
      <VsLine k={k} x={half} y={0} len={H} sparks={12} />
      <Animated.View entering={appear(200)} style={{ position: 'absolute', left: half - 40 * k, top: H * 0.3, width: 80 * k, height: 80 * k, borderRadius: 40 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${6 * k}px 0px #B88B26, 0px ${10 * k}px ${20 * k}px rgba(0,0,0,0.35)`, borderWidth: 4 * k, borderColor: '#F6D470' }}>
        <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 34 * k, lineHeight: 40 * k, color: '#C0573F' }}>VS</Text>
      </Animated.View>
      {stage === 'winner' ? (
        <View style={{ position: 'absolute', bottom: Math.max(26 * k, H * 0.04), left: 22 * k, right: 22 * k, gap: 14 * k, alignItems: 'center' }}>
          {endLine ? (
            <Animated.View entering={appear(500)}>
              <Bubble k={k} text={endLine} name={rival.name[lang]} tail="none" maxW={W - 44 * k} />
            </Animated.View>
          ) : null}
          {drops.length ? (
            <Animated.View entering={appear(700)}>
              <DropsRow k={k} drops={drops} dark />
            </Animated.View>
          ) : null}
          <Animated.View entering={appear(900)} style={{ alignSelf: 'stretch' }}>
            <BigButton k={k} tone="yellow" label={t('continue')} onPress={onContinue} />
            <BackToGames k={k} onPress={onLeave} />
          </Animated.View>
        </View>
      ) : null}
    </Animated.View>
  );
}

/** Rounds won by each side: a round goes to whoever finished the board first. */
export function roundWins(rs: RoundResult[]) {
  const you = rs.filter((r) => r.you.sec !== null).length;
  return { you, rival: rs.length - you };
}

type SideData = { who: Rival; total: number; win: boolean; col: readonly [string, string]; times: (number | null)[]; wins: boolean[] };

function SidePanel({ art, k, x, w, H, side, stage, isPlayer, youLabel, rounds, lang, label }: { art: ReturnType<typeof fitArts>[number]; k: number; x: number; w: number; H: number; side: SideData; stage: 'rows' | 'count' | 'winner'; isPlayer: boolean; youLabel: string; rounds: number; lang: 'en' | 'ar'; label?: string }) {
  const aw = art.w;
  const ahh = art.h;
  const shown = useLive(0);
  // big score counts up (ease-out), with a soft tick
  useEffect(() => {
    if (stage === 'rows') return;
    if (stage === 'winner') { shown.set(side.total); return; }
    const t0 = Date.now();
    let last = 0;
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / COUNT_MS);
      const v = Math.round(side.total * (1 - Math.pow(1 - p, 3)));
      shown.set(v);
      if (p - last > 0.12 && isPlayer) { last = p; play('tap'); }
      if (p >= 1) clearInterval(id);
    }, 33);
    return () => clearInterval(id);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const pop = useSharedValue(1);
  const dim = useSharedValue(0);
  const rays = useSharedValue(0);
  useEffect(() => {
    if (stage !== 'winner') return;
    if (side.win) {
      pop.value = withSequence(withTiming(1.12, { duration: 220, easing: Easing.out(Easing.quad) }), withTiming(1.05, { duration: 220, easing: Easing.out(Easing.cubic) }));
      rays.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1, false);
    } else {
      dim.value = withTiming(0.5, { duration: 400 });
    }
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const artSt = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const dimSt = useAnimatedStyle(() => ({ opacity: dim.value }));
  const raySt = useAnimatedStyle(() => ({ transform: [{ rotate: `${rays.value}deg` }] }));
  const numFont = 'LilitaOne_400Regular';
  return (
    <View style={{ position: 'absolute', left: x, top: 0, width: w, height: H, overflow: 'hidden' }}>
      <LinearGradient colors={side.col} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      {stage === 'winner' && side.win ? (
        <Animated.View style={[{ position: 'absolute', left: w / 2 - H * 0.35, top: H * 0.45 - H * 0.35, width: H * 0.7, height: H * 0.7 }, raySt]}>
          <Svg width={H * 0.7} height={H * 0.7} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="g" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FFF4C2" stopOpacity="0.9" />
                <Stop offset="1" stopColor="#FFF4C2" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            {Array.from({ length: 12 }, (_, i) => <Polygon key={i} points="50,50 46,0 54,0" fill="url(#g)" transform={`rotate(${i * 30} 50 50)`} />)}
          </Svg>
        </Animated.View>
      ) : null}
      {/* character */}
      <Animated.View style={[{ position: 'absolute', bottom: H * 0.18, left: (w - aw) / 2, width: aw, height: ahh }, artSt]}>
        <Image source={art.src} style={{ width: aw, height: ahh }} contentFit="contain" transition={0} />
      </Animated.View>
      {/* the losing side dims, but its name, score and round times stay on top, clear to read (Yazan 2026-11-28) */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#2A160B' }, dimSt]} />
      {/* name + label */}
      <View style={{ position: 'absolute', top: H * 0.075, left: 10 * k, right: 10 * k, alignItems: 'center' }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: lang === 'ar' ? 'BalooBhaijaan2_800ExtraBold' : numFont, fontSize: 22 * k, lineHeight: (lang === 'ar' ? 34 : 28) * k, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }}>{isPlayer ? youLabel : side.who.name[lang]}</Text>
        {label ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: 'Baloo2_700Bold', fontSize: 12 * k, color: 'rgba(255,255,255,0.85)' }}>{label}</Text> : null}
      </View>
      {/* big score */}
      <View style={{ position: 'absolute', top: H * 0.13, left: 0, right: 0, alignItems: 'center' }}>
        <View>
          <Text style={{ fontFamily: numFont, fontSize: 54 * k, lineHeight: 64 * k, color: '#FFFFFF', textShadowColor: 'rgba(58,30,16,0.45)', textShadowOffset: { width: 0, height: 4 * k }, textShadowRadius: 0 }}><LiveView live={shown}>{(v) => v}</LiveView></Text>
          {/* crown sits tilted on the score's top corner, clear of the name above */}
          {stage === 'winner' && side.win ? (
            <Animated.View entering={appear()} style={{ position: 'absolute', top: -2 * k, left: -30 * k, transform: [{ rotate: '-22deg' }] }}>
              <Svg width={40 * k} height={29 * k} viewBox="0 0 44 32"><Path d="M3 28 L6 8 L15 17 L22 3 L29 17 L38 8 L41 28 Z" fill="#FFD23F" stroke="#B88B26" strokeWidth={2.5} strokeLinejoin="round" /></Svg>
            </Animated.View>
          ) : null}
        </View>
      </View>
      {/* round times */}
      <View style={{ position: 'absolute', top: H * 0.23, left: 0, right: 0, alignItems: 'center', gap: 4 * k }}>
        {side.times.map((s, i) => (
          <Animated.View key={i} entering={appear(300 + i * ROW_MS)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k, backgroundColor: 'rgba(42,22,11,0.62)', borderWidth: 2 * k, borderColor: side.wins[i] ? '#FFD23F' : 'transparent', borderRadius: 12 * k, paddingHorizontal: 10 * k, paddingVertical: 1 * k }}>
            <Text style={{ fontFamily: numFont, fontSize: 14 * k, lineHeight: 20 * k, color: '#FFD98A' }}>{`R${i + 1}`}</Text>
            <Text style={{ fontFamily: numFont, fontSize: 18 * k, lineHeight: 24 * k, color: '#FFFFFF' }}>{s === null ? '—' : fmtTime(s)}</Text>
          </Animated.View>
        ))}
        {rounds === 0 ? null : null}
      </View>
    </View>
  );
}

