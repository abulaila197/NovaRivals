import { Children, useEffect, useState, type ReactNode } from 'react';

/**
 * Builds a long screen in steps (Dec 20 no-hitch plan): building every part of a big screen in one go held the app for
 * 100-600 ms (Admin, Albums, Shop) while nothing could move. The first `first` children are built at once, then
 * `per` more on each following frame, so every frame stays short and the top of the screen shows straight away.
 */
export function Staged({ children, first = 1, per = 1 }: { children: ReactNode; first?: number; per?: number }) {
  const list = Children.toArray(children);
  const [n, setN] = useState(first);
  useEffect(() => {
    if (n >= list.length) return;
    const raf = requestAnimationFrame(() => setN((x) => x + per));
    return () => cancelAnimationFrame(raf);
  }, [n, list.length, per]);
  return <>{list.slice(0, n)}</>;
}
