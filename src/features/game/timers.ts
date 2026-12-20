import { useEffect, useMemo, useRef, type DependencyList } from 'react';

/**
 * Timers that end with their screen (Yazan 2026-12-13: two crashes between levels). A board's "a moment later" steps
 * (the solved call after the win flash, a mistake clearing, a helper landing) were plain setTimeouts: after a level
 * change or leaving the game they still ran on the old board. These are all cleared when the screen closes, and when
 * any of `deps` changes (pass the level, so nothing from the last board runs on the next one).
 */
export function useTimers(deps: DependencyList = []) {
  const ids = useRef(new Set<ReturnType<typeof setTimeout>>());
  const api = useMemo(() => ({
    /** like setTimeout(fn, ms), but cleared with the screen */
    after(fn: () => void, ms = 0) {
      const id = setTimeout(() => { ids.current.delete(id); fn(); }, ms);
      ids.current.add(id);
      return id;
    },
    clear() {
      for (const id of ids.current) clearTimeout(id);
      ids.current.clear();
    },
  }), []);
  useEffect(() => api.clear, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return api;
}
