import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CharId } from './data';

/** What the player owns and picked for each character. Saved on the phone only (the app is fully offline). */
export type CharState = { name?: string; skin: string; weapon: string; colour: number; weaponColour: number; score: number };
export type Player = { owned: CharId[]; progress: Partial<Record<CharId, number>>; chars: Partial<Record<CharId, CharState>> };

const KEY = 'nr.player.v1';
const START: Player = { owned: ['bibo'], progress: {}, chars: { bibo: { skin: 'classic', weapon: 'w1', colour: 0, weaponColour: 0, score: 0 } } };

type Ctx = {
  player: Player;
  ready: boolean;
  charState: (id: CharId) => CharState;
  update: (id: CharId, patch: Partial<CharState>) => void;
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
    (id: CharId): CharState => ({ skin: 'classic', weapon: 'w1', colour: 0, weaponColour: 0, score: 0, ...player.chars[id] }),
    [player],
  );
  const update = useCallback(
    (id: CharId, patch: Partial<CharState>) =>
      setPlayer((p) => {
        const cur = { skin: 'classic', weapon: 'w1', colour: 0, weaponColour: 0, score: 0, ...p.chars[id] };
        const next = { ...p, chars: { ...p.chars, [id]: { ...cur, ...patch } } };
        save(next);
        return next;
      }),
    [save],
  );
  const value = useMemo(() => ({ player, ready, charState, update }), [player, ready, charState, update]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function usePlayer() {
  const v = useContext(C);
  if (!v) throw new Error('usePlayer outside PlayerProvider');
  return v;
}
