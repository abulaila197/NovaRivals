import { Board } from '../../src/features/crystal/rules';
import { firePower, POWER_OF } from '../../src/features/crystal/powers';
for (const [ch, id] of Object.entries(POWER_OF)) {
  let gain = 0, bad = 0, end = 0;
  for (let s = 0; s < 40; s++) {
    const b = new Board({ cols: 8, rows: 8, colors: 6, goals: [{ kind: 'color', c: 2, n: 99 }, { kind: 'ice', n: 4 }, { kind: 'crate', n: 2 }], seed: s, ice: ['','','','','','','00110000','00110000'], crates: ['','','00000100','00000100'] });
    const r = firePower(b, id);
    gain += r.gains.length; end += r.end;
    for (let i = 0; i < b.cells.length; i++) if (b.open(i) && !b.cells[i].p) bad++;
    if (b.findGroups().length) bad++;
  }
  console.log(ch.padEnd(10), id.padEnd(9), 'goal units', (gain / 40).toFixed(1), 'anim', (end / 40).toFixed(2), 'bad', bad);
}
