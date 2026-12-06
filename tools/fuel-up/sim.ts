/**
 * Fuel Up rival formula simulation (Yazan 2026-12-02). Plays thousands of League matches, Tournament stages and
 * Co-op runs with the app's own brain / chase code and FUEL_FORMULA, for fast, average and slow players, and checks
 * the guards. Bundle and run (esbuild, stubs for the RN modules):
 *   esbuild tools/fuel-up/sim.ts --bundle --platform=node --loader:.webp=empty --outfile=sim.js, with react, react-native,
 *   reanimated, svg, expo-image and expo-linear-gradient aliased to a small stub and AsyncStorage to an in-memory one.
 */
import { CHAR_BY_ID } from '@/features/characters/data';
import { FUEL_FORMULA } from '@/features/fuel/formula';
import { fuelProfile, joinsOf } from '@/features/fuel/profile';
import { boardOfSize, getLevel, LEVEL_COUNT } from '@/features/fuel/levels';
import { fullColours, pour, runCount } from '@/features/fuel/model';
import { brain, coopHelpEvery, coopLimit, gameBrain, gauss, matchChance, recordMatch, recordSolve, rivalTime, roundChance, setBrain, youModel } from '@/features/rivals/brain';
import { makePlan } from '@/features/rivals/chase';
import { makeRivals } from '@/features/rivals/rival';
import { HARD_BY_COOP_GAME, HARD_BY_TIER } from '@/features/modes/pool';

// the game as the brain sees it (game.ts itself pulls in the screens)
const DEBUG = !!process.env.DEBUG;
// the app learns lost rounds from your joins progress when the rival finished (here: your real pace, +-8% noise)
const LEARN_LOST = FUEL_FORMULA.speed.learnLost?.minProg ?? 0;
const g = { id: 'fuel-up' as const, formula: FUEL_FORMULA, profile: fuelProfile, pieces: joinsOf };
const f = g.formula;
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'crown'] as const;
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

type Player = { name: string; mu: number; slope: number; noise: number };
const PLAYERS: Player[] = [
  { name: 'fast', mu: -0.35, slope: 0.1, noise: 0.18 },
  { name: 'average', mu: 0, slope: 0.15, noise: 0.22 },
  { name: 'slow', mu: 0.45, slope: 0.25, noise: 0.28 },
];
const sx = (n: number) => (n - 8) / 4;
/** the player's real time on a board: never quicker than a person can pour it */
function playTime(p: Player, prof: ReturnType<typeof g.profile>) {
  const t = prof.T0 * Math.exp(p.mu + p.slope * sx(prof.size) + p.noise * gauss());
  return Math.max(t, (prof.minS ?? 0) * 1.08);
}
const reset = () => setBrain(() => ({ games: {}, book: {}, said: {} }));

let floorHits = 0, rounds = 0, minStepBad = 0, sumBad = 0, rivalUnderFloor = 0;
function freeBoard(p: Player) {
  const lv = getLevel(Math.floor(Math.random() * LEVEL_COUNT));
  const prof = g.profile(lv);
  recordSolve(g, playTime(p, prof), prof);
}
/** one best-of-3; returns [won, roundsPlayed] */
function playMatch(p: Player, target: number, sizes: number[], stars: number, tierIdx: number) {
  const r = makeRivals(1, { stars })[0];
  const P = matchChance(g, r, { target, tierIdx, stars });
  const pr = roundChance(P);
  let w = 0, l = 0, round = 0;
  while (w < 2 && l < 2) {
    const lv = boardOfSize(sizes[round], Math.random() * 1000, HARD_BY_TIER[tierIdx]);
    const prof = g.profile(lv);
    const total = rivalTime(g, r, prof, pr, round);
    rounds++;
    const floor = (f.rivalTime.floor ?? 0) * (prof.minS ?? 0);
    if (total <= floor + 1e-6) floorHits++;
    if (total < floor - 1e-6) rivalUnderFloor++;
    const plan = makePlan(f, r, prof.steps, total);
    if (plan.steps.some((s) => s.dur < (f.chase.stepMinS ?? 0) - 1e-6)) minStepBad++;
    if (Math.abs(plan.steps.reduce((a, s) => a + s.dur, 0) - total) > 0.01) sumBad++;
    const you = playTime(p, prof);
    if (you < total) { w++; recordSolve(g, you, prof); } else {
      l++;
      // a lost round: the rival finished first, at `total`; your colours joined by then tell how long you would take
      const prog = Math.min(1, (total / you) * (1 + 0.08 * gauss()));
      if (LEARN_LOST && prog >= LEARN_LOST) recordSolve(g, total / prog, prof);
    }
    round++;
  }
  recordMatch(g, r, w === 2, P);
  return [w === 2, round] as const;
}

console.log('== Board times (avg player, base time T0) and the human floor ==');
const byN: Record<number, { T0: number[]; floor: number[]; joins: number[]; pours: number[] }> = {};
for (let i = 0; i < LEVEL_COUNT; i++) {
  const lv = getLevel(i);
  const pr = g.profile(lv);
  const b = (byN[lv.n] ??= { T0: [], floor: [], joins: [], pours: [] });
  b.T0.push(pr.T0); b.floor.push((f.rivalTime.floor ?? 0) * (pr.minS ?? 0)); b.joins.push(g.pieces(lv)); b.pours.push(lv.sol.length);
}
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
for (const n of Object.keys(byN).map(Number)) {
  const b = byN[n];
  console.log(`${n} colours: T0 ${avg(b.T0).toFixed(0)}s, rival floor ${avg(b.floor).toFixed(0)}s (= ${pct(avg(b.floor) / avg(b.T0))} of T0), pours ${avg(b.pours).toFixed(1)}, joins ${avg(b.joins).toFixed(1)}`);
}

console.log('\n== Progress: colours joined vs full capsules, along the made solution ==');
const at = [0.25, 0.5, 0.75];
const J = at.map(() => 0), F = at.map(() => 0);
for (let i = 0; i < LEVEL_COUNT; i++) {
  const lv = getLevel(i);
  let ts = lv.tubes;
  const r0 = runCount(ts);
  const all = r0 - lv.n;
  const path: [number, number][] = [];
  for (const [a, b] of lv.sol) { ts = pour(ts, a, b); path.push([(r0 - runCount(ts)) / all, fullColours(ts).length / lv.n]); }
  at.forEach((q, k) => { const s = path[Math.max(0, Math.round(q * path.length) - 1)]; J[k] += s[0]; F[k] += s[1]; });
}
at.forEach((q, k) => console.log(`after ${q * 100}% of pours: joins say ${pct(J[k] / LEVEL_COUNT)}, full capsules say ${pct(F[k] / LEVEL_COUNT)}`));

console.log('\n== League: your match win rate per tier (target in brackets), 1,200 matches each, a fresh player every 100 ==');
for (const p of PLAYERS) {
  const row: string[] = [];
  let three = 0, all = 0;
  for (let ti = 0; ti < TIERS.length; ti++) {
    reset();
    for (let i = 0; i < 20; i++) freeBoard(p);
    const T = f.tiers[TIERS[ti]];
    let wins = 0;
    const N = 1200;
    for (let m = 0; m < N; m++) {
      if (m % 100 === 0) { reset(); for (let i = 0; i < 20; i++) freeBoard(p); }
      freeBoard(p);
      const [won, rr] = playMatch(p, T.target, T.sizes, T.stars, ti);
      if (won) wins++;
      if (rr === 3) three++;
      all++;
    }
    row.push(`${TIERS[ti]} ${pct(wins / N)} (${pct(T.target)})`);
  }
  console.log(`${p.name.padEnd(8)} ${row.join(' | ')} | 3-round matches ${pct(three / all)}`);
}

console.log('\n== Tournament: win rate per stage (target in brackets) ==');
for (const p of PLAYERS) {
  reset();
  for (let i = 0; i < 20; i++) freeBoard(p);
  const res = f.tourTargets.map((t, s) => {
    let wins = 0;
    // a fresh player every 100 matches, so one lucky or unlucky start does not decide the number
    for (let m = 0; m < 600; m++) { if (m % 100 === 0) { reset(); for (let i = 0; i < 20; i++) freeBoard(p); } freeBoard(p); if (playMatch(p, t, f.tiers.gold.sizes, f.tiers.gold.stars, 2)[0]) wins++; }
    return `${['QF', 'SF', 'F'][s]} ${pct(wins / 600)} (${pct(t)})`;
  });
  console.log(`${p.name.padEnd(8)} ${res.join(' | ')}`);
}

console.log('\n== Co-op: chance to clear each game (target in brackets) ==');
for (const p of PLAYERS) {
  reset();
  for (let i = 0; i < 30; i++) freeBoard(p);
  const clears = f.coop.sizes.map(() => 0);
  const N = 2000;
  for (let m = 0; m < N; m++) {
    // a fresh player (30 free-play boards) every 50 runs
    if (m % 50 === 0) { reset(); for (let i = 0; i < 30; i++) freeBoard(p); }
    const mate = makeRivals(1)[0];
    const every = coopHelpEvery(g, mate);
    f.coop.sizes.forEach((n, i) => {
      const lv = boardOfSize(n, Math.random() * 1000, HARD_BY_COOP_GAME[i]);
      const prof = g.profile(lv);
      const pieces = g.pieces(lv);
      const limit = coopLimit(g, prof, pieces, every, f.coop.clear[i]);
      // you join colours at your own pace; the teammate joins one every `every` seconds, never the last ones
      const you = playTime(p, prof);
      const rate = pieces / you;
      let t = 0, done = 0, nextHelp = every;
      while (done < pieces && t < limit + 60) {
        t += 0.1; done += rate * 0.1;
        if (t >= nextHelp && done < pieces - f.coop.keepLast) { done += 1; nextHelp += every; }
      }
      if (t <= limit) clears[i]++;
      if (DEBUG && m < 4 && i === 4) console.log(p.name, 'T0', prof.T0.toFixed(0), 'model', youModel(g, prof).T.toFixed(0), 'you', you.toFixed(0), 'team', t.toFixed(0), 'limit', limit, 'every', every, 'pieces', pieces);
    });
  }
  console.log(`${p.name.padEnd(8)} ${clears.map((c, i) => `${f.coop.sizes[i]}c ${pct(c / N)} (${pct(f.coop.clear[i])})`).join(' | ')}`);
}

console.log('\n== Your model after 30 free boards: expected time / real median time per size ==');
for (const p of PLAYERS) {
  reset();
  for (let i = 0; i < 30; i++) freeBoard(p);
  const row = [4, 6, 8, 10, 12].map((n) => {
    const lv = boardOfSize(n, 3);
    const prof = g.profile(lv);
    const m = youModel(g, prof);
    const real = prof.T0 * Math.exp(p.mu + p.slope * sx(n));
    return `${n}c ${(m.T / real).toFixed(2)} (sigma ${m.sigma.toFixed(2)})`;
  });
  console.log(`${p.name.padEnd(8)} ${row.join(' | ')}`);
}
console.log('\n== Guards ==');
console.log(`rounds ${rounds}: rival at the human floor ${pct(floorHits / rounds)}, rival quicker than the floor ${rivalUnderFloor}, plan steps under 1.25 s ${minStepBad}, plans not adding up ${sumBad}`);
reset();
const avgP = PLAYERS[1];
for (let i = 0; i < 30; i++) freeBoard(avgP);
const lv8 = boardOfSize(8, 1);
const pr8 = g.profile(lv8);
const before = youModel(g, pr8).T;
recordSolve(g, 900, pr8); // a 15-minute board (phone call): capped
const after = youModel(g, pr8).T;
console.log(`one 15-minute board moves your expected 8-colour time ${before.toFixed(0)}s -> ${after.toFixed(0)}s (${pct(after / before - 1)})`);
recordSolve(g, 1, pr8);
console.log(`a 1-second board (impossible) is ignored: ${youModel(g, pr8).T.toFixed(0)}s`);
const gb = gameBrain(g);
console.log(`ratings stay sane: rating ${gb.rating.toFixed(0)}, boards ${gb.boards}, stars of Bloop ${CHAR_BY_ID.bloop.stars}, brain games ${Object.keys(brain().games).join(',')}`);
