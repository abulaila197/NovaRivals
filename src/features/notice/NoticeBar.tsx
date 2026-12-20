import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { CHAR_BY_ID } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { chestKind } from '@/features/level/xp';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { onNotice, type Notice } from './bus';

const SHOW_MS = 2200;
const FADE_MS = 200;

/**
 * The one notice bar at the top of the app (Yazan 2026-12-13; replaces the old quest banner that was built from scratch
 * each time). It is always there and only fades: a notice changes a few words in it, nothing is mounted, so it costs
 * no page work while a game runs. Notices that come together wait in a queue and show one after another (~2 s each).
 * Tap: the Quests page (not for a new level, which only tells you).
 */
export function NoticeBar() {
  const { k } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const [cur, setCur] = useState<Notice | null>(null);
  const [on, setOn] = useState(false);
  const queue = useRef<Notice[]>([]);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const o = useSharedValue(0);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: (1 - o.value) * -6 * k }] }));

  useEffect(() => {
    const next = () => {
      const n = queue.current.shift();
      if (!n) { busy.current = false; setOn(false); return; }
      busy.current = true;
      setCur(n);
      setOn(true);
      play(n.kind === 'level' || n.kind === 'char' ? 'unlock' : 'mission');
      o.value = withTiming(1, { duration: FADE_MS });
      timers.current.push(setTimeout(() => {
        o.value = withTiming(0, { duration: FADE_MS });
        timers.current.push(setTimeout(next, FADE_MS + 60));
      }, SHOW_MS));
    };
    const off = onNotice((n) => {
      // several new levels at once: only the newest one waits in the queue
      if (n.kind === 'level') queue.current = queue.current.filter((q) => q.kind !== 'level');
      queue.current.push(n);
      if (!busy.current) next();
    });
    return () => { off(); timers.current.forEach(clearTimeout); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const label = (n: Notice) => {
    switch (n.kind) {
      case 'daily': return t('dailyDone');
      case 'step': return t('stepDone');
      case 'mission': return t('missionDone');
      case 'char': return t('charReady').replace('{name}', CHAR_BY_ID[n.char].name[lang]);
      case 'level': return t(chestKind(n.level) ? 'levelUpChest' : 'levelUp').replace('{n}', String(n.level));
    }
  };
  const size = 26 * k;
  const icon = (n: Notice) => {
    if (n.kind === 'char') return <Image source={FACES[n.char]} style={{ width: size, height: size }} contentFit="contain" transition={0} />;
    if (n.kind === 'level') {
      return (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#ECBE47', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: heavyFont, fontSize: (n.level >= 100 ? 10 : 13) * k, lineHeight: 18 * k, color: C.brownDark, includeFontPadding: false }}>{n.level}</Text>
        </View>
      );
    }
    return <Svg width={20 * k} height={20 * k} viewBox="0 0 24 24" fill="none" stroke="#4F8A40" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
  };

  return (
    <Animated.View pointerEvents={on ? 'box-none' : 'none'} style={[{ position: 'absolute', top: Math.max(10 * k, insets.top + 4 * k), left: 0, right: 0, alignItems: 'center', zIndex: 300, elevation: 30 }, st]}>
      {/* the last notice stays in place, faded out, so the next one only changes its words */}
      {cur ? (
        <Pressable accessibilityRole="button" disabled={cur.kind === 'level'} onPress={() => { o.value = withTiming(0, { duration: FADE_MS }); router.push('/quests'); }}
          style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 * k, maxWidth: '92%', backgroundColor: C.cream, borderRadius: 18 * k, paddingHorizontal: 16 * k, paddingVertical: 7 * k, borderWidth: 2 * k, borderColor: '#ECBE47', borderBottomWidth: 4 * k, borderBottomColor: '#C99A2E' }}>
          {icon(cur)}
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownDark, includeFontPadding: false }}>{label(cur)}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
