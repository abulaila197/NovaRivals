import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CharId } from './data';

/** What the player owns and picked for each character. Saved on the phone only (the app is fully offline). */
export type CharState = { name?: string; skin: string; weapon: string; score: number };
/**
 * main = the character shown big on the home screen.
 * firstGame = the first game is done. Before it the player owns nobody and home shows Sovereign; the first game
 * gives Bibo, who then shows on home (Yazan 2026-11-27).
 */
export type Player = { main?: CharId; firstGame?: boolean; owned: CharId[]; progress: Partial<Record<CharId, number>>; chars: Partial<Record<CharId, CharState>> };

const KEY = 'nr.player.v1';
const START: Player = { owned: [], progress: {}, chars: {} };
const BLANK: CharState = { skin: 'classic', weapon: 'none', score: 0 };

type Ctx = {
  player: Player;
  ready: boolean;
  charState: (id: CharId) => CharState;
  update: (id: CharId, patch: Partial<CharState>) => void;
  setMain: (id: CharId) => void;
  /** call when the first game ends: gives Bibo and puts him on home */
  finishFirstGame: () => void;
};
const C = createContext<Ctx | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player>(START);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => { if (v) setPlayer({ ...START, ...(JSON.parse(v) as Player) }); })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const save = useCallback((p: Player) => { AsyncStorage.setItem(KEY, JSON.stringify(p)).catch(() => {}); }, []);
  const charState = useCallback(
    (id: CharId): CharState => ({ ...BLANK, ...player.chars[id] }),
    [player],
  );
  const update = useCallback(
    (id: CharId, patch: Partial<CharState>) =>
      setPlayer((p) => {
        const cur = { ...BLANK, ...p.chars[id] };
        const next = { ...p, chars: { ...p.chars, [id]: { ...cur, ...patch } } };
        save(next);
        return next;
      }),
    [save],
  );
  const setMain = useCallback(
    (id: CharId) =>
      setPlayer((p) => {
        const next = { ...p, main: id };
        save(next);
        return next;
      }),
    [save],
  );
  const finishFirstGame = useCallback(
    () =>
      setPlayer((p) => {
        if (p.firstGame) return p;
        const next: Player = { ...p, firstGame: true, main: 'bibo', owned: p.owned.includes('bibo') ? p.owned : ['bibo', ...p.owned], chars: { ...p.chars, bibo: { ...BLANK, ...p.chars.bibo } } };
        save(next);
        return next;
      }),
    [save],
  );
  const value = useMemo(() => ({ player, ready, charState, update, setMain, finishFirstGame }), [player, ready, charState, update, setMain, finishFirstGame]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function usePlayer() {
  const v = useContext(C);
  if (!v) throw new Error('usePlayer outside PlayerProvider');
  return v;
}
