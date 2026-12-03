/**
 * Picks the 500 Star Links levels from ../out2/*.jsonl and writes assets/levels/star-links.json (Yazan 2026-11-28:
 * sizes 7x7 to 15x15). Mixed size order like Moon Camp: early levels lean small, later lean big, never the same size
 * twice in a row, and the first levels are small (bigger sizes open up over the first 40 levels). Each entry is "<answer> <order>": the order gives, per tile, the rule
 * and the step the rule solver found it at (3 characters: rule letter + step in base 36), so the app never has to run
 * the solver on a level (rival timing and Scan read it).
 */
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { nbrs } from './nb.ts';
import { solveSteps } from './logic.ts';

const COUNT: Record<number, number> = { 7: 45, 8: 55, 9: 60, 10: 65, 11: 65, 12: 60, 13: 55, 14: 50, 15: 45 };
const RULE_CH: Record<string, string> = { only: 'o', full: 'f', square: 's', reach: 'r', cut: 'c', try: 't' };
const dir = new URL('../out2/', import.meta.url).pathname;

function canon(n: number, ends: [number, number][]) {
  let best = '';
  for (let t = 0; t < 8; t++) {
    const m = (i: number) => { let r = Math.floor(i / n), c = i % n; for (let j = 0; j < t % 4; j++) [r, c] = [c, n - 1 - r]; if (t >= 4) c = n - 1 - c; return r * n + c; };
    const key = ends.map(([a, b]) => [m(a), m(b)].sort((x, y) => x - y).join('-')).sort().join(',');
    if (!best || key < best) best = key;
  }
  return best;
}

type Lv = { g: string; d: number; n: number; o: string };
const pool: Record<number, Lv[]> = {};
const seen = new Set<string>();
for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
  for (const line of readFileSync(dir + f, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const { g, d } = JSON.parse(line) as { g: string; d: number };
    const n = Math.round(Math.sqrt(g.length));
    const sol = [...g].map((c) => c.charCodeAt(0) - 97);
    const K = Math.max(...sol) + 1;
    const ends: [number, number][] = [];
    for (let k = 0; k < K; k++) {
      const cells = sol.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0);
      const deg = (i: number) => nbrs(n, i).filter((j) => sol[j] === k).length;
      const e = cells.filter((i) => deg(i) === 1);
      if (e.length !== 2 || cells.some((i) => !e.includes(i) && deg(i) !== 2)) throw new Error('bad board ' + g);
      ends.push([e[0], e[1]]);
    }
    const key = canon(n, ends);
    if (seen.has(key)) continue;
    seen.add(key);
    const r = solveSteps(n, ends);
    if (!r.done || r.grid.some((v, i) => v !== sol[i])) throw new Error('solver disagrees ' + g);
    const step = new Array<number>(n * n).fill(0);
    const rule = new Array<string>(n * n).fill('-');
    r.steps.forEach((st, s) => { for (const [c] of st.cells) { step[c] = s + 1; rule[c] = RULE_CH[st.rule]; } });
    const o = step.map((s, i) => rule[i] + s.toString(36).padStart(2, '0')).join('');
    (pool[n] ??= []).push({ g, d, n, o });
  }
}
const pick: Record<number, Lv[]> = {};
for (const n of Object.keys(COUNT).map(Number)) {
  const arr = (pool[n] ?? []).sort((a, b) => a.d - b.d);
  const m = COUNT[n];
  if (arr.length < m) throw new Error(`size ${n}: only ${arr.length} boards, need ${m}`);
  const stepI = arr.length / m;
  pick[n] = Array.from({ length: m }, (_, i) => arr[Math.floor(i * stepI)]);
  console.log(n, arr.length, 'made, using', m);
}
let seed = 2026;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const total = Object.values(COUNT).reduce((a, b) => a + b, 0);
const out: string[] = [];
let prev = 0;
for (let i = 0; i < total; i++) {
  const t = i / total;
  let n: number;
  if (i < 10) n = i % 2 ? 8 : 7; // a gentle start
  else {
    // early on the biggest size allowed grows by one every 5 levels (level 11: up to 9x9 ... level 40: up to 15x15)
    const cap = Math.min(15, 9 + Math.floor((i - 10) / 5));
    let opts = Object.keys(pick).map(Number).filter((x) => pick[x].length && x !== prev && x <= cap);
    if (!opts.length) opts = Object.keys(pick).map(Number).filter((x) => pick[x].length && x <= cap);
    if (!opts.length) opts = Object.keys(pick).map(Number).filter((x) => pick[x].length);
    const w = opts.map((x) => pick[x].length * (1 + 2.5 * Math.max(0, t < 0.5 ? ((1 - t) * (15 - x)) / 8 : (t * (x - 7)) / 8)));
    let r = rand() * w.reduce((a, b) => a + b, 0);
    n = opts[0];
    for (let j = 0; j < opts.length; j++) { r -= w[j]; if (r <= 0) { n = opts[j]; break; } }
  }
  const lv = pick[n].shift() as Lv;
  out.push(`${lv.g} ${lv.o}`);
  prev = n;
}
writeFileSync(new URL('../../../assets/levels/star-links.json', import.meta.url), JSON.stringify(out));
console.log(out.length, out.slice(0, 40).map((s) => Math.round(Math.sqrt(s.split(' ')[0].length))).join(' '));
