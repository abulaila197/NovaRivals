import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import type { GameId } from './ids';

/**
 * Free play progress of one game: the level (0-based, grows forever), the free-play rank (Yazan 2026-11-28: a rank
 * that goes up and down, like Zoodoku; lower is better), the score shown next to the game on the Free play page, and
 * whether How to play was shown (the first time the game is opened from Free play). Each game keeps its own.
 */
export const PROGRESS_KEYS: Record<GameId, string> = { 'moon-camp': 'nr.moon.v1', 'star-links': 'nr.star.v1', 'fuel-up': 'nr.fuel.v1', 'meteor-slash': 'nr.slash.v1', 'crystal-rush': 'nr.crystal.v1', 'sky-tower': 'nr.sky.v1', 'power-grid': 'nr.grid.v1', 'crew-route': 'nr.route.v1', 'jet-hop': 'nr.jet.v1' };
export const START_RANK = 48210;
/** pts: score games only, all the points of every run added up (reward goals, Dec 20); starts from the saved best */
type Saved = { level: number; rank: number; score: number; taught: boolean; pts: number };

/** A cleared board moves you up: more for big boards, quick play (vs the board's par time) and no mistakes. */
export function rankAfterWin(rank: number, n: number, seconds: number, mistakes: number, par: number) {
  const speed = Math.max(0.5, Math.min(2, par / Math.max(1, seconds)));
  const pct = 0.012 * speed * (n / 8) * Math.max(0.3, 1 - 0.2 * mistakes);
  return Math.max(1, rank - Math.max(1, Math.round(rank * pct)));
}
/** Starting a board over (Moon Camp: after losing every heart) costs a little rank. */
export function rankAfterLoss(rank: number) {
  return rank + Math.round(rank * 0.006) + 3;
}
/** Round / free-play score: quicker than the board's par time is better, a mistake costs points. */
export function roundScore(seconds: number, par: number, mistakes: number, finished: boolean) {
  if (!finished) return 0;
  return Math.max(100, Math.round(1000 * Math.min(1.6, par / Math.max(seconds, 1)) - mistakes * 80));
}

const cache: Partial<Record<GameId, Saved>> = {};
const subs: Partial<Record<GameId, Set<(s: Saved) => void>>> = {};
function write(game: GameId, s: Saved) {
  cache[game] = s;
  AsyncStorage.setItem(PROGRESS_KEYS[game], JSON.stringify(s)).catch(() => {});
  subs[game]?.forEach((f) => f(s));
}

export function useGameProgress(game: GameId) {
  const [s, setS] = useState<Saved | null>(cache[game] ?? null);
  useEffect(() => {
    const set = (subs[game] ??= new Set());
    set.add(setS);
    if (!cache[game]) {
      AsyncStorage.getItem(PROGRESS_KEYS[game])
        .then((v) => { const p = v ? (JSON.parse(v) as Partial<Saved>) : {}; cache[game] = { level: p.level ?? 0, rank: p.rank ?? START_RANK, score: p.score ?? 0, taught: p.taught ?? (p.level ?? 0) > 0, pts: p.pts ?? p.score ?? 0 }; setS(cache[game] as Saved); })
        .catch(() => { cache[game] = { level: 0, rank: START_RANK, score: 0, taught: false, pts: 0 }; setS(cache[game] as Saved); });
    } else setS(cache[game] as Saved);
    return () => { set.delete(setS); };
  }, [game]);
  const upd = useCallback((f: (x: Saved) => Saved) => { const c = cache[game]; if (c) write(game, f(c)); }, [game]);
  const advance = useCallback(() => upd((c) => ({ ...c, level: c.level + 1 })), [upd]);
  const setRank = useCallback((rank: number) => upd((c) => ({ ...c, rank })), [upd]);
  const addScore = useCallback((pts: number) => upd((c) => ({ ...c, score: c.score + pts })), [upd]);
  const setTaught = useCallback(() => upd((c) => ({ ...c, taught: true })), [upd]);
  /** a score game's run: adds its points to the total; returns the total before and after (for the reward goals) */
  const addPts = useCallback((n: number) => {
    const before = cache[game]?.pts ?? 0;
    upd((c) => ({ ...c, pts: c.pts + n }));
    return { before, after: before + n };
  }, [game, upd]);
  return { taught: s?.taught ?? false, setTaught, level: s?.level ?? null, rank: s?.rank ?? START_RANK, score: s?.score ?? 0, pts: s?.pts ?? 0, advance, setRank, addScore, addPts };
}
