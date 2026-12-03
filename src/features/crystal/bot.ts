import { Board, mulberry, type Result } from './rules';

/**
 * Crystal Rush players made of code: they pick swaps on a copy of the board (the same pieces drop in as for you).
 * - "average": sees the goal colours and the obvious specials, not always the best swap (a soft pick among the good
 *   ones), thinks ~1.3 s per swap
 * - "perfect": always the best swap it can see (goal pieces now, specials made / fired), no think time, fast hands
 * They time every swap with the board's own motion (Result.end), so the rival profile, the move limits and the play
 * all agree. Used by levels (move limits), profile (rival times), the Co-op teammate and Cortex's power.
 */
export type Move = [number, number];

/** how good a swap's result is for a player chasing the goals */
export function scoreResult(r: Result, before: Board, after: Board) {
  let s = r.gains.length * 10 + r.made * 4 + r.fired * 2.5 + r.popped * 0.15 + r.cascades * 0.5;
  // getting a pod lower is progress too
  if (before.goals.some((g) => g.kind === 'pod')) s += podDrop(before, after) * 4;
  return s;
}
function podDrop(a: Board, b: Board) {
  const rows = (x: Board) => { let n = 0; for (let i = 0; i < x.cells.length; i++) if (x.cells[i].p?.kind === 'pod') n += x.rc(i)[0]; return n; };
  return rows(b) - rows(a);
}

/** every counting swap with its score (each tried on a copy) */
export function rankMoves(b: Board): { m: Move; s: number; r: Result }[] {
  const out: { m: Move; s: number; r: Result }[] = [];
  for (const m of b.moves()) {
    const c = b.clone();
    const r = c.act(m[0], m[1]);
    out.push({ m, s: scoreResult(r, b, c), r });
  }
  return out.sort((x, y) => y.s - x.s);
}
export function bestMove(b: Board): Move | null {
  const all = rankMoves(b);
  return all.length ? all[0].m : null;
}

export const HAND_S = 0.45;
export const AVG_THINK_S = 1.3;
/** first look at a new board */
export const LOOK_S = 1.5;

/**
 * Plays a board to the end. Returns when each goal unit landed (seconds from the start) and the swaps used.
 * `noise` 0 = perfect, ~1 = average player.
 */
export function playOut(start: Board, kind: 'perfect' | 'average', seed = 1, maxMoves = 120) {
  const b = start.clone();
  const rnd = mulberry(seed * 7919 + 17);
  const units: number[] = [];
  let t = kind === 'perfect' ? 0.3 : LOOK_S;
  let moves = 0;
  while (!b.done() && moves < maxMoves) {
    const all = rankMoves(b);
    if (!all.length) break;
    let pick = all[0];
    if (kind === 'average') {
      // a soft pick: good swaps are likely, the best one is not certain
      const top = all.slice(0, 8);
      const w = top.map((x) => Math.exp((x.s - top[0].s) / 4));
      let z = rnd() * w.reduce((a, c) => a + c, 0);
      for (let i = 0; i < top.length; i++) { z -= w[i]; if (z <= 0) { pick = top[i]; break; } }
      t += AVG_THINK_S * (0.6 + 0.8 * rnd());
    }
    t += HAND_S;
    const r = b.act(pick.m[0], pick.m[1]);
    for (const g of r.gains) units.push(t + g);
    t += r.end;
    moves += 1;
  }
  units.sort((a, c) => a - c);
  return { units, moves, time: t, done: b.done() };
}
