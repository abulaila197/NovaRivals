/**
 * Moon Camp and Star Links rival formula simulation (Yazan 2026-12-02), the same checks as tools/fuel-up/sim.ts, each
 * game with its own formula, profile and boards. GAME=moon|star picks the game; LEARN=off runs the formula without
 * lost-round learning (the "before"). How far you got when the rival finished is read from the board's own steps:
 * you work through them at your pace, and progress is the pieces (faces / trails) done by then, as the app counts.
 * Bundle and run like the Fuel Up sim (esbuild with stubs for the RN modules).
 */
/**
 * Jet Hop rival formula simulation (the same checks as tools/rival-sim/sim.ts for Moon Camp and Star Links): League win
 * rates per tier, Tournament stages, Co-op clears and your speed model, with Jet Hop's own formula, profile (the
 * autopilot flight + an average player's crashes) and courses. A pool of 24 courses per level keeps it quick.
 * Bundle with esbuild (stubs for the RN modules, like tools/worklets) and run with node.
 */
import { JET_FORMULA } from '@/features/jet/formula';
import { jetProfile } from '@/features/jet/profile';
import * as jetLv from '@/features/jet/levels';
import type { BoardProfile } from '@/features/games/types';
import { lostProgress, coopHelpEvery, coopLimit, gauss, matchChance, recordMatch, recordSolve, rivalTime, roundChance, setBrain, youModel } from '@/features/rivals/brain';
import { makeRivals } from '@/features/rivals/rival';
import { HARD_BY_COOP_GAME, HARD_BY_TIER } from '@/features/modes/pool';

const STAR = false;
const LV = {
  getLevel: (i: number) => jetLv.getLevel(i % 48),
  boardOfSize: (n: number, s: number) => jetLv.boardOfSize(n, Math.floor(s) % 24),
  LEVEL_COUNT: 48,
};
const g = { id: 'jet-hop' as const, formula: JET_FORMULA, profile: jetProfile as (l: any) => BoardProfile, pieces: (l: any) => l.goal as number };
const f = g.formula;
if (process.env.LEARN === 'off') { f.speed.learnLost = undefined; f.speed.fullSpread = undefined; }
if (process.env.BYSTEPS === '0' && f.speed.learnLost) f.speed.learnLost = { ...f.speed.learnLost, bySteps: false };
// SLOPE=1: try learning your slow-down on big boards (Star Links and Fuel Up have it; Moon Camp not yet)
if (process.env.SLOPE === '1' && !f.speed.sizeSlope) f.speed.sizeSlope = { mid: 7.5, span: 2.5, rate: 0.05, max: 0.6 };
const LEARN_LOST = f.speed.learnLost?.minProg ?? 0;
const [MID, SPAN] = [5, 4];
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'crown'] as const;
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

type Player = { name: string; mu: number; slope: number; noise: number };
const PLAYERS: Player[] = [
  { name: 'fast', mu: -0.35, slope: 0.1, noise: 0.18 },
  { name: 'average', mu: 0, slope: 0.15, noise: 0.22 },
  { name: 'slow', mu: 0.45, slope: 0.25, noise: 0.28 },
];
const sx = (n: number) => (n - MID) / SPAN;
const playTime = (p: Player, prof: BoardProfile) => prof.T0 * Math.exp(p.mu + p.slope * sx(prof.size) + p.noise * gauss());
const reset = () => setBrain(() => ({ games: {}, book: {}, said: {} }));

/** pieces done after fraction q of your time: you go through the board's steps, each taking its weight (+-30%) */
function piecesAt(prof: BoardProfile, q: number) {
  const ws = prof.steps.map((s) => s.w * Math.max(0.2, 1 + 0.3 * gauss()));
  const W = ws.reduce((a, b) => a + b, 0);
  let acc = 0, done = 0;
  prof.steps.forEach((s, i) => { acc += ws[i]; if (acc <= q * W + 1e-9 && s.place) done++; });
  return done;
}

function freeBoard(p: Player) {
  const lv = LV.getLevel(Math.floor(Math.random() * LV.LEVEL_COUNT));
  const prof = g.profile(lv);
  recordSolve(g as any, playTime(p, prof), prof);
}
let lostRounds = 0, lostTaught = 0, ratioSum = 0;
function playMatch(p: Player, target: number, sizes: number[], stars: number, tierIdx: number) {
  const r = makeRivals(1, { stars })[0];
  const P = matchChance(g as any, r, { target, tierIdx, stars });
  const pr = roundChance(P);
  let w = 0, l = 0, round = 0;
  while (w < 2 && l < 2) {
    const lv = LV.boardOfSize(sizes[round], Math.random() * 1000, HARD_BY_TIER[tierIdx]);
    const prof = g.profile(lv);
    const total = rivalTime(g as any, r, prof, pr, round);
    const you = playTime(p, prof);
    if (you < total) { w++; recordSolve(g as any, you, prof); } else {
      l++; lostRounds++;
      const prog = lostProgress(g as any, prof, piecesAt(prof, total / you), g.pieces(lv));
      if (LEARN_LOST && prog >= LEARN_LOST) { lostTaught++; ratioSum += total / prog / you; recordSolve(g as any, total / prog, prof); }
    }
    round++;
  }
  recordMatch(g as any, r, w === 2, P);
  return [w === 2, round] as const;
}

console.log(`##### ${g.id}, lost-round learning ${LEARN_LOST ? `ON (min progress ${LEARN_LOST}, ${f.speed.learnLost?.bySteps ? 'read through the steps' : 'pieces / all'})` : 'OFF'}${f.speed.sizeSlope ? ', size slope on' : ''} #####`);
console.log('\n== Progress shape: pieces done vs share of your time ==');
for (const q of [0.25, 0.5, 0.75, 0.9]) {
  let s = 0; const N = 600;
  for (let i = 0; i < N; i++) { const lv = LV.getLevel(Math.floor(Math.random() * LV.LEVEL_COUNT)); s += piecesAt(g.profile(lv), q) / g.pieces(lv); }
  console.log(`after ${q * 100}% of your time: ${pct(s / N)} of pieces done`);
}

console.log('\n== League: your match win rate per tier (target in brackets), 1,200 matches each, a fresh player every 100 ==');
for (const p of PLAYERS) {
  const row: string[] = [];
  for (let ti = 0; ti < TIERS.length; ti++) {
    const T = f.tiers[TIERS[ti]];
    let wins = 0; const N = 1200;
    for (let m = 0; m < N; m++) {
      if (m % 100 === 0) { reset(); for (let i = 0; i < 20; i++) freeBoard(p); }
      freeBoard(p);
      if (playMatch(p, T.target, T.sizes, T.stars, ti)[0]) wins++;
    }
    row.push(`${TIERS[ti]} ${pct(wins / N)} (${pct(T.target)})`);
  }
  console.log(`${p.name.padEnd(8)} ${row.join(' | ')}`);
}

console.log('\n== Tournament: win rate per stage (target in brackets) ==');
for (const p of PLAYERS) {
  const res = f.tourTargets.map((t, s) => {
    let wins = 0;
    for (let m = 0; m < 600; m++) { if (m % 100 === 0) { reset(); for (let i = 0; i < 20; i++) freeBoard(p); } freeBoard(p); if (playMatch(p, t, f.tiers.gold.sizes, f.tiers.gold.stars, 2)[0]) wins++; }
    return `${['QF', 'SF', 'F'][s]} ${pct(wins / 600)} (${pct(t)})`;
  });
  console.log(`${p.name.padEnd(8)} ${res.join(' | ')}`);
}

console.log('\n== Co-op: chance to clear each game (target in brackets) ==');
for (const p of PLAYERS) {
  const clears = f.coop.sizes.map(() => 0); const N = 2000;
  for (let m = 0; m < N; m++) {
    if (m % 50 === 0) { reset(); for (let i = 0; i < 30; i++) freeBoard(p); }
    const mate = makeRivals(1)[0];
    const every = coopHelpEvery(g as any, mate);
    f.coop.sizes.forEach((n, i) => {
      const lv = LV.boardOfSize(n, Math.random() * 1000, HARD_BY_COOP_GAME[i]);
      const prof = g.profile(lv);
      const pieces = g.pieces(lv);
      const limit = coopLimit(g as any, prof, pieces, every, f.coop.clear[i]);
      const you = playTime(p, prof); const rate = pieces / you;
      let t = 0, done = 0, nextHelp = every;
      while (done < pieces && t < limit + 60) { t += 0.1; done += rate * 0.1; if (t >= nextHelp && done < pieces - f.coop.keepLast) { done += 1; nextHelp += every; } }
      if (t <= limit) clears[i]++;
    });
  }
  console.log(`${p.name.padEnd(8)} ${clears.map((c, i) => `${f.coop.sizes[i]}x ${pct(c / N)} (${pct(f.coop.clear[i])})`).join(' | ')}`);
}

console.log('\n== Your model after 30 free boards: expected / real median time ==');
for (const p of PLAYERS) {
  reset(); for (let i = 0; i < 30; i++) freeBoard(p);
  const sizes = [1, 3, 5, 7, 9];
  console.log(`${p.name.padEnd(8)} ${sizes.map((n) => { const prof = g.profile(LV.boardOfSize(n, 3)); return `${n}x ${(youModel(g as any, prof).T / (prof.T0 * Math.exp(p.mu + p.slope * sx(n)))).toFixed(2)}`; }).join(' | ')}`);
}
if (LEARN_LOST) console.log(`\nlost rounds ${lostRounds}, taught ${pct(lostTaught / lostRounds)}, their time read as ${(ratioSum / Math.max(1, lostTaught)).toFixed(2)} x your real time`);
