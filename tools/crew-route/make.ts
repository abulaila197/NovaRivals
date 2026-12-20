/**
 * Crew Route's 500 boards (Yazan 2026-12-03): 5x5 up to 10x10, getting bigger slowly; walls from level 12, one-way
 * cells from level 35 (Yazan 2026-12-06: new things come earlier; were 40 and 150). Every board has exactly one answer (checked by the solver) and at most 14 characters (the cast
 * has 15). Writes assets/levels/crew-route.json. Run (Node 22): node --experimental-strip-types tools/crew-route/make.ts
 * [from] [to] [out] — the range lets several copies run at once; merge with tools/crew-route/merge.ts.
 */
import { writeFileSync } from 'fs';
import { encode, makeRoute, rng, type MakeOpts } from '../../src/features/route/model.ts';

const COUNT = 500;
/** board side by level index */
export function sizeOf(i: number) {
  if (i < 10) return 5;
  if (i < 40) return i % 3 === 2 ? 6 : 5 + (i > 25 ? 1 : 0);
  if (i < 100) return 6 + (i % 4 === 3 ? 1 : 0);
  if (i < 180) return 7 + (i % 5 === 4 ? 1 : 0);
  if (i < 270) return 8 - (i % 7 === 0 ? 1 : 0);
  if (i < 380) return 9 - (i % 4 === 0 ? 1 : 0);
  return 10 - (i % 3 === 0 ? 1 : 0);
}
const WALLS: Record<number, [number, number]> = { 5: [2, 4], 6: [4, 7], 7: [8, 12], 8: [14, 20], 9: [20, 26], 10: [30, 36] };

const from = +(process.argv[2] ?? 0);
const to = +(process.argv[3] ?? COUNT);
const file = process.argv[4] ?? 'assets/levels/crew-route.json';
const out: string[] = [];
for (let i = from; i < to; i++) {
  const r = rng(i * 7349 + 11);
  const n = sizeOf(i);
  const [wl, wh] = WALLS[n];
  const walls = i >= 11 ? wl + Math.floor(r() * (wh - wl + 1)) : 0;
  const oneway = i >= 34 && r() < 0.6 ? 1 + Math.floor(r() * (n >= 8 ? 3 : 2)) : 0;
  const op: MakeOpts = { n, walls, oneway, minStops: n <= 5 ? 4 : 5, maxStops: n <= 5 ? 9 : n <= 6 ? 11 : 14, budget: 200000, timeMs: 20000 };
  let made = '';
  for (let s = 0; s < 400 && !made; s++) {
    const route = makeRoute(i * 100003 + s * 17, op);
    if (route) made = encode(route);
  }
  if (!made) { console.error('FAILED', i, JSON.stringify(op)); process.exit(1); }
  out.push(made);
  console.log(i, n, made.split('|')[3].split('.').length, 'stops');
}
writeFileSync(file, JSON.stringify(out));
