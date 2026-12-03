/** Joins the parts made by make.ts (in order) into assets/levels/crew-route.json and prints a summary. */
import { readFileSync, writeFileSync } from 'fs';
import { decode } from '../../src/features/route/model.ts';

const parts = process.argv.slice(2);
const all: string[] = parts.flatMap((p) => JSON.parse(readFileSync(p, 'utf8')));
writeFileSync('assets/levels/crew-route.json', JSON.stringify(all));
const by: Record<string, { n: number; stops: number[]; walls: number; ow: number }> = {};
all.forEach((s) => { const r = decode(s); const b = (by[r.n] ??= { n: 0, stops: [], walls: 0, ow: 0 }); b.n++; b.stops.push(r.stops.length); b.walls += r.walls.length; b.ow += r.oneway.length; });
for (const [n, b] of Object.entries(by)) console.log(`${n}x${n}: ${b.n} boards, stops ${Math.min(...b.stops)}-${Math.max(...b.stops)} (avg ${(b.stops.reduce((a, x) => a + x, 0) / b.n).toFixed(1)}), walls ${b.walls}, one-way ${b.ow}`);
console.log('total', all.length);
