import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { CHAR_BY_ID } from '@/features/characters/data';
import { FIRST_CHAR, makeRivals, type Rival } from '@/features/rivals/rival';
import { TIER_INFO, TIERS, type ModeId, type Tier } from './tiers';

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
export type ModesState = {
  firsts: { league?: boolean; tournament?: boolean; coop?: boolean };
  /** tiers open per mode: 1 = only Bronze; 6 = all; 7 = Crown won too */
  open: Record<ModeId, number>;
  leagues: Partial<Record<Tier, LeagueState>>;
  tours: Partial<Record<Tier, TourState>>;
  coopBoard: CoopRun[];
};

// v2 (2026-11-28): tiers. Old v1 saves (one League, one Tournament) are not carried over; the app is not out yet.
const KEY = 'nr.modes.v2';
let state: ModesState = { firsts: {}, open: { league: 1, tournament: 1 }, leagues: {}, tours: {}, coopBoard: [] };
let loaded = false;
const subs = new Set<(s: ModesState) => void>();
const ready = AsyncStorage.getItem(KEY)
  .then((v) => { if (v) state = { ...state, ...(JSON.parse(v) as ModesState) }; })
  .catch(() => {})
  .finally(() => { loaded = true; subs.forEach((f) => f(state)); });

export function setModes(f: (s: ModesState) => ModesState) {
  state = f(state);
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  subs.forEach((x) => x(state));
}
export function useModes(): [ModesState, boolean] {
  const [s, setS] = useState(state);
  const [ok, setOk] = useState(loaded);
  useEffect(() => {
    const f = (x: ModesState) => { setS(x); setOk(true); };
    subs.add(f);
    ready.then(() => f(state));
    return () => { subs.delete(f); };
  }, []);
  return [s, ok];
}

const strength = (r: Rival, boost: boolean) => CHAR_BY_ID[r.char].stars + (boost ? 3 : 0);
/** AI-vs-AI result: stronger characters win more often; the game's first character is boosted in its first mode. */
export function aiBeats(a: Rival, b: Rival, boostA: boolean, boostB: boolean) {
  const p = 0.5 + (strength(a, boostA) - strength(b, boostB)) * 0.08;
  return Math.random() < Math.max(0.1, Math.min(0.9, p));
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

export function newLeague(you: Rival, tier: Tier, first: boolean): LeagueState {
  const rivals = makeRivals(7, { not: [you.char], usedNames: [you.name.en, you.name.ar], first: first ? FIRST_CHAR : undefined, stars: TIER_INFO[tier].stars });
  const table = [-1, 0, 1, 2, 3, 4, 5, 6].map((who) => ({ who, pts: 0, w: 0, l: 0, score: 0 }));
  return { tier, rivals, days: roundRobin(), day: 0, table, prevOrder: table.map((r) => r.who), first };
}

/** Winning a tier (1st in the League, champion of the Tournament) opens the next one. */
export function winTier(mode: ModeId, tier: Tier) {
  const next = TIERS.indexOf(tier) + 2;
  setModes((m) => ({ ...m, open: { ...m.open, [mode]: Math.max(m.open[mode], next) } }));
}

export function sortTable(t: TableRow[]) {
  return [...t].sort((a, b) => b.pts - a.pts || b.score - a.score || (a.who === -1 ? -1 : b.who === -1 ? 1 : a.who - b.who));
}

/** Records the player's game of the day and plays every other game of that day. */
export function playLeagueDay(L: LeagueState, youWin: boolean, youScore: number, rivalScore: number): LeagueState {
  const prevOrder = sortTable(L.table).map((r) => r.who);
  const table = L.table.map((r) => ({ ...r }));
  const row = (who: number) => table.find((r) => r.who === who) as TableRow;
  const firstIdx = L.first ? L.rivals.findIndex((r) => r.char === FIRST_CHAR) : -1;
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
    const aWin = aiBeats(L.rivals[a], L.rivals[b], a === firstIdx, b === firstIdx);
    const [win, lose] = aWin ? [a, b] : [b, a];
    row(win).pts += 3; row(win).w += 1; row(win).score += 1400 + Math.round(Math.random() * 900);
    row(lose).l += 1; row(lose).score += 900 + Math.round(Math.random() * 700);
  }
  return { ...L, table, prevOrder, day: L.day + 1, done: L.day + 1 >= L.days.length };
}

export function newTournament(you: Rival, tier: Tier, first: boolean): TourState {
  const rivals = makeRivals(7, { not: [you.char], usedNames: [you.name.en, you.name.ar], first: first ? FIRST_CHAR : undefined, stars: TIER_INFO[tier].stars });
  // the first character starts in the other half, so it can only meet you in the final
  const slots = [-1, 1, 2, 3, 4, 5, 6, 0];
  return { tier, rivals, stages: [slots], stage: 0, first, scores: {} };
}

/** A best-of-3 score for an AI match: the winner has 2, the loser 0 or 1. */
const aiScore = (upperWins: boolean): [number, number] => { const l = Math.random() < 0.55 ? 1 : 0; return upperWins ? [2, l] : [l, 2]; };

/**
 * Plays a tournament stage: the player's match (you = rounds won by you and by the rival; null when already out)
 * plus every AI match. Scores go on the bracket.
 */
export function playTourStage(T: TourState, you: { you: number; rival: number } | null): TourState {
  const cur = T.stages[T.stage];
  const firstIdx = T.first ? T.rivals.findIndex((r) => r.char === FIRST_CHAR) : -1;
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
    const aWin = aiBeats(T.rivals[a], T.rivals[b], a === firstIdx, b === firstIdx);
    scores[key] = aiScore(aWin);
    next.push(aWin ? a : b);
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
