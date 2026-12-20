import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import type { Bomb } from './levels';

/** the last seconds: the ring and the badge turn red and the bomb shakes */
const HOT_S = 7;

/**
 * Moon Camp's timed bombs (Yazan 2026-12-20). Each one sits on its tile and counts down in seconds of play: the clock
 * stops while the game is paused, a pop-up is open or the board is over. Placing the camp of the bomb's sector defuses
 * it (it fades away); a bomb whose time runs out goes off (onBoom) and is gone. Only this layer redraws each second.
 */
export function BombLayer({ bombs, n, pad, tile, gap, running, defused, onBoom, onDefuse }: {
  bombs: Bomb[]; n: number; pad: number; tile: number; gap: number;
  /** the clock runs (not paused, no sheet, board not over) */
  running: boolean;
  /** sectors whose camp is placed */
  defused: number[];
  onBoom: (b: Bomb) => void;
  onDefuse: (b: Bomb) => void;
}) {
  const [secs, setSecs] = useState(0);
  const played = useRef(0);
  const ended = useRef(new Set<number>());
  const cb = useRef({ onBoom, onDefuse });
  cb.current = { onBoom, onDefuse };
  // the play clock: a quarter-second tick while running; the shown seconds change only once a second
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      played.current += Math.min(1000, now - last) / 1000;
      last = now;
      const whole = Math.floor(played.current);
      setSecs((s) => (s === whole ? s : whole));
    }, 250);
    return () => clearInterval(id);
  }, [running]);
  // a bomb ends once: defused when its sector's camp is placed, or it goes off when its time is up
  useEffect(() => {
    for (const b of bombs) {
      if (ended.current.has(b.cell)) continue;
      if (defused.includes(b.sector)) { ended.current.add(b.cell); cb.current.onDefuse(b); continue; }
      if (secs >= b.secs) { ended.current.add(b.cell); cb.current.onBoom(b); }
    }
  }, [secs, defused, bombs]);
  return (
    <>
      {bombs.map((b) => {
        if (ended.current.has(b.cell)) return null;
        const r = Math.floor(b.cell / n), c = b.cell % n;
        return (
          <Animated.View key={b.cell} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 3, left: pad + c * (tile + gap), top: pad + r * (tile + gap), width: tile, height: tile }}>
            <BombArt size={tile} left={Math.max(0, b.secs - secs)} total={b.secs} />
          </Animated.View>
        );
      })}
    </>
  );
}

/** The bomb on its tile: a countdown ring around it and the seconds left on a badge. */
export function BombArt({ size, left, total }: { size: number; left: number; total: number }) {
  const hot = left <= HOT_S;
  const shake = useSharedValue(0);
  useEffect(() => {
    if (hot) shake.value = withRepeat(withSequence(withTiming(-6, { duration: 60 }), withTiming(6, { duration: 60 }), withTiming(0, { duration: 60, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 420 })), -1);
  }, [hot]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.value}deg` }] }));
  const R = 18.5;
  const L = 2 * Math.PI * R;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 40 40" style={{ position: 'absolute' }}>
        <Rect x={1} y={1} width={38} height={38} rx={7} fill={hot ? 'rgba(232,69,79,0.28)' : 'rgba(0,0,0,0.10)'} />
        <Circle cx={20} cy={20} r={R} stroke="rgba(0,0,0,0.18)" strokeWidth={2.4} fill="none" />
        <Circle cx={20} cy={20} r={R} stroke={hot ? '#E8454F' : '#FFFFFF'} strokeWidth={2.6} fill="none" strokeDasharray={`${(L * left) / Math.max(1, total)} ${L}`} strokeLinecap="round" transform="rotate(-90 20 20)" />
      </Svg>
      <Animated.View style={[{ position: 'absolute', width: size, height: size }, st]}>
        <Svg width={size} height={size} viewBox="0 0 40 40">
          <Circle cx={19} cy={22.5} r={9.5} fill="#2E2A3A" stroke="#4A2A18" strokeWidth={1.6} />
          <Path d="M14.5 18.5 a5.5 5.5 0 0 1 4-3" stroke="#6A6680" strokeWidth={2} strokeLinecap="round" fill="none" />
          <Rect x={22.5} y={11} width={5} height={4.5} rx={1} fill="#6A6680" stroke="#4A2A18" strokeWidth={1.2} transform="rotate(35 25 13)" />
          <Path d="M27 11 q3 -3 5 -1" stroke="#A9713D" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Path d="M32.5 6.5 l0.9 2.2 2.3 0.3 -1.8 1.4 0.6 2.3 -2 -1.3 -2 1.3 0.6 -2.3 -1.8 -1.4 2.3 -0.3 z" fill="#FFC93C" />
        </Svg>
      </Animated.View>
      <View style={{ position: 'absolute', bottom: -size * 0.12, right: -size * 0.1, minWidth: size * 0.46, paddingHorizontal: 3, borderRadius: size * 0.2, backgroundColor: hot ? '#E8454F' : '#3A2A1E', borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center' }}>
        <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: size * 0.26, lineHeight: size * 0.34, color: '#FFFFFF' }}>{`${Math.ceil(left)}`}</Text>
      </View>
    </View>
  );
}

/** A bomb going off on its tile: a quick orange flash and ring. */
export function BombBlast({ x, y, size }: { x: number; y: number; size: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 1 - p.value, transform: [{ scale: 0.6 + p.value * 1.6 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 5, left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(255,170,60,0.85)', borderWidth: 3, borderColor: '#FFE08A' }, st]} />
  );
}
