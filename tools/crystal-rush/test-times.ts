import { Board } from '../../src/features/crystal/rules';
import { playOut } from '../../src/features/crystal/bot';
import { hash, matchSpec } from '../../src/features/crystal/levels';
for (let m = 1; m <= 9; m++) {
  const am: number[] = [], at: number[] = [], pt: number[] = [], pm: number[] = [];
  for (let s = 0; s < 16; s++) { const b = new Board(matchSpec(m, hash(m * 1000 + 31, s + 7))); const a = playOut(b, 'average', s + 3, 150), p = playOut(b, 'perfect', 1, 150); am.push(a.moves); at.push(a.time); pm.push(p.moves); pt.push(p.time); }
  const med = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1].toFixed(1);
  console.log('m', m, 'avg moves', med(am), 'avg s', med(at), '| perfect moves', med(pm), 's', med(pt));
}
