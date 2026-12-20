import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GAME_IDS, type GameId } from '@/features/games/ids';
import { PROGRESS_KEYS } from '@/features/games/progress';
import { ALL_HELPERS, rollBox, useWallet, type BoxPrize, type HelperId } from '@/features/game/wallet';
import { onNotice, pushNotice } from '@/features/notice/bus';
import { listen } from '@/features/quests/bus';
import { BIG_HELPERS, BIG_SPARKS, chestKind, LEVEL_SPARKS, levelOf, XP_DAILY, XP_MISSION, xpOf } from './xp';

/**
 * The player level (Yazan 2026-12-13). XP comes from the game events (quests/bus track) and from finished quests
 * (notice bus). Each new level gives +10 Sparks at once; every 5th level a reward chest and every 10th a big chest wait
 * in the level sheet until opened, so a level-up never stops a game.
 * A player who already played before this update starts from a level worked out from what they did (see `estimate`).
 */
/** played: games finished per game (Free play boards and runs, matches, Co-op), so level chests hold the helpers of the games you play most */
type LevelSave = { xp: number; level: number; chests: ('chest' | 'big')[]; played?: Partial<Record<GameId, number>> };
const KEY = 'nr.level.v1';

type Ctx = {
  ready: boolean;
  xp: number;
  level: number;
  /** XP into the current level / XP the next level needs */
  into: number;
  need: number;
  /** chests waiting to be opened (oldest first) */
  chests: ('chest' | 'big')[];
  /** the games played most, most first (up to `n`; Dec 20: level chests hold their helpers) */
  topGames: (n: number) => GameId[];
  /** takes the oldest chest and rolls what is in it from `set` (the caller shows it and calls claimBox) */
  openChest: (set?: HelperId[]) => BoxPrize | null;
};
const C = createContext<Ctx | null>(null);

/** what a big chest holds: 50 Sparks, 2 different helpers, 2 photo pieces */
function bigPrize(set?: HelperId[]): BoxPrize {
  const helpers = Object.fromEntries(ALL_HELPERS.map((h) => [h, 0])) as Record<HelperId, number>;
  const from = set && set.length >= BIG_HELPERS ? set : ALL_HELPERS;
  for (const h of [...from].sort(() => Math.random() - 0.5).slice(0, BIG_HELPERS)) helpers[h] = 1;
  return { helpers, sparks: BIG_SPARKS, pieces: 2 };
}

/** games played so far, for a save made before `played` was kept: Free play levels / runs of each game */
async function playedFrom(): Promise<Partial<Record<GameId, number>>> {
  const got = await AsyncStorage.multiGet(GAME_IDS.map((g) => PROGRESS_KEYS[g])).catch(() => []);
  const out: Partial<Record<GameId, number>> = {};
  GAME_IDS.forEach((g, i) => {
    try { const v = got[i]?.[1]; const n = v ? (JSON.parse(v) as { level?: number }).level ?? 0 : 0; if (n > 0) out[g] = n; } catch { /* skip */ }
  });
  return out;
}

/**
 * Starting XP from an older save (testers): Free play levels passed (12 each, close to a board with or without
 * mistakes), League days and Tournament stages played, finished photos and characters already unlocked.
 * No level rewards are given for it.
 */
async function estimate(): Promise<number> {
  const keys = [...GAME_IDS.map((g) => PROGRESS_KEYS[g]), 'nr.modes.v3', 'nr.albums.v1', 'nr.player.v1'];
  const got = Object.fromEntries(await AsyncStorage.multiGet(keys));
  const read = <T,>(k: string): T | null => { try { return got[k] ? (JSON.parse(got[k] as string) as T) : null; } catch { return null; } };
  let xp = 0;
  for (const g of GAME_IDS) xp += 12 * (read<{ level?: number }>(PROGRESS_KEYS[g])?.level ?? 0);
  const modes = read<Record<string, { leagues?: Record<string, { day?: number; done?: boolean }>; tours?: Record<string, { stage?: number; out?: boolean }> }>>('nr.modes.v3') ?? {};
  for (const m of Object.values(modes)) {
    for (const L of Object.values(m.leagues ?? {})) xp += 18 * (L.day ?? 0) + (L.done ? 50 : 0);
    for (const T of Object.values(m.tours ?? {})) xp += 18 * (T.stage ?? 0) + (T.out || (T.stage ?? 0) >= 3 ? 50 : 0);
  }
  xp += 40 * (read<{ done?: string[] }>('nr.albums.v1')?.done?.length ?? 0);
  xp += 100 * Math.max(0, (read<{ owned?: string[] }>('nr.player.v1')?.owned?.length ?? 1) - 1);
  return xp;
}

export function LevelProvider({ children }: { children: ReactNode }) {
  const { addSparks } = useWallet();
  const [save, setSave] = useState<LevelSave>({ xp: 0, level: 1, chests: [] });
  const [ready, setReady] = useState(false);
  const ref = useRef(save);
  const commit = useCallback((n: LevelSave) => {
    ref.current = n;
    setSave(n);
    AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(async (v) => {
        if (v) {
          const s = JSON.parse(v) as LevelSave;
          ref.current = s;
          setSave(s);
          if (!s.played) commit({ ...ref.current, played: await playedFrom() });
          return;
        }
        // first run with levels: start where the old progress puts the player (no rewards for those levels)
        const xp = await estimate();
        commit({ xp, level: levelOf(xp).level, chests: [], played: await playedFrom() });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [commit]);

  const addXp = useCallback((n: number) => {
    if (n <= 0) return;
    const s = ref.current;
    const xp = s.xp + n;
    const level = levelOf(xp).level;
    if (level <= s.level) { commit({ ...s, xp }); return; }
    const chests = [...s.chests];
    for (let L = s.level + 1; L <= level; L++) {
      const c = chestKind(L);
      if (c) chests.push(c);
    }
    commit({ ...s, xp, level, chests });
    addSparks(LEVEL_SPARKS * (level - s.level));
    pushNotice({ kind: 'level', level });
  }, [commit, addSparks]);

  // XP from the games and from finished quests
  const readyRef = useRef(false);
  readyRef.current = ready;
  useEffect(() => listen((e) => {
    if (!readyRef.current) return;
    if (e.t === 'free' || e.t === 'match' || e.t === 'coop') {
      const s = ref.current;
      commit({ ...s, played: { ...s.played, [e.game]: (s.played?.[e.game] ?? 0) + 1 } });
    }
    addXp(xpOf(e));
  }), [addXp, commit]);
  useEffect(() => onNotice((n) => {
    if (!readyRef.current) return;
    if (n.kind === 'daily') addXp(XP_DAILY);
    else if (n.kind === 'step' || n.kind === 'mission') addXp(XP_MISSION);
  }), [addXp]);

  const openChest = useCallback((set?: HelperId[]) => {
    const s = ref.current;
    const [first, ...rest] = s.chests;
    if (!first) return null;
    commit({ ...s, chests: rest });
    return first === 'big' ? bigPrize(set) : rollBox(set?.length ? set : ALL_HELPERS);
  }, [commit]);
  const topGames = useCallback((n: number) => {
    const played = ref.current.played ?? {};
    return (Object.keys(played) as GameId[]).filter((g) => (played[g] ?? 0) > 0).sort((a, b) => (played[b] ?? 0) - (played[a] ?? 0)).slice(0, n);
  }, []);

  const value = useMemo<Ctx>(() => {
    const { level, into, need } = levelOf(save.xp);
    return { ready, xp: save.xp, level: Math.max(level, save.level), into, need, chests: save.chests, topGames, openChest };
  }, [save, ready, topGames, openChest]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useLevel() {
  const v = useContext(C);
  if (!v) throw new Error('useLevel outside LevelProvider');
  return v;
}
