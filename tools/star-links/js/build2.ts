/**
 * Star Links levels, round 2 (Yazan 2026-12-06: "too easy"). Normal boards from ../out2/ (about one trail per row), hard
 * boards from ../out3/ (run_hard.sh: fewer, longer trails that wind round each other, 7x7 to 13x13). Levels 1-15 stay
 * the gentle teaching boards; from level 16 about 60% of the 7x7 to 13x13 boards and over 55% of all are hard (14x14 and 15x15 are always normal: big enough).
 * Each entry is "<answer> <order> <H|N>". Writes assets/levels/star-links.json. Run: node js/build2.ts
 */
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { nbrs } from './nb.ts';
import { solveSteps } from './logic.ts';

const RULE_CH: Record<string, string> = { only: 'o', full: 'f', square: 's', reach: 'r', cut: 'c', try: 't' };
const OUT = new URL('../../../assets/levels/star-links.json', import.meta.url);
const old: string[] = JSON.parse(readFileSync(OUT, 'utf8'));
const sizeOf = (g: string) => Math.round(Math.sqrt(g.split(' ')[0].length));

function canon(n: number, ends: [number, number][]) {
  let best = '';
  for (let t = 0; t < 8; t++) {
    const m = (i: number) => { let r = Math.floor(i / n), c = i % n; for (let j = 0; j < t % 4; j++) [r, c] = [c, n - 1 - r]; if (t >= 4) c = n - 1 - c; return r * n + c; };
    const key = ends.map(([a, b]) => [m(a), m(b)].sort((x, y) => x - y).join('-')).sort().join(',');
    if (!best || key < best) best = key;
  }
  return best;
}
const seen = new Set<string>();
function entry(g: string): string | null {
  const n = Math.round(Math.sqrt(g.length));
  const sol = [...g].map((c) => c.charCodeAt(0) - 97);
  const K = Math.max(...sol) + 1;
  const ends: [number, number][] = [];
  for (let k = 0; k < K; k++) {
    const cells = sol.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0);
    const e = cells.filter((i) => nbrs(n, i).filter((j) => sol[j] === k).length === 1);
    ends.push([e[0], e[1]]);
  }
  const key = canon(n, ends);
  if (seen.has(key)) return null;
  seen.add(key);
  const r = solveSteps(n, ends);
  if (!r.done || r.grid.some((v, i) => v !== sol[i])) throw new Error('solver disagrees ' + g);
  const step = new Array<number>(n * n).fill(0);
  const rule = new Array<string>(n * n).fill('-');
  r.steps.forEach((st, s) => { for (const [c] of st.cells) { step[c] = s + 1; rule[c] = RULE_CH[st.rule]; } });
  return `${g} ${step.map((s, i) => rule[i] + s.toString(36).padStart(2, '0')).join('')}`;
}
function pool(dir: string) {
  const out: Record<number, string[]> = {};
  const d = new URL(dir, import.meta.url).pathname;
  for (const f of readdirSync(d).filter((x) => x.endsWith('.jsonl')).sort()) {
    for (const line of readFileSync(d + f, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const e = entry(JSON.parse(line).g);
      if (e) (out[sizeOf(e)] ??= []).push(e);
    }
  }
  return out;
}
// the first 15 teaching boards stay as they were
const keep = old.slice(0, 15).map((s) => s.split(' ').slice(0, 2).join(' '));
for (const s of keep) entry(s.split(' ')[0]);
const N = pool('../out2/');
const H = pool('../out3/');
let seed = 77;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shuffle = (a: string[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
for (const p of [N, H]) for (const k of Object.keys(p)) shuffle(p[+k]);
const out = keep.map((s) => `${s} N`);
let hard = 0;
for (let i = 15; i < old.length; i++) {
  const n = sizeOf(old[i]);
  const wantH = n <= 13 && rand() < 0.86;
  const h = H[n]?.length ? H[n] : null;
  const nn = N[n]?.length ? N[n] : null;
  let pick: string | undefined;
  if (wantH && h) { pick = h.shift(); hard++; out.push(`${pick} H`); continue; }
  if (nn) { pick = nn.shift(); out.push(`${pick} N`); continue; }
  if (h) { pick = h.shift(); hard++; out.push(`${pick} H`); continue; }
  throw new Error('no board of size ' + n);
}
writeFileSync(OUT, JSON.stringify(out));
const late = out.length - 15;
console.log('levels', out.length, 'hard from 16:', hard, `(${((100 * hard) / late).toFixed(1)}%)`, 'H left', Object.fromEntries(Object.entries(H).map(([k, v]) => [k, v.length])));
