/**
 * Crystal Rush move limits (Yazan 2026-12-02: move limit + 3 hearts). An average player (bot.ts) plays every Free play
 * board 7 times; the limit = the 80th percentile of its swaps x room (more room early, less later, least on the
 * "hard" levels every 10th from 30). Match boards (difficulty 1..9) get one limit per difficulty from 40 boards each.
 * Writes assets/levels/crystal-rush.json. Run: esbuild this --bundle --platform=node, then node.
 */
import { writeFileSync } from 'fs';
import { Board } from '../../src/features/crystal/rules';
import { playOut } from '../../src/features/crystal/bot';
import { getLevel, hash, LEVEL_COUNT, matchSpec } from '../../src/features/crystal/levels';

const q = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const data = require('../../assets/levels/crystal-rush.json');
// ONLY=1: keep every board and limit, and only remake the boards whose limit is over 40 swaps
const only = process.env.ONLY === '1';
const moves: number[] = only ? [...data.moves] : [];
const scale: number[] = only ? [...(data.scale ?? [])] : [];
const reseed: number[] = only ? [...(data.reseed ?? [])] : [];
const fails: number[] = [];
data.scale = scale;
data.reseed = reseed;
/** plays board i (at the current scale / reseed) 7 times: the 80th percentile of the swaps, and whether all finished */
function trial(i: number) {
  scale[i] = 1;
  let b = new Board(getLevel(i).spec);
  let runs = Array.from({ length: 7 }, (_, s) => playOut(b, 'average', s + 1, 150));
  const p0 = q(runs.map((r) => r.moves), 0.8);
  // a board whose average player needs over 34 swaps gets its colour goals cut, then is played again
  if (p0 > 34 && getLevel(i).spec.goals.some((g) => g.kind === 'color')) {
    scale[i] = Math.max(0.4, Math.round((26 / p0) * 100) / 100);
    b = new Board(getLevel(i).spec);
    runs = Array.from({ length: 7 }, (_, s) => playOut(b, 'average', s + 1, 150));
  }
  return { p80: q(runs.map((r) => r.moves), 0.8), done: runs.every((r) => r.done), runs };
}
for (let i = 0; i < LEVEL_COUNT; i++) {
  // FROM / TO: remake that range of boards (after a recipe change), else only the boards over 40 swaps
  const from = Number(process.env.FROM ?? -1), to = Number(process.env.TO ?? -1);
  if (only && (from >= 0 ? i < from || i > to : moves[i] <= 40)) continue;
  reseed[i] = 0;
  let r = trial(i);
  // still far too long (a pod stuck in a corner, ice in a tight shape): the same recipe from another seed
  for (let s = 1; s <= 8 && (r.p80 > 34 || !r.done); s++) {
    const keep = { seed: reseed[i], sc: scale[i], r };
    reseed[i] = s;
    const t = trial(i);
    if (t.done && t.p80 < r.p80) r = t;
    else { reseed[i] = keep.seed; scale[i] = keep.sc; r = keep.r; }
  }
  if (!r.done) fails.push(i);
  const room = i < 10 ? 1.4 : i < 60 ? 1.25 : 1.15;
  const hard = i >= 29 && i % 10 === 9;
  moves[i] = Math.max(8, Math.ceil(r.p80 * (hard ? 1.02 : room)));
  if (i % 50 === 0 || only) console.error('level', i, moves[i], 'reseed', reseed[i], 'scale', scale[i], r.runs.map((x) => x.moves).join(','));
}
const match: number[] = [0];
for (let m = 1; m <= 9 && !only; m++) {
  const all: number[] = [];
  for (let s = 0; s < 40; s++) { const b = new Board(matchSpec(m, hash(m * 1000 + 31, s + 7))); all.push(playOut(b, 'average', s + 3, 150).moves); }
  match.push(Math.ceil(q(all, 0.85) * 1.25));
  console.error('match', m, match[m], 'median', q(all, 0.5));
}
writeFileSync('assets/levels/crystal-rush.json', JSON.stringify({ moves, match: only ? data.match : match, scale, reseed }));
console.error('unfinished boards (bot):', fails.length, fails.slice(0, 20).join(','));
