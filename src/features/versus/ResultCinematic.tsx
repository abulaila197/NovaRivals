import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';
import { BigButton } from '@/features/game/ui';
import type { Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { artOf, fmtTime } from './art';
import { Bubble } from './Chat';

export type RoundResult = { you: { sec: number | null; score: number }; rival: { sec: number | null; score: number } };

/** Times for the count-up and the winner moment. */
const COUNT_MS = 1400;
const ROW_MS = 260;

/**
 * Result screen (from Yazan's recording, 2026-11-28): split screen with a character on each side, a zigzag VS line
 * between them in our colours, big scores that count up, each round's time, and a winner moment (rays, crown, bounce;
 * the loser side dims).
 */
export function ResultCinematic({ k, W, H, you, rival, rounds, endLine, onContinue, label }: { k: number; W: number; H: number; you: Rival; rival: Rival; rounds: RoundResult[]; endLine?: string; onContinue: () => void; label?: string }) {
  const { t, isRTL, lang } = useI18n();
  const youTotal = rounds.reduce((a, r) => a + r.you.score, 0);
  const rivTotal = rounds.reduce((a, r) => a + r.rival.score, 0);
  const youWin = youTotal >= rivTotal;
  const [stage, setStage] = useState<'rows' | 'count' | 'winner'>('rows');
  useEffect(() => {
    const a = setTimeout(() => setStage('count'), 500 + rounds.length * ROW_MS);
    const b = setTimeout(() => { setStage('winner'); play(youWin ? 'win' : 'wrong'); }, 500 + rounds.length * ROW_MS + COUNT_MS + 200);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the player's side is the reading start (left in English, right in Arabic)
  const half = W / 2;
  const sides = [
    { who: you, total: youTotal, win: youWin, col: ['#F7B26D', '#E9844A'] as const, times: rounds.map((r) => r.you.sec), wins: rounds.map((r) => r.you.score >= r.rival.score && r.you.sec !== null) },
    { who: rival, total: rivTotal, win: !youWin, col: ['#7FC6E8', '#4E95CC'] as const, times: rounds.map((r) => r.rival.sec), wins: rounds.map((r) => r.rival.score > r.you.score || r.you.sec === null) },
  ];
  const ordered = isRTL ? [sides[1], sides[0]] : sides;
  return (
    <Animated.View entering={FadeIn.duration(250)} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, zIndex: 90, overflow: 'hidden', backgroundColor: '#3A1E10' }}>
      {ordered.map((sd, i) => (
        <SidePanel key={i} k={k} x={i === 0 ? 0 : half} w={half} H={H} side={sd} stage={stage} label={label} isPlayer={sd.who === you} youLabel={t('you')} rounds={rounds.length} lang={lang} />
      ))}
      <Zigzag k={k} W={W} H={H} />
      <Animated.View entering={ZoomIn.delay(200).springify().damping(9)} style={{ position: 'absolute', left: half - 40 * k, top: H * 0.3, width: 80 * k, height: 80 * k, borderRadius: 40 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${6 * k}px 0px #B88B26, 0px ${10 * k}px ${20 * k}px rgba(0,0,0,0.35)`, borderWidth: 4 * k, borderColor: '#F6D470' }}>
        <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 34 * k, lineHeight: 40 * k, color: '#C0573F' }}>VS</Text>
      </Animated.View>
      {stage === 'winner' ? (
        <View style={{ position: 'absolute', bottom: Math.max(26 * k, H * 0.04), left: 22 * k, right: 22 * k, gap: 14 * k, alignItems: 'center' }}>
          {endLine ? (
            <Animated.View entering={FadeInDown.delay(500)}>
              <Bubble k={k} text={endLine} name={rival.name[lang]} tail="none" maxW={W - 44 * k} />
            </Animated.View>
          ) : null}
          <Animated.View entering={FadeInDown.delay(900)} style={{ alignSelf: 'stretch' }}>
            <BigButton k={k} tone="yellow" label={t('continue')} onPress={onContinue} />
          </Animated.View>
        </View>
      ) : null}
    </Animated.View>
  );
}

type SideData = { who: Rival; total: number; win: boolean; col: readonly [string, string]; times: (number | null)[]; wins: boolean[] };

function SidePanel({ k, x, w, H, side, stage, isPlayer, youLabel, rounds, lang, label }: { k: number; x: number; w: number; H: number; side: SideData; stage: 'rows' | 'count' | 'winner'; isPlayer: boolean; youLabel: string; rounds: number; lang: 'en' | 'ar'; label?: string }) {
  const art = artOf(side.who);
  const ah = H * 0.4;
  const aw = Math.min(w * 1.05, (art.w / art.h) * ah);
  const ahh = (art.h / art.w) * aw;
  const [shown, setShown] = useState(0);
  // big score counts up (ease-out), with a soft tick
  useEffect(() => {
    if (stage === 'rows') return;
    if (stage === 'winner') { setShown(side.total); return; }
    const t0 = Date.now();
    let last = 0;
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / COUNT_MS);
      const v = Math.round(side.total * (1 - Math.pow(1 - p, 3)));
      setShown(v);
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
      pop.value = withSequence(withTiming(1.12, { duration: 220, easing: Easing.out(Easing.quad) }), withSpring(1.05, { damping: 6 }));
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
      {/* name + label */}
      <View style={{ position: 'absolute', top: H * 0.075, left: 10 * k, right: 10 * k, alignItems: 'center' }}>
        <Text numberOfLines={1} style={{ fontFamily: lang === 'ar' ? 'BalooBhaijaan2_800ExtraBold' : numFont, fontSize: 22 * k, lineHeight: (lang === 'ar' ? 34 : 28) * k, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }}>{isPlayer ? youLabel : side.who.name[lang]}</Text>
        {label ? <Text numberOfLines={1} style={{ fontFamily: 'Baloo2_700Bold', fontSize: 12 * k, color: 'rgba(255,255,255,0.85)' }}>{label}</Text> : null}
      </View>
      {/* big score */}
      <View style={{ position: 'absolute', top: H * 0.13, left: 0, right: 0, alignItems: 'center' }}>
        <View>
          <Text style={{ fontFamily: numFont, fontSize: 54 * k, lineHeight: 64 * k, color: '#FFFFFF', textShadowColor: 'rgba(58,30,16,0.45)', textShadowOffset: { width: 0, height: 4 * k }, textShadowRadius: 0 }}>{shown}</Text>
          {/* crown sits tilted on the score's top corner, clear of the name above */}
          {stage === 'winner' && side.win ? (
            <Animated.View entering={ZoomIn.springify().damping(8)} style={{ position: 'absolute', top: -2 * k, left: -30 * k, transform: [{ rotate: '-22deg' }] }}>
              <Svg width={40 * k} height={29 * k} viewBox="0 0 44 32"><Path d="M3 28 L6 8 L15 17 L22 3 L29 17 L38 8 L41 28 Z" fill="#FFD23F" stroke="#B88B26" strokeWidth={2.5} strokeLinejoin="round" /></Svg>
            </Animated.View>
          ) : null}
        </View>
      </View>
      {/* round times */}
      <View style={{ position: 'absolute', top: H * 0.23, left: 0, right: 0, alignItems: 'center', gap: 4 * k }}>
        {side.times.map((s, i) => (
          <Animated.View key={i} entering={FadeInDown.delay(300 + i * ROW_MS)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k, backgroundColor: side.wins[i] ? 'rgba(255,255,255,0.32)' : 'rgba(0,0,0,0.12)', borderRadius: 12 * k, paddingHorizontal: 10 * k, paddingVertical: 2 * k }}>
            <Text style={{ fontFamily: numFont, fontSize: 14 * k, lineHeight: 20 * k, color: 'rgba(255,255,255,0.85)' }}>{`R${i + 1}`}</Text>
            <Text style={{ fontFamily: numFont, fontSize: 18 * k, lineHeight: 24 * k, color: '#FFFFFF' }}>{s === null ? '—' : fmtTime(s)}</Text>
          </Animated.View>
        ))}
        {rounds === 0 ? null : null}
      </View>
      {/* character */}
      <Animated.View style={[{ position: 'absolute', bottom: H * 0.18, left: (w - aw) / 2, width: aw, height: ahh }, artSt]}>
        <Image source={art.src} style={{ width: aw, height: ahh }} contentFit="contain" transition={0} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#2A160B' }, dimSt]} />
    </View>
  );
}

/** The zigzag VS line down the middle (cream with a darker edge). */
function Zigzag({ k, W, H }: { k: number; W: number; H: number }) {
  const steps = 14;
  const amp = 16 * k;
  const cx = W / 2;
  let d = `M${cx} 0`;
  for (let i = 1; i <= steps; i++) d += ` L${cx + (i % 2 ? amp : -amp)} ${(H * i) / steps}`;
  const draw = useSharedValue(0);
  useEffect(() => { draw.value = withDelay(80, withTiming(1, { duration: 450, easing: Easing.out(Easing.quad) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scaleY: draw.value }], opacity: draw.value }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, width: W, height: H, transformOrigin: 'top' }, st]}>
      <Svg width={W} height={H}>
        <Path d={d} stroke="#3A1E10" strokeWidth={14 * k} fill="none" strokeLinejoin="miter" opacity={0.35} />
        <Path d={d} stroke="#FFF8EC" strokeWidth={8 * k} fill="none" strokeLinejoin="miter" />
        <Path d={d} stroke="#F6D470" strokeWidth={3 * k} fill="none" strokeLinejoin="miter" />
      </Svg>
    </Animated.View>
  );
}
