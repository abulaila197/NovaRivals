import type { BoardProfile, Step } from '@/features/games/types';
import type { Level } from './levels';
import { scan, type Mark, type ScanKind } from './logic';

/**
 * Moon Camp's game adapter for the rival system (Yazan 2026-11-28, rival system doc section 8). It answers three
 * questions for a board: how hard it is (T0, the time an average player needs), what the steps to solve it are (each
 * with a weight: easy rules are light, hard rules are heavy), and which steps place a face.
 *
 * The steps come from solving the board the way a person would, with the same rules and order as the Scan helper.
 */

/** How much thinking each rule takes (1 = finding the last free tile of a line). */
const RULE_W: Record<ScanKind | 'guess', number> = {
  clear: 0.45,
  placeSector: 1, placeRow: 1, placeCol: 1,
  sectorRow: 1.4, sectorCol: 1.4, rowSector: 1.4, colSector: 1.4,
  touchSector: 1.9, touchRow: 1.9, touchCol: 1.9,
  group: 2.4,
  // no rule fits (the hard 'try a tile' boards since 2026-12-06): trying a tile and following it through takes a
  // person much longer than one rule
  guess: 5,
};
/** Seconds one weight-1 step takes an average player. Tuned so a 5x5 board is about 30 s, an 8x8
 * about 1.5 min and a 10x10 about 2 min (to be tuned again from real play). */
export const STEP_S = 3.2;

const cache = new Map<string, BoardProfile>();

export function boardProfile(lv: Level): BoardProfile {
  const id = `${lv.n}|${lv.reg.map((r) => r.join('')).join('')}|${lv.sol.join('')}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const { n, reg, sol } = lv;
  const marks: Mark[][] = Array.from({ length: n }, () => new Array<Mark>(n).fill(0));
  const steps: Step[] = [];
  let placed = 0;
  let hardest = 1;
  for (let guard = 0; placed < n && guard < 400; guard++) {
    const r = scan(n, reg, sol, marks, 99);
    if (r?.place) {
      marks[r.place[0]][r.place[1]] = 2;
      placed += 1;
      steps.push({ w: RULE_W[r.kind], place: true });
    } else if (r) {
      for (const [y, x] of r.xs) marks[y][x] = 1;
      steps.push({ w: RULE_W[r.kind], place: false });
      hardest = Math.max(hardest, RULE_W[r.kind]);
    } else {
      // no rule found (grade-5 boards): a person tries tiles until one works
      const row = sol.findIndex((c, y) => marks[y][c] !== 2);
      marks[row][sol[row]] = 2;
      placed += 1;
      steps.push({ w: RULE_W.guess, place: true });
      hardest = RULE_W.guess;
    }
  }
  const sum = steps.reduce((a, s) => a + s.w, 0);
  // bigger boards also take longer to look over
  const T0 = STEP_S * sum * (1 + 0.12 * (n - 5)) + 6;
  const out = { T0, size: n, steps, hardest };
  cache.set(id, out);
  return out;
}
