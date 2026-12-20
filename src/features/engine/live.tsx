import { useEffect, useState, type ReactNode } from 'react';
import { debugFlags } from '@/features/admin/debug';

/**
 * A number (or any value) that changes often during play, like a score, a floor or a clock (Yazan 2026-12-07: smooth
 * games). Setting it redraws only the small parts that show it (LiveView), never the game screen around them.
 */
export class Live<T> {
  private subs = new Set<() => void>();
  constructor(public v: T) {}
  set(v: T) {
    if (Object.is(v, this.v)) return;
    this.v = v;
    // drop finder switch 'Score and pop-up words off': the value is kept, the views showing it don't update
    if (debugFlags().noHud) return;
    this.subs.forEach((f) => f());
  }
  subscribe(f: () => void) {
    this.subs.add(f);
    return () => { this.subs.delete(f); };
  }
}

/** one Live for the life of a component */
export function useLive<T>(init: T): Live<T> {
  const [l] = useState(() => new Live(init));
  return l;
}

/** the current value; the component using it redraws when it changes */
export function useLiveValue<T>(live: Live<T>): T {
  const [, redraw] = useState(0);
  useEffect(() => live.subscribe(() => redraw((n) => n + 1)), [live]);
  return live.v;
}

/** draws `children(value)`; only this redraws when the value changes */
export function LiveView<T>({ live, children }: { live: Live<T>; children: (v: T) => ReactNode }) {
  const v = useLiveValue(live);
  return <>{children(v)}</>;
}

/** a short-lived list (score words, combo lines): each item leaves `ms` after the one before it left. Only this list
 *  redraws when words come and go, never the game field around it. */
export function LiveList<T>({ live, ms, children }: { live: Live<T[]>; ms: number; children: (items: T[]) => ReactNode }) {
  const items = useLiveValue(live);
  useEffect(() => {
    if (!items.length) return;
    const id = setTimeout(() => live.set(live.v.slice(1)), ms);
    return () => clearTimeout(id);
  }, [items, live, ms]);
  return <>{children(items)}</>;
}
