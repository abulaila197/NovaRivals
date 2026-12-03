import type { QEvent } from './data';

/** Game code reports what the player did with track(); the quests provider listens. Kept apart so any module can
 * import it without pulling in the provider. */
let sink: ((e: QEvent) => void) | null = null;
export function track(e: QEvent) { sink?.(e); }
export function listen(f: ((e: QEvent) => void) | null) { sink = f; }
