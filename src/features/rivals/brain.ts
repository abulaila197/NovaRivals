import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import type { GameId } from '@/features/games/ids';
import type { BoardProfile } from '@/features/games/types';
import type { RivalFormula } from './formula';
import type { Rival } from './rival';

/**
 * The rival brain (Yazan 2026-11-28, rival system doc): hidden ratings, the win chance of each match and round, and
 * where the rival's finish time lands so races stay close. This file is only the maths: every number comes from the
 * game's own formula (Yazan 2026-11-28: formulas are game specific), and every saved number (your rating, speed,
 * streak) is kept per game. A game gives its formula and its board profile (T0 and steps). All on the phone, offline.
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
/** A game as the brain sees it: which saved numbers to use and which formula. */
export type BrainGame = { id: GameId; formula: RivalFormula };

export type Meet = { met: number; last?: 'you' | 'it'; at?: Partial<Record<GameId, number>> };
/** Your numbers in ONE game. */
export type GameBrain = {
  /** your hidden rating (starts at the formula's start, never under its floor) */
  rating: number;
  /** your speed: log of (your time / T0), averaged over recent boards, and its spread */
  lrho: number;
  lvar: number;
  /** games that learn by size: how much slower (+) or quicker (-) you get on bigger boards (log per size step) */
  lb?: number;
  boards: number;
  /** rival matches played, and wins (+) or losses (-) in a row */
  matches: number;
  streak: number;
};
export type BrainState = {
  games: Partial<Record<GameId, GameBrain>>;
  /** per character (shared by all games: it is the character who remembers you): times met, who won last, and the
   * free-play level of its last cut-in in each game */
  book: Partial<Record<CharId, Meet>>;
  /** cut-in lines already said: "char.situation.lang" -> indexes, so none repeats before the pool is used up */
  said: Record<string, number[]>;
};
// v2 (2026-11-28): numbers per game. A v1 save (one set of numbers) was Moon Camp's, so it becomes Moon Camp's.
const KEY = 'nr.brain.v2';
const OLD_KEY = 'nr.brain.v1';
const START: BrainState = { games: {}, book: {}, said: {} };
let state: BrainState = START;
AsyncStorage.getItem(KEY)
  .then(async (v) => {
    if (v) { state = { ...START, ...(JSON.parse(v) as Partial<BrainState>) }; return; }
    const old = await AsyncStorage.getItem(OLD_KEY);
    if (!old) return;
    const o = JSON.parse(old) as { rating?: number; lrho?: number; lvar?: number; boards?: number; matches?: number; streak?: number; book?: Record<string, { met: number; last?: 'you' | 'it'; at?: number }>; said?: Record<string, number[]> };
    const book: BrainState['book'] = {};
    for (const [c, m] of Object.entries(o.book ?? {})) book[c as CharId] = { met: m.met, last: m.last, at: m.at === undefined ? undefined : { 'moon-camp': m.at } };
    state = {
      games: { 'moon-camp': { rating: o.rating ?? 1000, lrho: o.lrho ?? 0, lvar: o.lvar ?? 0.0625, boards: o.boards ?? 0, matches: o.matches ?? 0, streak: o.streak ?? 0 } },
      book,
      said: o.said ?? {},
    };
    save();
  })
  .catch(() => {});
const save = () => { AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}); };
export const brain = () => state;
export function setBrain(f: (s: BrainState) => BrainState) { state = f(state); save(); }

/**
 * Your numbers in this game. A game you have not played yet starts from the formula, but if you already have a speed
 * in another game it starts halfway to that speed with a wider spread, and learns quickly over the first boards.
 */
export function gameBrain(g: BrainGame): GameBrain {
  const have = state.games[g.id];
  if (have) return have;
  const others = Object.values(state.games).filter((x): x is GameBrain => !!x && x.boards >= 5);
  const lrho = others.length ? (0.5 * others.reduce((a, x) => a + x.lrho, 0)) / others.length : 0;
  return { rating: g.formula.rating.start, lrho, lvar: g.formula.speed.startSigma ** 2, boards: 0, matches: 0, streak: 0 };
}
function setGame(g: BrainGame, f: (x: GameBrain) => GameBrain) {
  setBrain((s) => ({ ...s, games: { ...s.games, [g.id]: f(gameBrain(g)) } }));
}

/** Where a board sits on this game's size line (0 when the game does not learn by size). */
const sizeX = (g: BrainGame, size: number) => {
  const z = g.formula.speed.sizeSlope;
  return z ? (size - z.mid) / z.span : 0;
};
/**
 * A solved board teaches the brain how fast you are in this game (free play and rival games). `seconds` is your
 * clean time on it (no time in the background, long pauses capped: see SolveTimer).
 */
export function recordSolve(g: BrainGame, seconds: number, prof: Pick<BoardProfile, 'T0' | 'size'>) {
  if (!(seconds > 1) || !(prof.T0 > 0)) return;
  const sp = g.formula.speed;
  const lim = sp.clampLog ?? Infinity;
  const x = clamp(Math.log(seconds / prof.T0), -lim, lim);
  const xs = sizeX(g, prof.size);
  setGame(g, (s) => {
    // quicker learning for the first boards, then a steady average of about the last 10
    const a = s.boards < sp.fastBoards ? sp.fastRate : sp.rate;
    const lb = s.lb ?? 0;
    // how far this board was from what the brain expected for its size
    const d = x - (s.lrho + lb * xs);
    const lrho = s.lrho + a * d;
    const lvar = (1 - a) * (s.lvar + a * d * d);
    const z = sp.sizeSlope;
    // the size slope learns slowly, and only from boards away from the middle size
    const nb = z ? clamp(lb + z.rate * d * xs, -z.max, z.max) : lb;
    return { ...s, lrho, lvar, lb: nb, boards: s.boards + 1 };
  });
}
/**
 * How far through a board you are after `placed` pieces (0..1), for learning a lost round. Plain: pieces / all. Games
 * whose pieces come unevenly (faces, trails: few early, many late) read it through the board's own steps instead:
 * the weight done by then, half way to the next piece.
 */
export function lostProgress(g: BrainGame, prof: Pick<BoardProfile, 'steps'>, placed: number, pieces: number) {
  if (!g.formula.speed.learnLost?.bySteps || !prof.steps.length) return Math.min(1, placed / Math.max(1, pieces));
  const W = prof.steps.reduce((a, st) => a + st.w, 0);
  let acc = 0, n = 0, at = 0, next = W;
  for (const st of prof.steps) {
    acc += st.w;
    if (!st.place) continue;
    n++;
    if (n === placed) at = acc;
    if (n === placed + 1) { next = acc; break; }
  }
  if (placed <= 0) at = 0;
  return Math.min(1, (at + next) / 2 / W);
}
/** Your expected time on this board of this game, and how steady you are. */
export function youModel(g: BrainGame, prof: Pick<BoardProfile, 'T0' | 'size'>) {
  const s = gameBrain(g);
  const lb = g.formula.speed.sizeSlope ? (s.lb ?? 0) : 0;
  const sp = g.formula.speed;
  // the running average keeps (1 - rate) of the true spread; games that ask read it back at full size
  const v = sp.fullSpread ? s.lvar / (1 - sp.rate) : s.lvar;
  return { T: prof.T0 * Math.exp(s.lrho + lb * sizeX(g, prof.size)), sigma: clamp(Math.sqrt(v), sp.sigmaMin, sp.sigmaMax) };
}

// ---------- ratings and win chance (Formula 1) ----------
const lookLevel = (char: CharId, kind: 'skins' | 'weapons', id: string) => Math.max(0, (LOOKS[char]?.[kind].findIndex((l) => l.id === id) ?? -1) + 1);
/** A rival's hidden rating in this game: stars, skin, weapon, and the tier it plays in. */
export function rivalRating(g: BrainGame, r: Rival, tierIdx = 0) {
  const R = g.formula.rating;
  const S = CHAR_BY_ID[r.char].stars;
  return R.start + R.perStar * (S - 1) + R.perSkin * lookLevel(r.char, 'skins', r.skin) + R.perWeapon * lookLevel(r.char, 'weapons', r.weapon) + R.perTier * tierIdx;
}
export const elo = (Ra: number, Rb: number) => 1 / (1 + 10 ** ((Rb - Ra) / 400));
/** The average rival of a tier (its star rank, a middle skin and weapon). */
export function tierPar(g: BrainGame, stars: number, tierIdx: number) {
  const R = g.formula.rating;
  return R.start + R.perStar * (stars - 1) + R.perSkin * R.parSkin + R.perWeapon * R.parWeapon + R.perTier * tierIdx;
}
/** Rivals grow with you in this game: a share of every rating point you gain above the start. */
export function growth(g: BrainGame) {
  const R = g.formula.rating;
  return clamp(R.growth * (gameBrain(g).rating - R.start), R.growthMin, R.growthMax);
}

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
export function matchChance(g: BrainGame, r: Rival, ctx: Ctx) {
  const f = g.formula;
  const s = gameBrain(g);
  const ti = ctx.tierIdx ?? 0;
  const vsPar = elo(tierPar(g, ctx.stars ?? CHAR_BY_ID[r.char].stars, ti), rivalRating(g, r, ti) + growth(g)) - 0.5;
  let streak = 0;
  if (s.streak <= -4) streak = f.streak.lose4; else if (s.streak <= -3) streak = f.streak.lose3; else if (s.streak <= -2) streak = f.streak.lose2;
  else if (s.streak >= 5) streak = f.streak.win5; else if (s.streak >= 3) streak = f.streak.win3;
  const fresh = s.matches < f.fresh.matches || ctx.newMode ? f.fresh.bonus : 0;
  return clamp(ctx.target + f.rating.vsParWeight * vsPar + streak + fresh, f.chanceMin, f.chanceMax);
}
/** Best of 3: the round chance p that gives match chance P (p²(3-2p) = P), so 2-1 results come up by themselves. */
export function roundChance(P: number) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m * m * (3 - 2 * m) < P) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** Ad replay (Yazan 2026-11-28): the replayed round is a real second chance, + the game's boost, still capped. */
export const replayChance = (g: BrainGame, p: number) => Math.max(p, Math.min(g.formula.adCap, p + g.formula.adBoost));

/** After a match: your rating in this game moves (more for beating a stronger rival), streaks and the rival's book update. */
export function recordMatch(g: BrainGame, r: Rival, won: boolean, P: number) {
  const R = g.formula.rating;
  setGame(g, (s) => ({
    ...s,
    rating: Math.max(R.floor, s.rating + R.k * ((won ? 1 : 0) - P)),
    matches: s.matches + 1,
    streak: won ? Math.max(1, s.streak + 1) : Math.min(-1, s.streak - 1),
  }));
  setBrain((s) => ({ ...s, book: { ...s.book, [r.char]: { ...(s.book[r.char] ?? { met: 0 }), met: (s.book[r.char]?.met ?? 0) + 1, last: won ? 'you' : 'it' } } }));
}

// ---------- the rival's finish time (Formula 2) ----------
/** How much a rival's speed varies round to round in this game (stronger = steadier). */
export const rivalSpread = (g: BrainGame, r: Rival) => g.formula.rivalTime.spread1 - g.formula.rivalTime.spreadPerStar * (CHAR_BY_ID[r.char].stars - 1);
/**
 * Places the rival's finish time around yours: slower than you with chance p, a little faster otherwise, and close
 * either way. Never quicker than a perfect player nor slower than a stuck one. Round 3 is tighter.
 */
export function rivalTime(g: BrainGame, r: Rival, prof: Pick<BoardProfile, 'T0' | 'size' | 'minS'>, p: number, round: number, rand = Math.random) {
  const RT = g.formula.rivalTime;
  const T0 = prof.T0;
  const you = youModel(g, prof);
  const tight = round >= 2 ? RT.round3 : 1;
  const sr = rivalSpread(g, r) * tight;
  const sp = you.sigma * tight;
  const lnm = probit(p) * Math.sqrt(sp * sp + sr * sr) + sr * gauss(rand);
  // never quicker than a person can physically play the board (games that give minS and a floor)
  const lo = Math.max(RT.min * T0, (RT.floor ?? 0) * (prof.minS ?? 0));
  return clamp(you.T * Math.exp(lnm), lo, Math.max(lo, RT.max * T0));
}

// ---------- rival vs rival (League table, Tournament bracket) ----------
/** A best-of-3 between two rivals from their ratings in this game: [rounds won by a, by b]. */
export function aiMatch(g: BrainGame, a: Rival, b: Rival, tierIdx: number, boostA = 0, boostB = 0): [number, number] {
  const p = roundChance(clamp(elo(rivalRating(g, a, tierIdx) + boostA, rivalRating(g, b, tierIdx) + boostB), 0.1, 0.9));
  let wa = 0;
  let wb = 0;
  while (wa < 2 && wb < 2) { if (Math.random() < p) wa += 1; else wb += 1; }
  return [wa, wb];
}

// ---------- Co-op ----------
/** Seconds between the teammate's helps in this game (stronger characters help more often). */
export const coopHelpEvery = (g: BrainGame, mate: Rival) => g.formula.coop.helpBase - g.formula.coop.helpPerStar * CHAR_BY_ID[mate.char].stars;
function plainTeam(T: number, pieces: number, keepLast: number, every: number) {
  // each piece the teammate does saves you about 1/pieces of the board; it never does the last ones
  const helps = Math.max(0, Math.min(pieces - keepLast, Math.floor(T / (every + T / pieces))));
  return T * (1 - helps / pieces);
}
/** together (your pace + one piece every `every` s) until `keepLast` pieces are left, then you alone on those */
function phasedTeam(T: number, pieces: number, keepLast: number, every: number) {
  const rate = pieces / T;
  const shared = Math.max(0, pieces - keepLast);
  return shared / (rate + 1 / every) + (pieces - shared) / rate;
}
/**
 * Co-op countdown for one game (seconds): your expected time with the teammate's help (one piece every `helpEvery`
 * seconds, never the last ones), stretched by how steady you are so the game is cleared with chance `clear`.
 * `pieces` = faces in Moon Camp, trails in Star Links.
 */
export function coopLimit(g: BrainGame, prof: Pick<BoardProfile, 'T0' | 'size'>, pieces: number, helpEvery: number, clear: number) {
  const you = youModel(g, prof);
  const team = g.formula.coop.phased ? phasedTeam(you.T, pieces, g.formula.coop.keepLast, helpEvery) : plainTeam(you.T, pieces, g.formula.coop.keepLast, helpEvery);
  return Math.max(g.formula.coop.minLimitS, Math.round(team * Math.exp(probit(clear) * you.sigma)));
}
