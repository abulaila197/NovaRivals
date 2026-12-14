import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Tap log (Yazan 2026-12-14: a game card sometimes needs two taps to open, and the cause is not seen on the web build).
 * Each step of opening a game is written here with its time: the finger down and up on the card, the press, the Sparks
 * gate, the page change and the game page mounting. The last 80 steps stay on the phone; Admin > Tap log shares them.
 * Cheap: one small array in memory, saved at most once a second.
 */
export const TAP_LOG_KEY = 'nr.taplog.v1';
const MAX = 80;
let rows: string[] = [];
let loaded = false;
let saveAt = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const t0 = Date.now();

function save() {
  timer = null;
  saveAt = Date.now();
  AsyncStorage.setItem(TAP_LOG_KEY, JSON.stringify(rows)).catch(() => {});
}

/** writes one step: what happened, and where */
export function tapLog(what: string) {
  const now = new Date();
  const hh = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}.${String(now.getMilliseconds()).padStart(3, '0')}`;
  const add = () => {
    rows.push(`${hh} +${((Date.now() - t0) / 1000).toFixed(2)}s ${what}`);
    if (rows.length > MAX) rows = rows.slice(-MAX);
    if (!timer) timer = setTimeout(save, Math.max(0, 1000 - (Date.now() - saveAt)));
  };
  if (loaded) add();
  else readTapLog().then(add);
}

/** the saved steps, oldest first */
export async function readTapLog(): Promise<string[]> {
  if (!loaded) {
    try {
      const old = JSON.parse((await AsyncStorage.getItem(TAP_LOG_KEY)) ?? '[]') as string[];
      if (!loaded) rows = [...old, ...rows].slice(-MAX);
    } catch { /* a broken log starts again */ }
    loaded = true;
  }
  return rows;
}

export function clearTapLog() {
  rows = [];
  AsyncStorage.removeItem(TAP_LOG_KEY).catch(() => {});
}
