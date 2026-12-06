import { rollBoxPieces } from '@/features/albums/data';
import type { GameId } from '@/features/games/ids';
import { track } from '@/features/quests/bus';
import { rechargeMinutes } from '@/features/characters/data';
import { usePlayer } from '@/features/characters/store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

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
 * Sparks (Yazan 2026-12-03): every game costs GAME_COST in every mode (album jigsaws are free); the bar holds
 * SPARKS_MAX and refills 1 Spark every rechargeMinutes() (15 min, less as star sets are completed). Boxes, wins and
 * ads may push it over the bar; refilling stops at the bar.
 */
/** gamesSinceBox: counted per game (a box every 10 games of THAT game, Yazan 2026-11-27). */
/** firstBox: the player's very first box came already (it comes after FIRST_BOX_EVERY games, Yazan 2026-12-03) */
/** refillAt: when the Spark now refilling started (ms); adDay/adUsed: Sparks ads watched today (local day) */
export type Wallet = { sparks: number; helpers: Record<HelperId, number>; gamesSinceBox: Partial<Record<GameId, number>>; firstBox?: boolean; refillAt?: number; adDay?: string; adUsed?: number };
const KEY = 'nr.wallet.v1';
export const SPARKS_MAX = 120;
/** what one game costs, in every game and mode (Yazan 2026-12-03) */
export const GAME_COST = 8;
/** a Sparks ad gives this many, up to AD_SPARKS_PER_DAY times a day (Yazan 2026-12-03) */
export const AD_SPARKS = 40;
export const AD_SPARKS_PER_DAY = 3;
/** the phone's own calendar day */
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const START: Wallet = { sparks: SPARKS_MAX, helpers: { reveal: 1, fix: 1, scan: 1, undo: 1, extra: 1, slow: 1, blast: 1, shield: 1, hammer: 1, swap: 1, rocket: 1, spring: 1, jetpack: 1 }, gamesSinceBox: {} };

/** A box comes every this many finished games (Yazan 2026-11-28). */
export const BOX_EVERY = 10;
/** ...but the very first box ever comes after 5 games of one game (Yazan 2026-12-03) */
export const FIRST_BOX_EVERY = 5;
/** Each helper on its own: 0 / 1 / 2 at 35 / 45 / 20 % (same odds for all 3), at most 2 helpers per box in all
 * (Yazan 2026-12-06: fewer helpers per chest). */
const HELPER_ODDS = [35, 45, 20];
const BOX_HELPER_CAP = 2;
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
 * cut to the room left under the cap of 2.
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
  /** takes n Sparks if there are enough (false = not enough, nothing taken) */
  spendSparks: (n: number) => boolean;
  /** ms per refilled Spark right now (from the owned characters) */
  refillMs: number;
  /** Sparks ads left today */
  adsLeft: number;
  /** a Sparks ad was watched to the end: +AD_SPARKS */
  adSparks: () => void;
};
const C = createContext<Ctx | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<Wallet>(START);
  const { player } = usePlayer();
  const refillMs = rechargeMinutes(player.owned) * 60_000;
  // the saved wallet is read before any refill is counted
  const loaded = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (!v) return;
        const w = JSON.parse(v) as Partial<Omit<Wallet, 'gamesSinceBox'>> & { gamesSinceBox?: number | Wallet['gamesSinceBox'] };
        // an old save counted one number: it was Moon Camp's (the only game then)
        const since = typeof w.gamesSinceBox === 'number' ? { 'moon-camp': w.gamesSinceBox } : (w.gamesSinceBox ?? {});
        setWallet({ ...START, ...w, helpers: { ...START.helpers, ...w.helpers }, gamesSinceBox: since });
      })
      .catch(() => {})
      .finally(() => { loaded.current = true; });
  }, []);
  const change = useCallback((f: (w: Wallet) => Wallet) => {
    setWallet((w) => {
      const n = f(w);
      AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => {});
      return n;
    });
  }, []);
  // refill: whole Sparks since refillAt are added (never above the bar); a full bar holds the clock at now
  const refill = useCallback(() => {
    if (!loaded.current) return;
    setWallet((w) => {
      const now = Date.now();
      if (w.sparks >= SPARKS_MAX) return w.refillAt === undefined ? w : { ...w, refillAt: undefined };
      const from = w.refillAt ?? now;
      const n = Math.floor((now - from) / refillMs);
      if (w.refillAt !== undefined && n <= 0) return w;
      const sparks = Math.min(SPARKS_MAX, w.sparks + Math.max(0, n));
      const next = { ...w, sparks, refillAt: sparks >= SPARKS_MAX ? undefined : from + Math.max(0, n) * refillMs };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, [refillMs]);
  useEffect(() => {
    refill();
    const id = setInterval(refill, 5000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') refill(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [refill, wallet.sparks]);
  const spendSparks = useCallback((n: number) => {
    if (wallet.sparks < n) return false;
    // the refill clock starts when the bar drops below full
    change((w) => ({ ...w, sparks: w.sparks - n, refillAt: w.refillAt ?? (w.sparks - n < SPARKS_MAX ? Date.now() : undefined) }));
    return true;
  }, [wallet, change]);
  const today = localDay();
  const adsLeft = Math.max(0, AD_SPARKS_PER_DAY - (wallet.adDay === today ? wallet.adUsed ?? 0 : 0));
  const adSparks = useCallback(() => {
    change((w) => { const d = localDay(); const used = w.adDay === d ? w.adUsed ?? 0 : 0; return { ...w, sparks: w.sparks + AD_SPARKS, adDay: d, adUsed: used + 1 }; });
  }, [change]);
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
  const value = useMemo(() => ({ wallet, spendHelper, addHelper, addSparks, countGame, claimBox, spendSparks, refillMs, adsLeft, adSparks }), [wallet, spendHelper, addHelper, addSparks, countGame, claimBox, spendSparks, refillMs, adsLeft, adSparks]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useWallet() {
  const v = useContext(C);
  if (!v) throw new Error('useWallet outside WalletProvider');
  return v;
}
