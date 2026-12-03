/**
 * Star Links board maker for every size (node make.ts <n> <lo pairs> <hi pairs> <seed> <count>), prints JSON lines.
 * 1. grow: random trails that never run beside themselves, joined/reshaped until there are lo..hi trails of 3+ tiles
 * 2. one answer: a SAT check (sat_server.py); when it finds a second answer, the trails that differ are reshaped a little
 *    and checked again (a few times) instead of starting over
 * 3. no guessing: the app's own rule solver (src/features/star/logic.ts) must solve it from the faces alone
 */
import { spawn } from 'child_process';
import { appendFileSync } from 'fs';
import { createInterface } from 'readline';
import { nbrs } from './nb.ts';
import { RULE_W, solveSteps } from './logic.ts';

const [n, lo, hi, seed0, count] = process.argv.slice(2).map(Number);
let seed = seed0 * 2654435761 >>> 0 || 1;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const N = n * n;
const NB = Array.from({ length: N }, (_, i) => nbrs(n, i));
type Paths = number[][];

/** A (ending at e) may join B (starting at b, next to e) only if nothing else of A touches B. */
function clean(A: number[], B: number[]) {
  const e = A[A.length - 1];
  const sb = new Set(B);
  for (const x of A) for (const y of NB[x]) if (sb.has(y) && !(x === e && y === B[0])) return false;
  return true;
}
const ownerOf = (ps: Paths) => { const o = new Int32Array(N); ps.forEach((p, k) => { for (const c of p) o[c] = k; }); return o; };

/** A trail end takes over the part of a neighbouring trail from the tile it touches (the rest stays its own trail). */
function rewires(ps: Paths, which: (i: number) => boolean) {
  const o = ownerOf(ps);
  const out: { a: number; b: number; m: number[]; rest: number[] }[] = [];
  ps.forEach((p, i) => {
    if (!which(i)) return;
    for (const A of [p, [...p].reverse()]) {
      for (const f of NB[A[A.length - 1]]) {
        const j = o[f]; if (j === i) continue;
        const q = ps[j]; const at = q.indexOf(f);
        for (const [part, rest] of [[q.slice(0, at + 1).reverse(), q.slice(at + 1)], [q.slice(at), q.slice(0, at)]]) {
          if (clean(A, part)) out.push({ a: i, b: j, m: [...A, ...part], rest });
        }
      }
    }
  });
  return out;
}
const applyRewire = (ps: Paths, r: { a: number; b: number; m: number[]; rest: number[] }) => {
  const nx = ps.filter((_, k) => k !== r.a && k !== r.b).concat([r.m]);
  if (r.rest.length) nx.push(r.rest);
  return nx;
};

/** Joins and reshapes until every trail has 3+ tiles and there are lo..hi trails. */
function normalize(ps: Paths): Paths | null {
  for (let guard = 0; guard < 3000; guard++) {
    const short = ps.some((p) => p.length < 3);
    if (!short && ps.length <= hi) return ps.length >= lo ? ps : null;
    const o = ownerOf(ps);
    const joins: { a: number; b: number; m: number[]; w: number }[] = [];
    ps.forEach((p, i) => {
      for (const A of [p, [...p].reverse()]) {
        for (const f of NB[A[A.length - 1]]) {
          const j = o[f]; if (j === i) continue;
          const q = ps[j];
          const B = f === q[0] ? q : f === q[q.length - 1] ? [...q].reverse() : null;
          if (B && clean(A, B)) joins.push({ a: i, b: j, m: [...A, ...B], w: Math.min(p.length, q.length) });
        }
      }
    });
    if (joins.length) {
      const mw = Math.min(...joins.map((x) => x.w));
      const c = pick(joins.filter((x) => x.w === mw));
      ps = ps.filter((_, k) => k !== c.a && k !== c.b).concat([c.m]);
      continue;
    }
    const rw = rewires(ps, (i) => !short || ps[i].length < 3);
    if (!rw.length) return null;
    ps = applyRewire(ps, pick(rw));
  }
  return null;
}

function grow(): Paths | null {
  const g = new Int32Array(N).fill(-1);
  const paths: Paths = [];
  const target = (N / ((lo + hi) / 2)) * 1.6;
  const deg = (i: number) => { let d = 0; for (const j of NB[i]) if (g[j] === -1) d++; return d; };
  let left = N;
  while (left > 0) {
    let m = 9; let cands: number[] = [];
    for (let i = 0; i < N; i++) if (g[i] === -1) { const d = deg(i); if (d < m) { m = d; cands = [i]; } else if (d === m) cands.push(i); }
    const s = pick(cands);
    const k = paths.length; const p = [s]; g[s] = k; left--;
    const L = Math.max(3, Math.floor(target + gauss() * target * 0.45));
    while (p.length < L) {
      const h = p[p.length - 1];
      const cand = NB[h].filter((j) => g[j] === -1 && NB[j].every((x) => g[x] !== k || x === h));
      if (!cand.length) break;
      let m2 = 9; for (const j of cand) m2 = Math.min(m2, deg(j));
      const j = pick(rand() < 0.7 ? cand.filter((x) => deg(x) === m2) : cand); g[j] = k; p.push(j); left--;
    }
    paths.push(p);
  }
  return normalize(paths);
}

const answer = (ps: Paths) => { const s = new Array<number>(N); ps.forEach((p, k) => { for (const c of p) s[c] = k; }); return s; };
const str = (s: number[]) => s.map((v) => String.fromCharCode(97 + v)).join('');

// the one-answer checker runs as one python process
const sat = spawn('python3', [new URL('../sat_server.py', import.meta.url).pathname], { stdio: ['pipe', 'pipe', 'inherit'] });
const lines = createInterface({ input: sat.stdout });
const waiting: ((v: { u?: boolean; alt?: number[] | null }) => void)[] = [];
lines.on('line', (l) => waiting.shift()?.(JSON.parse(l)));
const check = (s: number[]) => new Promise<{ u?: boolean; alt?: number[] | null }>((res) => { waiting.push(res); sat.stdin.write(JSON.stringify({ g: str(s) }) + '\n'); });

let made = 0;
const stats = { grown: 0, fixed: 0, unique: 0, solved: 0, sat: 0, satMs: 0, solveMs: 0 };
const T0 = Date.now();
setInterval(() => console.error(n, Math.round((Date.now() - T0) / 1000) + 's', JSON.stringify(stats)), 60000).unref();
while (made < count) {
  let ps = grow();
  if (!ps) continue;
  stats.grown++;
  for (let tries = 0; tries < 25 && ps; tries++) {
    const ts = Date.now();
    const r = await check(answer(ps));
    stats.sat++; stats.satMs += Date.now() - ts;
    if (r.u) {
      stats.unique++; if (tries) stats.fixed++;
      const ends = ps.map((p) => [p[0], p[p.length - 1]] as [number, number]);
      const sol = answer(ps);
      const t1 = Date.now();
      const res = process.env.NOSOLVE ? { done: false, grid: [], steps: [] } : solveSteps(n, ends);
      stats.solveMs += Date.now() - t1;
      if (process.env.DUMP) appendFileSync(process.env.DUMP, JSON.stringify({ g: str(sol), solved: res.done }) + '\n');
      if (res.done && res.grid.every((v, i) => v === sol[i])) {
        stats.solved++; made++;
        const d = res.steps.reduce((a, st) => a + RULE_W[st.rule], 0);
        console.log(JSON.stringify({ g: str(sol), d: Math.round(d * 10) / 10, k: ps.length }));
      }
      break;
    }
    if (!r.alt) break;
    // reshape the trails the second answer changes
    const sol = answer(ps);
    const diff = new Set<number>(); r.alt.forEach((v, i) => { if (v !== sol[i]) diff.add(sol[i]); });
    let next: Paths | null = null;
    for (let m = 0; m < 10 && !next; m++) {
      const rw = rewires(ps, (i) => diff.has(i));
      if (!rw.length) break;
      next = normalize(applyRewire(ps, pick(rw)));
    }
    ps = next;
  }
}
console.error(n, JSON.stringify(stats));
sat.stdin.end();
