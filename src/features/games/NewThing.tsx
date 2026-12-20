import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useTopY } from '@/features/game/GameHeader';
import { Text } from '@/components/AppText';
import { BigButton, Sheet, SheetTitle } from '@/features/game/ui';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';

/**
 * New-thing tips (Yazan 2026-12-06, changed 2026-12-14 for all games):
 * - SPECIAL things, the ones that open later (a level, a floor, a distance): the first time one shows up, a short
 *   line slides in at the top of the screen for a few seconds and goes by itself. Nothing pauses, nothing to tap.
 * - REGULAR things, the ones every game has from the start: never in a game. How to play shows them as pop-ups at
 *   its end (HowToTips), with the lessons.
 * Each special line shows once per player (saved per game).
 */
export type NewThing = { title: StringKey; line: StringKey; art: (size: number) => ReactNode };

const keyOf = (game: string) => `nr.tips.${game}.v1`;
/** how long a top line stays */
export const TIP_MS = 3500;

/** the special tips of one game: show(ids) queues the ones not seen yet (regular ids are left out); `tip` is the line
 * on screen now */
export function useNewThings(game: string, off = false, regular: readonly string[] = []) {
  const seen = useRef<Set<string> | null>(null);
  const loading = useRef<Promise<void> | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const load = () => {
    if (!loading.current) loading.current = AsyncStorage.getItem(keyOf(game)).then((v) => {
      let a: string[] = [];
      try { a = JSON.parse(v ?? '[]'); } catch { a = []; }
      seen.current = new Set(a);
    }).catch(() => { seen.current = new Set(); });
    return loading.current;
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** queues the lines of these things (once each, ever) */
  const show = (ids: string[]) => {
    if (off || !ids.length) return;
    const go = () => {
      const s = seen.current!;
      const todo = [...new Set(ids)].filter((id) => !s.has(id) && !regular.includes(id));
      if (!todo.length) return;
      todo.forEach((id) => s.add(id));
      AsyncStorage.setItem(keyOf(game), JSON.stringify([...s])).catch(() => {});
      setQueue((q) => [...q, ...todo]);
    };
    if (seen.current) go(); else load().then(go);
  };
  const next = () => setQueue((q) => q.slice(1));
  return { tip: queue[0] ?? null, show, next };
}

/**
 * The top line for the tip at the front of the queue: a white strip (small picture, name, one line) under the header,
 * the same place as How to play's lesson text. It never takes a touch; it goes after TIP_MS, then the next one comes.
 * It finds its own place on the screen, so it sits right wherever the game area starts.
 */
export function NewThingBanner({ k, tips, things }: { k: number; tips: ReturnType<typeof useNewThings>; things: Record<string, NewThing> }) {
  const { t, heavyFont, titleFont, lang, isRTL } = useI18n();
  const topY = useTopY(k);
  const anchor = useRef<View>(null);
  const [y0, setY0] = useState<number | null>(null);
  const it = tips.tip ? things[tips.tip] : null;
  useEffect(() => {
    if (!tips.tip) return;
    // a tip with no line (unknown id) is skipped
    if (!it) { tips.next(); return; }
    const id = setTimeout(tips.next, TIP_MS);
    return () => clearTimeout(id);
  }, [tips.tip]); // eslint-disable-line react-hooks/exhaustive-deps
  const measure = () => anchor.current?.measureInWindow((_x, y) => setY0(y));
  const art = 46 * k;
  return (
    <>
      <View ref={anchor} onLayout={measure} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: 1, height: 1 }} />
      {it && y0 !== null ? (
        <Animated.View
          key={tips.tip!}
          entering={FadeInUp.duration(260)}
          exiting={FadeOutUp.duration(220)}
          pointerEvents="none"
          style={{ position: 'absolute', top: topY + 62 * k - y0, left: 18 * k, right: 18 * k, zIndex: 90, backgroundColor: '#FFFFFF', borderRadius: 18 * k, paddingVertical: 10 * k, paddingHorizontal: 12 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, borderWidth: 2 * k, borderColor: '#EADBC3' }}
        >
          <View style={{ width: art, height: art, alignItems: 'center', justifyContent: 'center' }}>{it.art(art)}</View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{t(it.title)}</Text>
            <Text style={{ fontFamily: heavyFont, fontSize: 13.5 * k, lineHeight: (lang === 'ar' ? 23 : 18) * k, color: C.brownMid, textAlign: isRTL ? 'right' : 'left' }}>{t(it.line)}</Text>
          </View>
        </Animated.View>
      ) : null}
    </>
  );
}

/** How to play's pop-ups for a game's regular things (Yazan 2026-12-14): one card after another once `run` is on
 * (the lessons are done), then onEnd. Shown every time How to play is played. */
export function HowToTips({ k, run, ids, things, onEnd }: { k: number; run: boolean; ids: readonly string[]; things: Record<string, NewThing>; onEnd?: () => void }) {
  const { t, heavyFont, lang } = useI18n();
  const [i, setI] = useState(0);
  useEffect(() => { if (run && i >= ids.length) onEnd?.(); }, [run, i]); // eslint-disable-line react-hooks/exhaustive-deps
  const it = run && i < ids.length ? things[ids[i]] : null;
  if (!it) return null;
  const size = 104 * k;
  const next = () => setI((x) => x + 1);
  return (
    <Sheet key={ids[i]} k={k} onClose={next}>
      <SheetTitle k={k}>{t(it.title)}</SheetTitle>
      <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>{it.art(size)}</View>
      <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: C.brownDark, textAlign: 'center', marginHorizontal: 8 * k }}>{t(it.line)}</Text>
      <BigButton k={k} tone="yellow" label={t('ok')} onPress={next} />
    </Sheet>
  );
}
