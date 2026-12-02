import { Board } from '../../src/features/crystal/rules';
for (const colors of [4, 5, 6]) {
  let n = 0, pop = 0, end = 0, made = 0, casc = 0, maxEnd = 0;
  for (let s = 0; s < 30; s++) {
    const b = new Board({ cols: 8, rows: 8, colors, goals: [{ kind: 'color', c: 0, n: 9999 }], seed: s });
    for (let m = 0; m < 40; m++) { const ms = b.moves(); const [a, c] = ms[Math.floor(Math.random() * ms.length)]; const r = b.swap(a, c); n++; pop += r.popped; end += r.end; made += r.made; casc += r.cascades; maxEnd = Math.max(maxEnd, r.end); }
  }
  console.log(colors, 'popped/move', (pop / n).toFixed(1), 'anim s/move', (end / n).toFixed(2), 'max', maxEnd.toFixed(1), 'specials/move', (made / n).toFixed(2), 'cascades/move', (casc / n).toFixed(2));
}
