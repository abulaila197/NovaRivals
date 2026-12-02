import { Board, type BoardSpec } from '../../src/features/crystal/rules';
const spec: BoardSpec = { cols: 8, rows: 8, colors: 5, goals: [{ kind: 'color', c: 0, n: 30 }, { kind: 'ice', n: 6 }, { kind: 'crate', n: 4 }, { kind: 'pod', n: 3 }], seed: 42,
  ice: ['00000000','00000000','00000000','00000000','00000000','00000000','11000011','11000011'],
  crates: ['00000000','00000000','00011000','00000000','00000000','00000000','00000000','00000000'],
  mask: ['........','........','........','........','........','........','........','........'],
  pods: { total: 3, chars: ['kit','bibo','halo'] } };
let bad = 0, moves = 0, made = 0, fired = 0, casc = 0, shuffles = 0;
for (let s = 0; s < 200; s++) {
  const b = new Board({ ...spec, seed: s });
  for (let m = 0; m < 60 && !b.done(); m++) {
    const ms = b.moves();
    if (!ms.length) { bad++; console.log('no moves', s); break; }
    const [a, c] = ms[Math.floor(Math.random() * ms.length)];
    const r = b.act(a, c);
    moves++; made += r.made; fired += r.fired; casc += r.cascades;
    if (r.events.some((e) => e.type === 'shuffle')) shuffles++;
    if (!r.ok) { bad++; console.log('not ok'); }
    for (let i = 0; i < b.cells.length; i++) if (b.open(i) && !b.cells[i].p) { bad++; console.log('empty cell', s, m, i); break; }
    if (b.findGroups().length) { bad++; console.log('match left', s, m); }
  }
}
console.log({ bad, moves, made, fired, casc, shuffles });
{
  const lefts: number[][] = [];
  for (let s = 0; s < 50; s++) {
    const b = new Board({ ...spec, seed: s });
    let m = 0;
    for (; m < 80 && !b.done(); m++) { const ms = b.moves(); const [a, c] = ms[Math.floor(Math.random() * ms.length)]; b.act(a, c); }
    lefts.push([...b.left, m]);
  }
  console.log(lefts.slice(0, 12).map((x) => x.join(',')).join(' | '));
}
