import { Board, type BoardSpec } from '../../src/features/crystal/rules';
import { playOut } from '../../src/features/crystal/bot';
const mk = (seed: number, colors: number, goals: BoardSpec['goals']): BoardSpec => ({ cols: 8, rows: 8, colors, goals, seed });
for (const [colors, goals] of [[5, [{ kind: 'color', c: 0, n: 20 }]], [5, [{ kind: 'color', c: 0, n: 25 }, { kind: 'color', c: 3, n: 25 }]], [6, [{ kind: 'color', c: 1, n: 30 }, { kind: 'color', c: 4, n: 30 }]]] as const) {
  const t0 = Date.now();
  const res = { pm: [] as number[], pt: [] as number[], am: [] as number[], at: [] as number[] };
  for (let s = 0; s < 10; s++) {
    const b = new Board(mk(s, colors, goals as never));
    const p = playOut(b, 'perfect', s); const a = playOut(b, 'average', s);
    res.pm.push(p.moves); res.pt.push(p.time); res.am.push(a.moves); res.at.push(a.time);
  }
  const avg = (x: number[]) => (x.reduce((a, b) => a + b, 0) / x.length).toFixed(1);
  console.log(colors, JSON.stringify(goals), 'perfect', avg(res.pm), 'moves', avg(res.pt), 's | avg', avg(res.am), 'moves', avg(res.at), 's | ms per pair', (Date.now() - t0) / 10);
}
