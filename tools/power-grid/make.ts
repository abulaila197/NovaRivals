/**
 * Power Grid's 500 boards (Yazan 2026-12-02): 5x5 up to 10x10, getting bigger slowly; rocks and bridges from level 12,
 * some boards that wrap from level 35 (Yazan 2026-12-06: new things come earlier; were 60 and 150). Every board has exactly one answer (checked by the solver), its tiles start
 * scrambled. Writes assets/levels/power-grid.json. Run: npx esbuild tools/power-grid/make.ts --bundle --platform=node
 * --outfile=/tmp/pg-make.js && node /tmp/pg-make.js [from] [to] [out] (a range only remakes those levels into `out`; splice them in)
 */
import { writeFileSync } from 'fs';
import { countAnswers, encode, makeGrid, rng, scramble, type MakeOpts } from '../../src/features/pipe/model';

const COUNT = 500;
/** board side by level index */
function sizeOf(i: number) {
  if (i < 8) return 5;
  if (i < 40) return i % 5 === 4 ? 6 : 5 + (i > 20 ? 1 : 0);
  if (i < 100) return 6 + (i % 4 === 3 ? 1 : 0);
  if (i < 180) return 7 + (i % 5 === 4 ? 1 : 0);
  if (i < 270) return 8 + (i % 6 === 5 ? 1 : 0) - (i % 7 === 0 ? 1 : 0);
  if (i < 380) return 9 - (i % 5 === 0 ? 1 : 0);
  return 10 - (i % 4 === 0 ? 1 : 0);
}
const pods = (n: number): [number, number] => ({ 5: [4, 6], 6: [5, 7], 7: [6, 9], 8: [7, 10], 9: [8, 11], 10: [9, 12] } as Record<number, [number, number]>)[n];

const from = +(process.argv[2] ?? 0);
const to = +(process.argv[3] ?? COUNT);
const file = process.argv[4] ?? 'assets/levels/power-grid.json';
const out: string[] = [];
const stats: Record<string, number> = {};
for (let i = from; i < to; i++) {
  const r = rng(i * 31337 + 5);
  const n = sizeOf(i);
  const special = i >= 11;
  const wrap = i >= 34 && i % 3 === 0;
  const rocks = special && r() < 0.45 ? 1 + Math.floor(r() * (n >= 8 ? 3 : 2)) : 0;
  const bridges = special && !wrap && r() < 0.4 ? 1 + (n >= 8 && r() < 0.4 ? 1 : 0) : 0;
  const [lo, hi] = pods(n);
  const op: MakeOpts = { n, wrap, rocks, bridges, minPods: lo, maxPods: hi + (wrap ? 2 : 0), straight: 0.35 };
  let made = '';
  for (let s = 0; s < 40000 && !made; s++) {
    const g = makeGrid(i * 100003 + s, op);
    if (!g) continue;
    const a = countAnswers(g, 2, 60000);
    if (!a.complete || a.answers !== 1) continue;
    made = encode(g, scramble(g, i * 7 + s));
  }
  if (!made) { console.error('FAILED', i, JSON.stringify(op)); process.exit(1); }
  out.push(made);
  const key = `${n}${wrap ? 'w' : ''}`;
  stats[key] = (stats[key] ?? 0) + 1;
  if (i % 50 === 0) console.log(i, made.slice(0, 40));
}
writeFileSync(file, JSON.stringify(out));
console.log(stats);
