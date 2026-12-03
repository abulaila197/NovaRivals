import { rollBoxPieces } from '@/features/albums/data';
import type { GameId } from '@/features/games/ids';
import { track } from '@/features/quests/bus';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Helpers you carry between games. Moon Camp and Star Links use Reveal / Fix / Scan (Yazan 2026-11-27); Fuel Up uses
 * Reveal / Undo / Extra capsule (Yazan 2026-12-02); Crystal Rush uses Hammer / Free swap / Rocket (Yazan 2026-12-02). Reveal is the same helper (and the same count) in every game.
 */
export type HelperId = 'reveal' | 'fix' | 'scan' | 'undo' | 'extra' | 'slow' | 'blast' | 'shield' | 'hammer' | 'swap' | 'rocket' | 'spring' | 'jetpack';
/** every helper, in the order a box shows them */
export const ALL_HELPERS: HelperId[] = ['reveal', 'fix', 'scan', 'undo', 'extra', 'slow', 'blast', 'shield', 'hammer', 'swap', 'rocket', 'spring', 'jetpack'];
/** Moon Camp and Star Links' three */
export const HELPERS: HelperId[] = ['reveal', 'fix', 'scan'];
const none = (): Record<HelperId, number> => ({ reveal: 0, fix: 0, scan: 0, undo: 0, extra: 0, slow: 0, blast: 0, shield: 0, hammer: 0, swap: 0, rocket: 0, spring: 0, jetpack: 0 });

/**
 * Sparks + helper counts + the box counter, saved on the phone.
 * Sparks max shown on the pill is 100; boxes and wins may go over it.
 */
/** gamesSinceBox: counted per game (a box every 10 games of THAT game, Yazan 2026-11-27). */
/** firstBox: the player's very first box came already (it comes after FIRST_BOX_EVERY games, Yazan 2026-12-03) */
export type Wallet = { sparks: number; helpers: Record<HelperId, number>; gamesSinceBox: Partial<Record<GameId, number>>; firstBox?: boolean };
const KEY = 'nr.wallet.v1';
export const SPARKS_MAX = 100;
const START: Wallet = { sparks: 85, helpers: { reveal: 1, fix: 1, scan: 1, undo: 1, extra: 1, slow: 1, blast: 1, shield: 1, hammer: 1, swap: 1, rocket: 1, spring: 1, jetpack: 1 }, gamesSinceBox: {} };

/** A box comes every this many finished games (Yazan 2026-11-28). */
export const BOX_EVERY = 10;
/** ...but the very first box ever comes after 5 games of one game (Yazan 2026-12-03) */
export const FIRST_BOX_EVERY = 5;
/** Each helper on its own: 0 / 1 / 2 / 3 at 20 / 40 / 25 / 15 % (same odds for all 3), at most 4 helpers per box. */
const HELPER_ODDS = [20, 40, 25, 15];
const BOX_HELPER_CAP = 4;
/** Sparks 10 / 15 / 20 / 25 at 40 / 30 / 20 / 10 %. */
const SPARK_ODDS: [number, number][] = [[10, 40], [15, 30], [20, 20], [25, 10]];

/** pieces: puzzle pieces for the albums (1 or 2, Yazan 2026-12-03); they are added by the albums store, not here */
export type BoxPrize = { helpers: Record<HelperId, number>; sparks: number; pieces: number };

function pick(weights: number[], r = Math.random()) {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = r * total;
  for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x < 0) return i; }
  return weights.length - 1;
}

/**
 * Rolls one box with the helpers of the game it was earned in. Helpers are rolled in a random order, and each roll is
 * cut to the room left under the cap of 4.
 */
export function rollBox(set: HelperId[] = HELPERS): BoxPrize {
  const order = [...set].sort(() => Math.random() - 0.5);
  const helpers = none();
  let room = BOX_HELPER_CAP;
  for (const h of order) {
    const n = Math.min(pick(HELPER_ODDS), room);
    helpers[h] = n;
    room -= n;
  }
  const sparks = SPARK_ODDS[pick(SPARK_ODDS.map((o) => o[1]))][0];
  return { helpers, sparks, pieces: rollBoxPieces() };
}

type Ctx = {
  wallet: Wallet;
  spendHelper: (h: HelperId) => boolean;
  addHelper: (h: HelperId, n?: number) => void;
  addSparks: (n: number) => void;
  /** call when a game is finished; returns true when this game earns a box */
  countGame: (game: GameId) => boolean;
  claimBox: (p: BoxPrize) => void;
};
const C = createContext<Ctx | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<Wallet>(START);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (!v) return;
        const w = JSON.parse(v) as Partial<Omit<Wallet, 'gamesSinceBox'>> & { gamesSinceBox?: number | Wallet['gamesSinceBox'] };
        // an old save counted one number: it was Moon Camp's (the only game then)
        const since = typeof w.gamesSinceBox === 'number' ? { 'moon-camp': w.gamesSinceBox } : (w.gamesSinceBox ?? {});
        setWallet({ ...START, ...w, helpers: { ...START.helpers, ...w.helpers }, gamesSinceBox: since });
      })
      .catch(() => {});
  }, []);
  const change = useCallback((f: (w: Wallet) => Wallet) => {
    setWallet((w) => {
      const n = f(w);
      AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => {});
      return n;
    });
  }, []);
  const spendHelper = useCallback(
    (h: HelperId) => {
      if (wallet.helpers[h] <= 0) return false;
      track({ t: 'helper' });
      change((w) => ({ ...w, helpers: { ...w.helpers, [h]: Math.max(0, w.helpers[h] - 1) } }));
      return true;
    },
    [wallet, change],
  );
  const addHelper = useCallback((h: HelperId, n = 1) => change((w) => ({ ...w, helpers: { ...w.helpers, [h]: w.helpers[h] + n } })), [change]);
  const addSparks = useCallback((n: number) => change((w) => ({ ...w, sparks: w.sparks + n })), [change]);
  const countGame = useCallback((game: GameId) => {
    const earned = (wallet.gamesSinceBox[game] ?? 0) + 1 >= (wallet.firstBox ? BOX_EVERY : FIRST_BOX_EVERY);
    change((w) => ({ ...w, firstBox: w.firstBox || earned, gamesSinceBox: { ...w.gamesSinceBox, [game]: earned ? 0 : (w.gamesSinceBox[game] ?? 0) + 1 } }));
    return earned;
  }, [wallet, change]);
  const claimBox = useCallback(
    (p: BoxPrize) => {
      track({ t: 'box' });
      change((w) => ({
        ...w,
        sparks: w.sparks + p.sparks,
        helpers: Object.fromEntries(ALL_HELPERS.map((h) => [h, w.helpers[h] + (p.helpers[h] ?? 0)])) as Record<HelperId, number>,
      }));
    },
    [change],
  );
  const value = useMemo(() => ({ wallet, spendHelper, addHelper, addSparks, countGame, claimBox }), [wallet, spendHelper, addHelper, addSparks, countGame, claimBox]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useWallet() {
  const v = useContext(C);
  if (!v) throw new Error('useWallet outside WalletProvider');
  return v;
}
