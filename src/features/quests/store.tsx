import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CHAR_BY_ID, CHARACTERS, type CharId } from '@/features/characters/data';
import { usePlayer } from '@/features/characters/store';
import { useWallet } from '@/features/game/wallet';
import { useGameProgress } from '@/features/games/progress';
import type { GameId } from '@/features/games/ids';
import { useAlbums } from '@/features/albums/store';
import { useLevel } from '@/features/level/store';
import { pushNotice } from '@/features/notice/bus';
import { listen } from './bus';
import {
  CHAIN, DAILY_SPARKS, chainMission, chainSteps, dailyMission, lookMission, missionSkins, missionWeapons, stateStep, step,
  type Kind, type Mission, type QEvent, type StateNow, type Tracked,
} from './data';

export type LookKind = 'skin' | 'weapon';
/** one character's next skin or weapon: i = index in its mission-look list; m = null when every one is unlocked */
export type LookChain = { i: number; m: Mission | null; reroll: number };
export type QuestSave = {
  /** the next character to unlock: step = steps done, m = the running step (null when all steps are done: claim) */
  chain: { char: CharId | null; step: number; m: Mission | null; used: Kind[]; lastGame?: GameId; reroll: number };
  looks: Partial<Record<CharId, { skin: LookChain; weapon: LookChain }>>;
  daily: { day: string; list: { m: Mission; claimed?: boolean; swapped?: boolean }[] };
};
const KEY = 'nr.quests.v1';
const EMPTY: QuestSave = { chain: { char: null, step: 0, m: null, used: [], reroll: 0 }, looks: {}, daily: { day: '', list: [] } };

/** what a quest card points at */
export type Target = { type: 'chain' } | { type: 'look'; char: CharId; kind: LookKind } | { type: 'daily'; slot: number };

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const isDone = (m: Mission | null | undefined) => !!m && m.have >= m.n;

export { track } from './bus';

type Ctx = {
  save: QuestSave;
  ready: boolean;
  /** missions finished and waiting to be claimed (the Home badge) */
  claimable: number;
  /** after the ad: a new mission of the same difficulty (progress starts over). Daily: once per quest per day. */
  swap: (t: Target) => void;
  claimChain: () => CharId | null;
  claimLook: (char: CharId, kind: LookKind) => string | null;
  claimDaily: (slot: number) => boolean;
};
const C = createContext<Ctx | null>(null);

export function QuestsProvider({ children }: { children: ReactNode }) {
  const { player, ready: playerReady, unlockChar, unlockLook, setProgress } = usePlayer();
  const { addSparks } = useWallet();
  const { level: moonLevel } = useGameProgress('moon-camp');
  const modesOpen = (moonLevel ?? 0) >= 5;
  const [save, setSave] = useState<QuestSave>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<QuestSave>(EMPTY);
  const ctxRef = useRef({ player, modesOpen });
  ctxRef.current = { player, modesOpen };
  // what the state missions check (player level, characters owned, finished photos)
  const { level, ready: levelReady } = useLevel();
  const { save: albums } = useAlbums();
  const now: StateNow = { level, chars: player.owned.length, photos: albums.done.length };
  const nowRef = useRef(now);
  nowRef.current = now;

  const commit = useCallback((n: QuestSave) => {
    ref.current = n;
    setSave(n);
    AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => { if (v) { const s = { ...EMPTY, ...(JSON.parse(v) as Partial<QuestSave>) }; ref.current = s; setSave(s); } })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  /**
   * Fills in what should be running: the next character's chain (after the first game), a skin and a weapon mission
   * for every owned character, and today's 3 daily quests. Never touches a mission already running.
   */
  const fill = useCallback((s: QuestSave): QuestSave => {
    const { player: p, modesOpen: open } = ctxRef.current;
    let n = s;
    if (p.firstGame) {
      // next character: the weakest one not owned yet
      if (!n.chain.char || p.owned.includes(n.chain.char)) {
        const next = CHAIN.find((id) => !p.owned.includes(id)) ?? null;
        n = { ...n, chain: next ? { char: next, step: 0, m: chainMission(next, 0, [], undefined), used: [], reroll: 0 } : { ...EMPTY.chain } };
        if (n.chain.m) n.chain.used = [n.chain.m.kind];
      }
      // looks of every owned character
      const looks = { ...n.looks };
      let changed = false;
      for (const id of p.owned) {
        if (looks[id]) continue;
        const have = p.chars[id]?.looks ?? [];
        const si = missionSkins(id).findIndex((l) => !have.includes(l));
        const wi = missionWeapons(id).findIndex((l) => !have.includes(l));
        looks[id] = {
          skin: { i: si < 0 ? missionSkins(id).length : si, m: si < 0 ? null : lookMission(id, 'skin', si, undefined), reroll: 0 },
          weapon: { i: wi < 0 ? missionWeapons(id).length : wi, m: wi < 0 ? null : lookMission(id, 'weapon', wi, undefined), reroll: 0 },
        };
        changed = true;
      }
      if (changed) n = { ...n, looks };
    }
    // a new day: 3 new daily quests
    const day = today();
    if (n.daily.day !== day) {
      const list: QuestSave['daily']['list'] = [];
      for (let slot = 0; slot < 3; slot++) list.push({ m: dailyMission(day, slot, open, list.map((x) => x.m.kind)) });
      n = { ...n, daily: { day, list } };
    }
    return n;
  }, []);

  // keep missions filled as the player changes (first game, new characters) and when a day turns
  useEffect(() => {
    if (!loaded || !playerReady) return;
    const n = fill(ref.current);
    if (n !== ref.current) commit(n);
  }, [loaded, playerReady, player.firstGame, player.owned.length, fill, commit]);
  useEffect(() => {
    if (!loaded) return;
    const id = setInterval(() => { const n = fill(ref.current); if (n !== ref.current) commit(n); }, 60_000);
    return () => clearInterval(id);
  }, [loaded, fill, commit]);

  /** a chain step that just finished: the next step starts at once; the last one waits for Claim */
  const chainDone = (s: QuestSave, m: Mission): QuestSave => {
    const ch = s.chain;
    if (!ch.char) return s;
    const stepNo = ch.step + 1;
    setProgress(ch.char, stepNo);
    if (stepNo < chainSteps(ch.char)) {
      pushNotice({ kind: 'step' });
      const nm = chainMission(ch.char, stepNo, ch.used, m.game ?? ch.lastGame);
      return { ...s, chain: { ...ch, step: stepNo, m: nm, used: [...ch.used, nm.kind], lastGame: m.game ?? ch.lastGame, reroll: 0 } };
    }
    pushNotice({ kind: 'char', char: ch.char });
    return { ...s, chain: { ...ch, step: stepNo, m } };
  };
  /** state missions brought up to the current values (a new chain step may already be met: it is checked again) */
  const applyState = (s0: QuestSave): QuestSave => {
    let s = s0;
    for (let guard = 0; guard < 12; guard++) {
      const ch = s.chain;
      if (!ch.char || !ch.m || isDone(ch.m)) break;
      const m = stateStep(ch.m, nowRef.current);
      if (m === ch.m) break;
      s = isDone(m) ? chainDone(s, m) : { ...s, chain: { ...ch, m } };
    }
    return s;
  };

  // events
  useEffect(() => listen((raw: QEvent) => {
    if (!loaded) return;
    const p = ctxRef.current.player;
    const e: Tracked = { ...raw, char: p.main && p.main in CHAR_BY_ID ? p.main : 'bibo' };
    let s = fill(ref.current);
    // character chain: steps move on by themselves; the last one waits for Claim
    const ch = s.chain;
    if (ch.char && ch.m && !isDone(ch.m)) {
      const m = step(ch.m, e);
      if (m !== ch.m) s = isDone(m) ? chainDone(s, m) : { ...s, chain: { ...ch, m } };
    }
    // skins and weapons: only the main character's count (Yazan 2026-12-03)
    const mine = s.looks[e.char];
    if (mine) {
      let next = mine;
      for (const kind of ['skin', 'weapon'] as const) {
        const lc = next[kind];
        if (!lc.m || isDone(lc.m)) continue;
        const m = step(lc.m, e);
        if (m === lc.m) continue;
        next = { ...next, [kind]: { ...lc, m } };
        if (isDone(m)) pushNotice({ kind: 'mission' });
      }
      if (next !== mine) s = { ...s, looks: { ...s.looks, [e.char]: next } };
    }
    // daily quests
    const list = s.daily.list.map((d) => {
      if (isDone(d.m)) return d;
      const m = step(d.m, e);
      if (m === d.m) return d;
      if (isDone(m)) pushNotice({ kind: 'daily' });
      return { ...d, m };
    });
    if (list.some((d, i) => d !== s.daily.list[i])) s = { ...s, daily: { ...s.daily, list } };
    s = applyState(s);
    if (s !== ref.current) commit(s);
  }), [loaded, fill, commit, setProgress]); // eslint-disable-line react-hooks/exhaustive-deps

  // state missions: when the level, the characters or the photos change (and once the saves are in)
  useEffect(() => {
    if (!loaded || !playerReady || !levelReady) return;
    const s = applyState(fill(ref.current));
    if (s !== ref.current) commit(s);
  }, [loaded, playerReady, levelReady, now.level, now.chars, now.photos]); // eslint-disable-line react-hooks/exhaustive-deps

  const swap = useCallback((t: Target) => {
    const s = ref.current;
    if (t.type === 'chain') {
      const ch = s.chain;
      if (!ch.char || !ch.m || isDone(ch.m)) return;
      const used = ch.used.slice(0, -1);
      const m = chainMission(ch.char, ch.step, [...used, ch.m.kind], ch.m.game ?? ch.lastGame, ch.reroll + 1);
      commit({ ...s, chain: { ...ch, m, used: [...used, m.kind], reroll: ch.reroll + 1 } });
    } else if (t.type === 'look') {
      const L = s.looks[t.char];
      const lc = L?.[t.kind];
      if (!L || !lc?.m || isDone(lc.m)) return;
      const m = lookMission(t.char, t.kind, lc.i, lc.m.kind, lc.reroll + 1);
      commit({ ...s, looks: { ...s.looks, [t.char]: { ...L, [t.kind]: { ...lc, m, reroll: lc.reroll + 1 } } } });
    } else {
      const d = s.daily.list[t.slot];
      if (!d || d.swapped || isDone(d.m)) return;
      const m = dailyMission(s.daily.day, t.slot, ctxRef.current.modesOpen, s.daily.list.map((x) => x.m.kind), 1);
      const list = s.daily.list.map((x, i) => (i === t.slot ? { m, swapped: true } : x));
      commit({ ...s, daily: { ...s.daily, list } });
    }
  }, [commit]);

  const claimChain = useCallback(() => {
    const s = ref.current;
    const id = s.chain.char;
    if (!id || s.chain.step < chainSteps(id)) return null;
    unlockChar(id);
    // the next character's chain starts at once (fill sees the new owner on the next render too)
    commit({ ...s, chain: { ...EMPTY.chain } });
    return id;
  }, [commit, unlockChar]);

  const claimLook = useCallback((char: CharId, kind: LookKind) => {
    const s = ref.current;
    const L = s.looks[char];
    const lc = L?.[kind];
    if (!L || !lc?.m || !isDone(lc.m)) return null;
    const list = kind === 'skin' ? missionSkins(char) : missionWeapons(char);
    const look = list[lc.i];
    unlockLook(char, look);
    const i = lc.i + 1;
    const m = i < list.length ? lookMission(char, kind, i, lc.m.kind) : null;
    commit({ ...s, looks: { ...s.looks, [char]: { ...L, [kind]: { i, m, reroll: 0 } } } });
    return look;
  }, [commit, unlockLook]);

  const claimDaily = useCallback((slot: number) => {
    const s = ref.current;
    const d = s.daily.list[slot];
    if (!d || d.claimed || !isDone(d.m)) return false;
    addSparks(DAILY_SPARKS);
    commit({ ...s, daily: { ...s.daily, list: s.daily.list.map((x, i) => (i === slot ? { ...x, claimed: true } : x)) } });
    return true;
  }, [commit, addSparks]);

  const claimable = useMemo(() => {
    let n = 0;
    if (save.chain.char && save.chain.step >= chainSteps(save.chain.char)) n++;
    for (const id of player.owned) {
      const L = save.looks[id];
      if (isDone(L?.skin.m)) n++;
      if (isDone(L?.weapon.m)) n++;
    }
    n += save.daily.list.filter((d) => isDone(d.m) && !d.claimed).length;
    return n;
  }, [save, player.owned]);

  const value = useMemo(
    () => ({ save, ready: loaded, claimable, swap, claimChain, claimLook, claimDaily }),
    [save, loaded, claimable, swap, claimChain, claimLook, claimDaily],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useQuests() {
  const v = useContext(C);
  if (!v) throw new Error('useQuests outside QuestsProvider');
  return v;
}

/** the characters in the order the Quests page lists their looks: main first, then the grid order */
export function looksOrder(owned: CharId[], main?: CharId) {
  const list = CHARACTERS.map((c) => c.id).filter((id) => owned.includes(id));
  return main && list.includes(main) ? [main, ...list.filter((x) => x !== main)] : list;
}
