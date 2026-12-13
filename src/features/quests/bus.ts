import type { QEvent } from './data';

/** Game code reports what the player did with track(); the quests and the player level listen. Kept apart so any
 * module can import it without pulling in the providers. */
const sinks = new Set<(e: QEvent) => void>();
export function track(e: QEvent) { sinks.forEach((f) => f(e)); }
/** returns the stop function */
export function listen(f: (e: QEvent) => void) { sinks.add(f); return () => { sinks.delete(f); }; }

// screenshot / test builds only: lets the test script report events
if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrTrack?: typeof track }).__nrTrack = track;
