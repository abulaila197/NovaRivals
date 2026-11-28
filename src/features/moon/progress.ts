import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/**
 * Moon Camp free play: the level (0-based, grows forever) and the free-play rank (Yazan 2026-11-28: a rank that
 * goes up and down, like Zoodoku; just the rank, nothing else). Lower is better. A cleared board moves you up (more
 * for big boards, quick play and no mistakes); restarting after losing all hearts moves you down. The higher you
 * are, the harder each step is.
 */
const KEY = 'nr.moon.v1';
export const START_RANK = 48210;
/** score: free-play points, the number shown next to the game on the Free play page (Yazan 2026-11-28). */
/** taught = How to play was shown (the first time Moon Camp is opened from Free play). */
type Saved = { level: number; rank: number; score: number; taught: boolean };

export function rankAfterWin(rank: number, n: number, seconds: number, mistakes: number) {
  const par = n * n * 1.6 + 10;
  const speed = Math.max(0.5, Math.min(2, par / Math.max(1, seconds)));
  const pct = 0.012 * speed * (n / 8) * Math.max(0.3, 1 - 0.2 * mistakes);
  return Math.max(1, rank - Math.max(1, Math.round(rank * pct)));
}
export function rankAfterLoss(rank: number) {
  return rank + Math.round(rank * 0.006) + 3;
}

let cache: Saved | null = null;
const subs = new Set<(s: Saved) => void>();
function write(s: Saved) {
  cache = s;
  AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  subs.forEach((f) => f(s));
}

export function useMoonProgress() {
  const [s, setS] = useState<Saved | null>(cache);
  useEffect(() => {
    subs.add(setS);
    if (!cache) {
      AsyncStorage.getItem(KEY)
        .then((v) => { const p = v ? (JSON.parse(v) as Partial<Saved>) : {}; cache = { level: p.level ?? 0, rank: p.rank ?? START_RANK, score: p.score ?? 0, taught: p.taught ?? (p.level ?? 0) > 0 }; setS(cache); })
        .catch(() => { cache = { level: 0, rank: START_RANK, score: 0, taught: false }; setS(cache); });
    }
    return () => { subs.delete(setS); };
  }, []);
  const advance = useCallback(() => { if (cache) write({ ...cache, level: cache.level + 1 }); }, []);
  const setRank = useCallback((rank: number) => { if (cache) write({ ...cache, rank }); }, []);
  const addScore = useCallback((pts: number) => { if (cache) write({ ...cache, score: cache.score + pts }); }, []);
  const setTaught = useCallback(() => { if (cache) write({ ...cache, taught: true }); }, []);
  return { taught: s?.taught ?? false, setTaught, level: s?.level ?? null, rank: s?.rank ?? START_RANK, score: s?.score ?? 0, advance, setRank, addScore };
}
