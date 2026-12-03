import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useWallet } from '@/features/game/wallet';
import { track } from '@/features/quests/bus';
import { ALL_PHOTOS, PHOTO_BY_ID, REPEAT_SPARKS, finishSparks, pieceCount, repeatChance, type PhotoDef } from './data';

/** got: pieces won per photo; placed: pieces put on the board; done: finished photos whose Sparks were collected */
export type AlbumsSave = { got: Record<string, number[]>; placed: Record<string, number[]>; done: string[] };
const KEY = 'nr.albums.v1';
const EMPTY: AlbumsSave = { got: {}, placed: {}, done: [] };

/** what one won piece turned into */
export type Drop = { kind: 'piece'; photo: string; index: number } | { kind: 'repeat'; sparks: number };

type Ctx = {
  save: AlbumsSave;
  /** the photo new pieces go to (the first one not fully collected), null when every photo is collected */
  current: PhotoDef | null;
  /** pieces won but not placed yet, over all photos (the Home badge) */
  waiting: number;
  /** adds n won pieces (repeats pay Sparks at once) and returns what each became */
  grant: (n: number) => Drop[];
  place: (photo: string, index: number) => void;
  /** collects a finished photo's Sparks once; returns the Sparks paid (0 when not finished or already collected) */
  claim: (photo: string) => number;
};
const C = createContext<Ctx | null>(null);

/**
 * A save fitted to today's albums: photos can be added and grids re-spread later (Yazan 2026-12-03), so pieces of
 * photos that no longer exist, or past a photo's current piece count, are dropped. Finished photos stay finished.
 */
const fit = (raw: Partial<AlbumsSave>): AlbumsSave => {
  const clean = (m: Record<string, number[]> | undefined) => {
    const out: Record<string, number[]> = {};
    for (const [id, list] of Object.entries(m ?? {})) {
      const p = PHOTO_BY_ID[id];
      if (p && Array.isArray(list)) out[id] = [...new Set(list.filter((i) => Number.isInteger(i) && i >= 0 && i < pieceCount(p)))];
    }
    return out;
  };
  const got = clean(raw.got);
  const placed = clean(raw.placed);
  for (const id of Object.keys(placed)) placed[id] = placed[id].filter((i) => got[id]?.includes(i));
  const done = (raw.done ?? []).filter((id) => PHOTO_BY_ID[id]);
  for (const id of done) got[id] = placed[id] = Array.from({ length: pieceCount(PHOTO_BY_ID[id]) }, (_, i) => i);
  return { got, placed, done };
};

const currentOf = (s: AlbumsSave) => ALL_PHOTOS.find((p) => (s.got[p.id]?.length ?? 0) < pieceCount(p)) ?? null;

export function AlbumsProvider({ children }: { children: ReactNode }) {
  const { addSparks } = useWallet();
  const [save, setSave] = useState<AlbumsSave>(EMPTY);
  // the latest save, so wins granted one after another in the same moment all see each other
  const ref = useRef<AlbumsSave>(EMPTY);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (!v) return;
        const s = fit(JSON.parse(v) as Partial<AlbumsSave>);
        ref.current = s;
        setSave(s);
      })
      .catch(() => {});
  }, []);
  const commit = useCallback((s: AlbumsSave) => {
    ref.current = s;
    setSave(s);
    AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, []);

  const grant = useCallback(
    (n: number) => {
      if (n <= 0) return [];
      let s = ref.current;
      const drops: Drop[] = [];
      let sparks = 0;
      for (let k = 0; k < n; k++) {
        const p = currentOf(s);
        const have = p ? (s.got[p.id] ?? []) : [];
        if (!p || (have.length > 0 && Math.random() < repeatChance(have.length, pieceCount(p)))) {
          drops.push({ kind: 'repeat', sparks: REPEAT_SPARKS });
          sparks += REPEAT_SPARKS;
          continue;
        }
        const missing = Array.from({ length: pieceCount(p) }, (_, i) => i).filter((i) => !have.includes(i));
        const index = missing[Math.floor(Math.random() * missing.length)];
        s = { ...s, got: { ...s.got, [p.id]: [...have, index] } };
        drops.push({ kind: 'piece', photo: p.id, index });
      }
      commit(s);
      if (sparks) addSparks(sparks);
      return drops;
    },
    [commit, addSparks],
  );

  const place = useCallback(
    (photo: string, index: number) => {
      const s = ref.current;
      if (!(s.got[photo] ?? []).includes(index) || (s.placed[photo] ?? []).includes(index)) return;
      commit({ ...s, placed: { ...s.placed, [photo]: [...(s.placed[photo] ?? []), index] } });
      track({ t: 'piece' });
    },
    [commit],
  );

  const claim = useCallback(
    (photo: string) => {
      const s = ref.current;
      const p = PHOTO_BY_ID[photo];
      if (!p || s.done.includes(photo) || (s.placed[photo]?.length ?? 0) < pieceCount(p)) return 0;
      commit({ ...s, done: [...s.done, photo] });
      track({ t: 'photo' });
      const n = finishSparks(p);
      addSparks(n);
      return n;
    },
    [commit, addSparks],
  );

  const value = useMemo<Ctx>(() => {
    const waiting = ALL_PHOTOS.reduce((a, p) => a + (save.got[p.id]?.length ?? 0) - (save.placed[p.id]?.length ?? 0), 0);
    return { save, current: currentOf(save), waiting, grant, place, claim };
  }, [save, grant, place, claim]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useAlbums() {
  const v = useContext(C);
  if (!v) throw new Error('useAlbums outside AlbumsProvider');
  return v;
}
