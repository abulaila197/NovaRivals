import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { BigButton, Sheet, SheetTitle } from '@/features/game/ui';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';

/**
 * New-thing tips (Yazan 2026-12-06, all games): the first time a new piece, tile or meteor shows up, a small card says
 * what it does (title, picture, one line, OK). Each tip shows once per player (saved per game). Board games show it
 * when the board opens; the fast games (Meteor Slash, Sky Tower) pause while it is open.
 */
export type NewThing = { title: StringKey; line: StringKey; art: (size: number) => ReactNode };

const keyOf = (game: string) => `nr.tips.${game}.v1`;

/** the tips of one game: show(ids) queues the ones not seen yet; `open` while a card is up */
export function useNewThings(game: string, off = false) {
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
  /** queues the tips of these things (once each, ever) */
  const show = (ids: string[]) => {
    if (off || !ids.length) return;
    const go = () => {
      const s = seen.current!;
      const todo = [...new Set(ids)].filter((id) => !s.has(id));
      if (!todo.length) return;
      todo.forEach((id) => s.add(id));
      AsyncStorage.setItem(keyOf(game), JSON.stringify([...s])).catch(() => {});
      setQueue((q) => [...q, ...todo]);
    };
    if (seen.current) go(); else load().then(go);
  };
  const next = () => setQueue((q) => q.slice(1));
  return { tip: queue[0] ?? null, open: queue.length > 0, show, next };
}

/** the card for the tip at the front of the queue (null when none) */
export function NewThingSheet({ k, tips, things }: { k: number; tips: ReturnType<typeof useNewThings>; things: Record<string, NewThing> }) {
  const { t, heavyFont, lang } = useI18n();
  const it = tips.tip ? things[tips.tip] : null;
  // a tip with no card (unknown id) is skipped
  useEffect(() => { if (tips.tip && !it) tips.next(); }, [tips.tip]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!it) return null;
  const size = 104 * k;
  return (
    <Sheet key={tips.tip!} k={k} onClose={tips.next}>
      <SheetTitle k={k}>{t(it.title)}</SheetTitle>
      <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>{it.art(size)}</View>
      <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: C.brownDark, textAlign: 'center', marginHorizontal: 8 * k }}>{t(it.line)}</Text>
      <BigButton k={k} tone="yellow" label={t('ok')} onPress={tips.next} />
    </Sheet>
  );
}
