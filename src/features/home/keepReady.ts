import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback } from 'react';

/**
 * Dec 20 (Yazan: Albums and Characters still showed worst frames in the 100s): opening them used to build the whole
 * page in the frame after the tap. Like big games keep their menus built, Home now builds these pages quietly in the
 * background once it has settled (React Navigation "preload": the page is made off screen and the next push shows that
 * same page instantly). Opening one uses it up, so every return to Home makes it ready again. A page that is already
 * ready or open is left alone (preloading it again would build it a second time).
 */
const READY = [
  { href: '/characters', name: 'characters/index' },
  { href: '/albums', name: 'albums/index' },
] as const;
let first = true;

export function useKeepMenusReady() {
  const nav = useNavigation();
  useFocusEffect(
    useCallback(() => {
      // the first time waits for the Home intro to finish; later returns only for the page change to end
      const ids: ReturnType<typeof setTimeout>[] = [];
      const wait = first ? 4500 : 900;
      first = false;
      READY.forEach((r, i) => {
        ids.push(setTimeout(() => {
          const st = nav.getState() as { routes?: { name: string }[]; preloadedRoutes?: { name: string }[] } | undefined;
          if (!st) return;
          const has = (l?: { name: string }[]) => !!l?.some((x) => x.name === r.name);
          if (has(st.routes) || has(st.preloadedRoutes)) return;
          try { router.prefetch(r.href); } catch {}
        }, wait + i * 700));
      });
      return () => ids.forEach(clearTimeout);
    }, [nav]),
  );
}
