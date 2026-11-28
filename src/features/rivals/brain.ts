import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import type { Rival } from './rival';

/**
 * The rival brain (Yazan 2026-11-28, rival system doc): hidden ratings, the win chance of each match and round, and
 * where the rival's finish time lands so races stay close. Shared by every game; a game only gives its board profile
 * (T0 and steps). All on the phone, offline.
 */

// ---------- maths helpers ----------
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** Normal random number (Box-Muller). */
export function gauss(rand = Math.random) {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
/** Inverse of the normal curve (Acklam), for z = Φ⁻¹(p). */
export function probit(p: number) {
  const q = clamp(p, 1e-6, 1 - 1e-6);
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const lo = 0.02425;
  if (q < lo) { const t = Math.sqrt(-2 * Math.log(q)); return (((((c[0] * t + c[1]) * t + c[2]) * t + c[3]) * t + c[4]) * t + c[5]) / ((((d[0] * t + d[1]) * t + d[2]) * t + d[3]) * t + 1); }
  if (q > 1 - lo) { const t = Math.sqrt(-2 * Math.log(1 - q)); return -(((((c[0] * t + c[1]) * t + c[2]) * t + c[3]) * t + c[4]) * t + c[5]) / ((((d[0] * t + d[1]) * t + d[2]) * t + d[3]) * t + 1); }
  const t = q - 0.5;
  const r = t * t;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * t) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// ---------- the player, saved on the phone ----------
export type Meet = { met: number; last?: 'you' | 'it'; at?: number };
export type BrainState = {
  /** your hidden rating (starts at 1000, never under 800) */
  rating: number;
  /** your speed: log of (your time / T0), averaged over recent boards, and its spread */
  lrho: number;
  lvar: number;
  boards: number;
  /** rival matches played, and wins (+) or losses (-) in a row */
  matches: number;
  streak: number;
  /** per character: times met, who won last, the free-play level of the last cut-in */
  book: Partial<Record<CharId, Meet>>;
  /** cut-in lines already said: "char.situation.lang" -> indexes, so none repeats before the pool is used up */
  said: Record<string, number[]>;
};
const KEY = 'nr.brain.v1';
const START: BrainState = { rating: 1000, lrho: 0, lvar: 0.25 * 0.25, boards: 0, matches: 0, streak: 0, book: {}, said: {} };
let state: BrainState = START;
AsyncStorage.getItem(KEY).then((v) => { if (v) state = { ...START, ...(JSON.parse(v) as Partial<BrainState>) }; }).catch(() => {});
const save = () => { AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}); };
export const brain = () => state;
export function setBrain(f: (s: BrainState) => BrainState) { state = f(state); save(); }

/** A solved board teaches the brain how fast you are (free play and rival games). */
export function recordSolve(seconds: number, T0: number) {
  if (!(seconds > 1) || !(T0 > 0)) return;
  const x = Math.log(seconds / T0);
  setBrain((s) => {
    // quicker learning for the first boards, then a steady average of about the last 10
    const a = s.boards < 5 ? 0.35 : 0.15;
    const d = x - s.lrho;
    const lrho = s.lrho + a * d;
    const lvar = (1 - a) * (s.lvar + a * d * d);
    return { ...s, lrho, lvar, boards: s.boards + 1 };
  });
}
/** Your expected time on a board, and how steady you are (σp, never under 0.12). */
export function youModel(T0: number) {
  const s = state;
  return { T: T0 * Math.exp(s.lrho), sigma: clamp(Math.sqrt(s.lvar), 0.12, 0.45) };
}

// ---------- ratings and win chance (Formula 1) ----------
const lookLevel = (char: CharId, kind: 'skins' | 'weapons', id: string) => Math.max(0, (LOOKS[char]?.[kind].findIndex((l) => l.id === id) ?? -1) + 1);
/** A rival's hidden rating: stars, skin, weapon, and the tier it plays in. */
export function rivalRating(r: Rival, tierIdx = 0) {
  const S = CHAR_BY_ID[r.char].stars;
  return 1000 + 150 * (S - 1) + 20 * lookLevel(r.char, 'skins', r.skin) + 25 * lookLevel(r.char, 'weapons', r.weapon) + 40 * tierIdx;
}
export const elo = (Ra: number, Rb: number) => 1 / (1 + 10 ** ((Rb - Ra) / 400));
/** The average rival of a tier (its star rank, a middle skin and weapon). */
export const tierPar = (stars: number, tierIdx: number) => 1000 + 150 * (stars - 1) + 20 * 2 + 25 * 1.5 + 40 * tierIdx;
/** Rivals grow with you: every rating point you gain above 1000 makes rivals 0.3 stronger (at most +300). */
export const growth = () => clamp(0.3 * (state.rating - 1000), -150, 300);

export type Ctx = {
  /** the mode's target win chance for you (League tier, Tournament stage, ...) */
  target: number;
  /** tier index and the star rank its rivals are picked around */
  tierIdx?: number;
  stars?: number;
  /** first match of this mode */
  newMode?: boolean;
};
/**
 * Your chance to win this match: the mode's target, moved by how this rival compares with the tier's average rival
 * (plus how much rivals have grown with you), streak help and the new-player bonus.
 */
export function matchChance(r: Rival, ctx: Ctx) {
  const s = state;
  const ti = ctx.tierIdx ?? 0;
  const vsPar = elo(tierPar(ctx.stars ?? CHAR_BY_ID[r.char].stars, ti), rivalRating(r, ti) + growth()) - 0.5;
  let streak = 0;
  if (s.streak <= -4) streak = 0.28; else if (s.streak <= -3) streak = 0.18; else if (s.streak <= -2) streak = 0.1;
  else if (s.streak >= 5) streak = -0.12; else if (s.streak >= 3) streak = -0.08;
  const fresh = s.matches < 5 || ctx.newMode ? 0.1 : 0;
  return clamp(ctx.target + 0.5 * vsPar + streak + fresh, 0.2, 0.88);
}
/** Best of 3: the round chance p that gives match chance P (p²(3-2p) = P), so 2-1 results come up by themselves. */
export function roundChance(P: number) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m * m * (3 - 2 * m) < P) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** Ad replay (Yazan 2026-11-28): the replayed round is a real second chance, +15%, still capped. */
export const AD_BOOST = 0.15;

/** After a match: your rating moves (more for beating a stronger rival), streaks and the rival's book update. */
export function recordMatch(r: Rival, won: boolean, P: number) {
  setBrain((s) => ({
    ...s,
    rating: Math.max(800, s.rating + 24 * ((won ? 1 : 0) - P)),
    matches: s.matches + 1,
    streak: won ? Math.max(1, s.streak + 1) : Math.min(-1, s.streak - 1),
    book: { ...s.book, [r.char]: { ...(s.book[r.char] ?? { met: 0 }), met: (s.book[r.char]?.met ?? 0) + 1, last: won ? 'you' : 'it' } },
  }));
}

// ---------- the rival's finish time (Formula 2) ----------
/** How much a rival's speed varies round to round: 0.22 at 1 star down to 0.10 at 5 stars. */
export const rivalSpread = (r: Rival) => 0.22 - 0.03 * (CHAR_BY_ID[r.char].stars - 1);
/**
 * Places the rival's finish time around yours: slower than you with chance p, a little faster otherwise, and close
 * either way. Never quicker than a perfect player (0.45 T0) nor slower than a stuck one (2.5 T0). Round 3 is tighter.
 */
export function rivalTime(r: Rival, T0: number, p: number, round: number, rand = Math.random) {
  const you = youModel(T0);
  const tight = round >= 2 ? 2 / 3 : 1;
  const sr = rivalSpread(r) * tight;
  const sp = you.sigma * tight;
  const lnm = probit(p) * Math.sqrt(sp * sp + sr * sr) + sr * gauss(rand);
  return clamp(you.T * Math.exp(lnm), 0.45 * T0, 2.5 * T0);
}

// ---------- rival vs rival (League table, Tournament bracket) ----------
/** A best-of-3 between two rivals from their ratings: [rounds won by a, by b]. */
export function aiMatch(a: Rival, b: Rival, tierIdx: number, boostA = 0, boostB = 0): [number, number] {
  const p = roundChance(clamp(elo(rivalRating(a, tierIdx) + boostA, rivalRating(b, tierIdx) + boostB), 0.1, 0.9));
  let wa = 0;
  let wb = 0;
  while (wa < 2 && wb < 2) { if (Math.random() < p) wa += 1; else wb += 1; }
  return [wa, wb];
}

// ---------- Co-op ----------
/** Chance to clear each of the 5 Co-op games: later games are tighter; all 5 together about 60% for a normal team. */
export const COOP_CLEAR = [0.92, 0.88, 0.83, 0.79, 0.75] as const;
/**
 * Co-op countdown for one game (seconds): your expected time with the teammate's help (one face every `helpEvery`
 * seconds, never the last 2), stretched by how steady you are so the game is cleared with chance `clear`.
 */
export function coopLimit(T0: number, n: number, helpEvery: number, clear: number) {
  const you = youModel(T0);
  // each face the teammate places saves you about 1/n of the board; it helps at most n - 2 times
  const helps = Math.min(n - 2, Math.floor(you.T / (helpEvery + you.T / n)));
  const team = you.T * (1 - helps / n);
  return Math.max(15, Math.round(team * Math.exp(probit(clear) * you.sigma)));
}
