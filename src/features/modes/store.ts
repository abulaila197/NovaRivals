import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { GameId } from '@/features/games/ids';
import type { GameDef } from '@/features/games/types';
import { aiMatch } from '@/features/rivals/brain';
import { makeRivals, type Rival } from '@/features/rivals/rival';
import { TIERS, tierIndex, type ModeId, type Tier } from './tiers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyGame = GameDef<any>;

/** Saved state of the rival modes (League, Tournament, Co-op), on the phone only. */
export type TableRow = { who: number; pts: number; w: number; l: number; score: number };
export type LeagueState = {
  tier: Tier;
  rivals: Rival[];
  /** day d: list of pairs [a, b] (-1 = the player, 0..6 = rivals) */
  days: [number, number][][];
  day: number;
  table: TableRow[];
  /** table order before the last day, to animate rank changes */
  prevOrder: number[];
  first: boolean;
  done?: boolean;
  rewarded?: boolean;
};
export type TourState = {
  tier: Tier;
  rivals: Rival[];
  /** match results on the bracket: key "stage-pair" -> [rounds won by the upper slot, by the lower slot] */
  scores: Record<string, [number, number]>;
  /** bracket slots: -1 = player, 0..6 = rivals; stage 0 = 8 slots, 1 = 4, 2 = 2, 3 = champion */
  stages: number[][];
  stage: number;
  out?: boolean;
  first: boolean;
  rewarded?: boolean;
};
export type CoopRun = { team: string; teamAr?: string; char: string; score: number; mine?: boolean };
/** One game's League, Tournament and Co-op (each game has its own tiers, firsts and Co-op leaderboard). */
export type ModesState = {
  firsts: { league?: boolean; tournament?: boolean; coop?: boolean };
  /** tiers open per mode: 1 = only Bronze; 6 = all; 7 = Crown won too */
  open: Record<ModeId, number>;
  leagues: Partial<Record<Tier, LeagueState>>;
  tours: Partial<Record<Tier, TourState>>;
  coopBoard: CoopRun[];
};
const fresh = (): ModesState => ({ firsts: {}, open: { league: 1, tournament: 1 }, leagues: {}, tours: {}, coopBoard: [] });

// v3 (2026-11-28): per game. A v2 save was Moon Camp's (the only game then), so it becomes Moon Camp's.
const KEY = 'nr.modes.v3';
const OLD_KEY = 'nr.modes.v2';
let state: Partial<Record<GameId, ModesState>> = {};
let loaded = false;
const subs = new Set<() => void>();
const ready = AsyncStorage.getItem(KEY)
  .then(async (v) => {
    if (v) { state = JSON.parse(v) as typeof state; return; }
    const old = await AsyncStorage.getItem(OLD_KEY);
    if (old) state = { 'moon-camp': { ...fresh(), ...(JSON.parse(old) as ModesState) } };
  })
  .catch(() => {})
  .finally(() => { loaded = true; subs.forEach((f) => f()); });

const get = (game: GameId) => state[game] ?? fresh();
export function setModes(game: GameId, f: (s: ModesState) => ModesState) {
  state = { ...state, [game]: f(get(game)) };
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  subs.forEach((x) => x());
}
export function useModes(game: GameId): [ModesState, boolean] {
  const [s, setS] = useState(() => get(game));
  const [ok, setOk] = useState(loaded);
  useEffect(() => {
    const f = () => { setS(get(game)); setOk(true); };
    subs.add(f);
    ready.then(f);
    return () => { subs.delete(f); };
  }, [game]);
  return [s, ok];
}

/** Rival vs rival: decided by their hidden ratings in this game; the game's first character is boosted in its first mode. */
function aiPlay(game: AnyGame, a: Rival, b: Rival, tier: Tier, boostA: boolean, boostB: boolean) {
  const B = game.formula.firstBoost;
  return aiMatch(game, a, b, tierIndex(tier), boostA ? B : 0, boostB ? B : 0);
}

/** Round robin for 8 (circle method): 7 days, the player (-1) meets each rival once. */
function roundRobin(): [number, number][][] {
  const ids = [-1, 0, 1, 2, 3, 4, 5, 6];
  const days: [number, number][][] = [];
  const rot = ids.slice(1);
  for (let d = 0; d < 7; d++) {
    const order = [ids[0], ...rot];
    const pairs: [number, number][] = [];
    for (let i = 0; i < 4; i++) pairs.push([order[i], order[7 - i]]);
    days.push(pairs);
    rot.unshift(rot.pop() as number);
  }
  return days;
}

export function newLeague(game: AnyGame, you: Rival, tier: Tier, first: boolean): LeagueState {
  const rivals = makeRivals(7, { not: [you.char], usedNames: [you.name.en, you.name.ar], first: first ? game.firstChar : undefined, stars: game.formula.tiers[tier].stars });
  const table = [-1, 0, 1, 2, 3, 4, 5, 6].map((who) => ({ who, pts: 0, w: 0, l: 0, score: 0 }));
  return { tier, rivals, days: roundRobin(), day: 0, table, prevOrder: table.map((r) => r.who), first };
}

/** Winning a tier (1st in the League, champion of the Tournament) opens the next one. */
export function winTier(game: GameId, mode: ModeId, tier: Tier) {
  const next = TIERS.indexOf(tier) + 2;
  setModes(game, (m) => ({ ...m, open: { ...m.open, [mode]: Math.max(m.open[mode], next) } }));
}

export function sortTable(t: TableRow[]) {
  return [...t].sort((a, b) => b.pts - a.pts || b.score - a.score || (a.who === -1 ? -1 : b.who === -1 ? 1 : a.who - b.who));
}

/** Records the player's game of the day and plays every other game of that day. */
export function playLeagueDay(game: AnyGame, L: LeagueState, youWin: boolean, youScore: number, rivalScore: number): LeagueState {
  const prevOrder = sortTable(L.table).map((r) => r.who);
  const table = L.table.map((r) => ({ ...r }));
  const row = (who: number) => table.find((r) => r.who === who) as TableRow;
  const firstIdx = L.first ? L.rivals.findIndex((r) => r.char === game.firstChar) : -1;
  for (const [a, b] of L.days[L.day]) {
    if (a === -1 || b === -1) {
      const other = a === -1 ? b : a;
      const me = row(-1);
      const them = row(other);
      me.score += youScore;
      them.score += rivalScore;
      if (youWin) { me.pts += 3; me.w += 1; them.l += 1; } else { them.pts += 3; them.w += 1; me.l += 1; }
      continue;
    }
    const [ra, rb] = aiPlay(game, L.rivals[a], L.rivals[b], L.tier, a === firstIdx, b === firstIdx);
    const [win, lose] = ra > rb ? [a, b] : [b, a];
    row(win).pts += 3; row(win).w += 1; row(win).score += 1400 + Math.round(Math.random() * 900);
    row(lose).l += 1; row(lose).score += 900 + Math.round(Math.random() * 700);
  }
  return { ...L, table, prevOrder, day: L.day + 1, done: L.day + 1 >= L.days.length };
}

export function newTournament(game: AnyGame, you: Rival, tier: Tier, first: boolean): TourState {
  const rivals = makeRivals(7, { not: [you.char], usedNames: [you.name.en, you.name.ar], first: first ? game.firstChar : undefined, stars: game.formula.tiers[tier].stars });
  // the first character starts in the other half, so it can only meet you in the final
  const slots = [-1, 1, 2, 3, 4, 5, 6, 0];
  return { tier, rivals, stages: [slots], stage: 0, first, scores: {} };
}

/**
 * Plays a tournament stage: the player's match (you = rounds won by you and by the rival; null when already out)
 * plus every AI match. Scores go on the bracket.
 */
export function playTourStage(game: AnyGame, T: TourState, you: { you: number; rival: number } | null): TourState {
  const cur = T.stages[T.stage];
  const firstIdx = T.first ? T.rivals.findIndex((r) => r.char === game.firstChar) : -1;
  const next: number[] = [];
  const scores = { ...T.scores };
  let out = T.out ?? false;
  for (let i = 0; i < cur.length; i += 2) {
    const a = cur[i];
    const b = cur[i + 1];
    const key = `${T.stage}-${i / 2}`;
    if (you && (a === -1 || b === -1)) {
      const other = a === -1 ? b : a;
      const youWin = you.you > you.rival;
      scores[key] = a === -1 ? [you.you, you.rival] : [you.rival, you.you];
      if (youWin) next.push(-1); else { next.push(other); out = true; }
      continue;
    }
    scores[key] = aiPlay(game, T.rivals[a], T.rivals[b], T.tier, a === firstIdx, b === firstIdx);
    next.push(scores[key][0] > scores[key][1] ? a : b);
  }
  return { ...T, stages: [...T.stages, next], stage: T.stage + 1, out, scores };
}

/** The player's opponent in the current stage (null when out or finished). */
export function tourOpponent(T: TourState): number | null {
  const cur = T.stages[T.stage];
  if (T.out || cur.length < 2) return null;
  const i = cur.indexOf(-1);
  if (i < 0) return null;
  return cur[i % 2 === 0 ? i + 1 : i - 1];
}
