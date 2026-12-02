import { Board } from '../../src/features/crystal/rules';
import { getLevel } from '../../src/features/crystal/levels';
import { rankMoves } from '../../src/features/crystal/bot';
const lv = { spec: (require('../../src/features/crystal/levels') as typeof import('../../src/features/crystal/levels')).matchSpec(7, 12345) };
console.log(JSON.stringify(lv.spec.goals), lv.spec.mask, lv.spec.pods);
const b = new Board(lv.spec);
const show = () => { const out: string[] = []; for (let r = 0; r < b.rows; r++) { let s = ''; for (let c = 0; c < b.cols; c++) { const x = b.cells[b.idx(r, c)]; s += x.hole ? '#' : !x.p ? '_' : x.p.kind === 'pod' ? 'P' : x.p.sp ? x.p.sp[0].toUpperCase() : String(x.p.c); } out.push(s); } return out.join('\n'); };
console.log(show());
for (let m = 0; m < 40 && !b.done(); m++) { const r = rankMoves(b)[0]; b.act(r.m[0], r.m[1]); if (m % 5 === 4) console.log('after', m + 1, 'left', b.left.join(','), 'toSpawn', b.podsLeftToSpawn, '\n' + show()); }
