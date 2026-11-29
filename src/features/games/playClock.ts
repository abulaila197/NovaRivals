import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** True while the app is open on screen (a ref, so clocks can read it every tick without re-rendering). */
export function useAppActive() {
  const active = useRef(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { active.current = s === 'active'; });
    return () => sub.remove();
  }, []);
  return active;
}

/**
 * A board's play time in seconds that stops while the app is in the background (Yazan 2026-11-29: a phone call in
 * the middle of a Free play board no longer counts as solving time).
 */
export function usePlayClock() {
  const c = useRef({ sum: 0, from: Date.now() as number | null });
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      const k = c.current;
      if (s === 'active') { if (k.from === null) k.from = Date.now(); }
      else if (k.from !== null) { k.sum += Date.now() - k.from; k.from = null; }
    });
    return () => sub.remove();
  }, []);
  const api = useRef({
    /** seconds played so far */
    now: () => { const k = c.current; return (k.sum + (k.from === null ? 0 : Date.now() - k.from)) / 1000; },
    reset: () => { c.current = { sum: 0, from: AppState.currentState === 'active' || AppState.currentState === 'unknown' ? Date.now() : null }; },
  });
  return api.current;
}
