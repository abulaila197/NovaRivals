import type { CharId } from '@/features/characters/data';

/**
 * Small notices at the top of the screen (Yazan 2026-12-13): a daily quest, a character step, a mission, a new level,
 * a character ready to claim. Anything can push one; the notice bar shows them one after another.
 */
export type Notice =
  | { kind: 'daily' }
  | { kind: 'step' }
  | { kind: 'mission' }
  | { kind: 'char'; char: CharId }
  | { kind: 'level'; level: number };

const subs = new Set<(n: Notice) => void>();
export function pushNotice(n: Notice) { subs.forEach((f) => f(n)); }
export function onNotice(f: (n: Notice) => void) { subs.add(f); return () => { subs.delete(f); }; }

// screenshot / test builds only
if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrNotice?: typeof pushNotice }).__nrNotice = pushNotice;
