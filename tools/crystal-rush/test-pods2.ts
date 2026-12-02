import { Board } from '../../src/features/crystal/rules';
import { hash, matchSpec } from '../../src/features/crystal/levels';
import { rankMoves } from '../../src/features/crystal/bot';
const b = new Board(matchSpec(7, hash(7031, 9)));
const show = () => { const out: string[] = []; for (let r = 0; r < b.rows; r++) { let s = ''; for (let c = 0; c < b.cols; c++) { const x = b.cells[b.idx(r, c)]; s += x.hole ? '#' : !x.p ? '_' : x.p.kind === 'pod' ? 'P' : x.p.sp ? x.p.sp[0].toUpperCase() : String(x.p.c); } out.push(s); } return out.join('\n'); };
for (let m = 0; m < 60 && !b.done(); m++) { const all = rankMoves(b); const r = all[0]; b.act(r.m[0], r.m[1]); if (m % 8 === 0) console.log('after', m + 1, 'left', b.left.join(','), 'spawn', b.podsLeftToSpawn, 'top', all.slice(0,3).map(x=>x.s.toFixed(1)+':'+x.m).join(' '), '\n' + show()); }
{
  const r = b.act(19, 19);
  console.log('ok', r.ok, 'end', r.end, 'events', r.events.map((e) => e.type).join(','));
  console.log(show());
}
