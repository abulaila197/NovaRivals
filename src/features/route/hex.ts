import type { CharId } from '@/features/characters/data';
import type { EffectId } from '@/features/rivals/effects';
import { canStep, nb, reachedOf, type Route, type Rules } from './model';

/**
 * Crew Route's part of the 15 rival effects (Yazan 2026-12-03, approved as listed). The shared effect picture plays
 * first (the board is locked for it, like every game); then this game's own part stays on the board for a while
 * (HEX_STAY times the effect's time), so an effect always really gets in the way:
 * Bibo blanks the face row, Linky cuts 4 cells off your line, Bloop puts bubbles on 4 cells ahead (tap to pop), Pixel
 * swaps 2 faces as decoys (touching one is blocked, no heart), Sprocket drops 3 bolts (2 taps each), Kit tapes 3 sides
 * next to your line, Bulwark closes the row with the most empty cells, Vex mirrors your drag left / right, Nimbus' wind
 * blows the line back a cell every 2 s, Ember cuts back to the last character you reached (8 cells at most), Cortex
 * shows the board flipped, Zenith's disco hides a 3x3 block, Argo freezes 6 empty cells, Sovereign keeps the board dark
 * but for a light at the line's end, Halo's feathers cover half the board.
 */
export const HEX_STAY = 1.3;
export const WIND_MS = 2000;
export const STATIC_CUT = 4;
export const SLASH_MAX = 8;

export type Hex = {
  id: EffectId;
  until: number;
  cells: number[];
  /** bolts: cell -> taps left */
  bolts?: Map<number, number>;
  tape?: [number, number][];
  row?: number;
  half?: 'top' | 'left';
  decoy?: Map<number, CharId>;
};
type Ctx = { route: Route; rules: Rules; line: number[]; faces: CharId[]; rand: () => number };

/** the longest start of your line that follows the answer */
export function goodPrefix(route: Route, line: number[]) {
  let i = 0;
  while (i < line.length && line[i] === route.path[i]) i++;
  return i;
}

/** empty cells (not on the line, not a character) nearest the line's end, walking over empty cells; the answer's next
 * cells come first when your line is right so far (an effect should land where you are going) */
function ahead(c: Ctx, count: number, spread = 1) {
  const { route, rules, line } = c;
  const n = rules.n;
  const used = new Set(line);
  const out: number[] = [];
  const g = goodPrefix(route, line);
  if (g === line.length) {
    for (let p = g; p < route.path.length && out.length < count * spread; p++) {
      const cell = route.path[p];
      if (!rules.stopAt[cell]) out.push(cell);
    }
  }
  const seen = new Set<number>([line[line.length - 1]]);
  const q = [line[line.length - 1]];
  while (q.length && out.length < count * spread * 2) {
    const x = q.shift()!;
    for (let d = 0; d < 4; d++) {
      const o = nb(n, x, d);
      if (o < 0 || seen.has(o) || used.has(o)) continue;
      seen.add(o);
      q.push(o);
      if (!rules.stopAt[o] && !out.includes(o)) out.push(o);
    }
  }
  // pick `count` of the first ones (a little random so it is not always the same)
  const pool = out.slice(0, Math.max(count, Math.round(count * spread)));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(c.rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, count);
}

/** the effect's own part: what stays on the board, and a cut of your line that happens at once (cells to keep) */
export function startHex(id: EffectId, c: Ctx, until: number): { hex: Hex; keep?: number } {
  const { rules, line, route } = c;
  const n = rules.n;
  const hex: Hex = { id, until, cells: [] };
  const reached = reachedOf(rules, line);
  switch (id) {
    case 'static':
      return { hex, keep: Math.max(1, line.length - STATIC_CUT) };
    case 'clawSlash': {
      // back to the last character reached (the one before, when the line ends on one), 8 cells at most
      const want = line[line.length - 1] === rules.stopCells[reached - 1] ? reached - 2 : reached - 1;
      const at = want >= 0 ? line.indexOf(rules.stopCells[want]) : 0;
      return { hex, keep: Math.max(1, at + 1, line.length - SLASH_MAX) };
    }
    case 'underwater': hex.cells = ahead(c, 4); break;
    case 'boltRain': { const cs = ahead(c, 3, 1.5); hex.cells = cs; hex.bolts = new Map(cs.map((x) => [x, 2])); break; }
    case 'freeze': hex.cells = ahead(c, 6, 1.6); break;
    case 'cautionTape': {
      // sides your line would cross next: along the answer when you are on it, else round the line's end
      const tape: [number, number][] = [];
      const g = goodPrefix(route, line);
      const sides: [number, number][] = [];
      if (g === line.length) for (let p = g - 1; p < route.path.length - 1 && sides.length < 8; p++) {
        const a = route.path[p], b = route.path[p + 1];
        for (let d = 0; d < 4; d++) if (nb(n, a, d) === b) sides.push([a, d]);
      }
      for (const cell of [line[line.length - 1], ...ahead(c, 4)]) for (let d = 0; d < 4; d++) {
        const o = nb(n, cell, d);
        if (o >= 0 && !line.includes(o) && canStep(rules, cell, o)) sides.push([cell, d]);
      }
      for (const s of sides) if (tape.length < 3 && !tape.some(([a, d]) => a === s[0] && d === s[1])) tape.push(s);
      hex.tape = tape;
      break;
    }
    case 'groundPound': {
      const used = new Set(line);
      let best = 0, bestN = -1;
      for (let r = 0; r < n; r++) {
        let s = 0;
        for (let x = 0; x < n; x++) if (!used.has(r * n + x)) s++;
        if (s > bestN) { bestN = s; best = r; }
      }
      hex.row = best;
      break;
    }
    case 'pixelate': {
      // the next character and a later one swap faces on the board
      const next = reached;
      const later = rules.stopCells.map((_, j) => j).filter((j) => j > next && j < rules.stopCells.length - 1);
      const other = later.length ? later[Math.floor(c.rand() * later.length)] : next + 1 < rules.stopCells.length ? next + 1 : -1;
      if (next < rules.stopCells.length && other > 0 && other !== next) {
        hex.decoy = new Map([[rules.stopCells[next], c.faces[other]], [rules.stopCells[other], c.faces[next]]]);
        hex.cells = [rules.stopCells[next], rules.stopCells[other]];
      }
      break;
    }
    case 'disco': {
      // the 3x3 block with the most empty cells
      const used = new Set(line);
      let best = 0, bestN = -1;
      for (let y = 0; y <= n - 3; y++) for (let x = 0; x <= n - 3; x++) {
        let s = 0;
        for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) if (!used.has((y + dy) * n + x + dx)) s++;
        if (s > bestN) { bestN = s; best = y * n + x; }
      }
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) hex.cells.push(best + dy * n + dx);
      break;
    }
    case 'featherStorm': hex.half = c.rand() < 0.5 ? 'top' : 'left'; break;
    default: break;
  }
  return { hex };
}
