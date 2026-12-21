import { useFocusEffect } from 'expo-router';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { useCallback, useRef } from 'react';
import { Dimensions, Platform, type View } from 'react-native';

/**
 * Android's edge back-swipe kept off a game board (Yazan 2026-12-21: a swipe on the board's edge cells left the game).
 * Put `ref` + `onLayout` on the board; while that page is in front, both screen edges ignore the system swipe across
 * the board's middle. Android allows only 200 dp of height per edge, so a taller board is guarded in its middle.
 * The native piece (modules/nova-edge-guard) exists from build 1.0.5: on older builds this does nothing. iPhone: the
 * stack's back swipe is simply off on game screens (app/_layout), so nothing is needed here.
 */
type Mod = { set(rects: number[][]): Promise<boolean> };
const mod = Platform.OS === 'android' ? requireOptionalNativeModule<Mod>('NovaEdgeGuard') : null;
/** the strip at each edge: wider than the widest back-swipe zone Android offers (Settings > gesture sensitivity) */
const EDGE = 48;
const MAX_H = 200;

/**
 * Every guard that is mounted on the page in front, newest last. Only the newest is sent (a How to play board over a
 * paused game guards its own board; when it closes, the game's board is guarded again), because Android honours only
 * 200 dp per edge anyway.
 */
type Guard = { rects: number[][] };
const live: Guard[] = [];
let sent = '';
const sync = () => {
  const top = live[live.length - 1];
  const rects = top ? top.rects : [];
  const key = JSON.stringify(rects);
  if (key === sent) return;
  sent = key;
  mod?.set(rects).catch(() => {});
};

export function useEdgeGuard() {
  const ref = useRef<View>(null);
  const me = useRef<Guard>({ rects: [] });
  const measure = useCallback(() => {
    if (!mod) return;
    ref.current?.measureInWindow((x, y, w, h) => {
      if (!(h > 0)) return;
      const W = Dimensions.get('window').width;
      const gh = Math.min(h, MAX_H);
      const gy = y + (h - gh) / 2;
      me.current.rects = [[0, gy, EDGE, gh], [W - EDGE, gy, EDGE, gh]];
      sync();
    });
  }, []);
  useFocusEffect(useCallback(() => {
    if (!mod) return undefined;
    const g = me.current;
    live.push(g);
    if (g.rects.length) sync();
    else measure();
    return () => {
      const i = live.indexOf(g);
      if (i >= 0) live.splice(i, 1);
      sync();
    };
  }, [measure]));
  return { ref: mod ? ref : undefined, onLayout: mod ? measure : undefined };
}
