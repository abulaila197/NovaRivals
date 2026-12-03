import type { CharId } from '@/features/characters/data';
import type { EffectId } from '@/features/rivals/effects';
import type { StringKey } from '@/i18n/strings';
import { bits, isRight, nb, powerOf, tapsToSolve, type Grid } from './model';

/**
 * Power Grid's 15 character powers (Yazan 2026-12-02, approved as listed): your main character's power. The meter
 * fills each time you bring power to a crew pod for the first time on a board; a power costs no tap and cannot be used
 * while a rival effect is on. Each power picks tiles here; the play screen turns them (with a flash) or marks them.
 */
export type PowerId = 'visor' | 'static' | 'bubble' | 'ghost' | 'gear' | 'claw' | 'shield' | 'zerog' | 'tailwind' | 'fire' | 'mind' | 'warp' | 'timefreeze' | 'ring' | 'wings';
export const POWER_OF: Record<CharId, PowerId> = {
  bibo: 'visor', linky: 'static', bloop: 'bubble',
  pixel: 'ghost', sprocket: 'gear', kit: 'claw',
  bulwark: 'shield', vex: 'zerog', nimbus: 'tailwind',
  ember: 'fire', cortex: 'mind', zenith: 'warp',
  argo: 'timefreeze', sovereign: 'ring', halo: 'wings',
};
export const POWER_KEY: Record<PowerId, StringKey> = {
  visor: 'pgPwVisor', static: 'pgPwStatic', bubble: 'pgPwBubble', ghost: 'pgPwGhost', gear: 'pgPwGear', claw: 'pgPwClaw',
  shield: 'pgPwShield', zerog: 'pgPwZerog', tailwind: 'pgPwTailwind', fire: 'pgPwFire', mind: 'pgPwMind', warp: 'pgPwWarp',
  timefreeze: 'pgPwFreeze', ring: 'pgPwRing', wings: 'pgPwWings',
};
/** pods you must power (first time each, any board) to fill the meter; a skin fills it faster (PlayArea) */
export const METER_FULL = 8;
/** the banner (face + name) plays this long before the power hits */
export const BANNER_MS = 900;
/** Vex: free taps; Argo: seconds the race clock stops (taps free too); Bibo / Pixel: how long their marks stay */
export const ZEROG_TAPS = 5;
export const FREEZE_S = 8;
export const MARK_S = 4;
export const GHOST_S = 3;

type Ctx = { g: Grid; o: number[]; locked: Set<number>; rand: () => number };

const wrongs = (c: Ctx) => c.g.sol.map((_, i) => i).filter((i) => c.g.kind[i] === 'pipe' && !isRight(c.g, c.o, i) && !c.locked.has(i));
/** wrong tiles touching the powered part (the next ones a player would turn) */
export function frontier(c: Ctx) {
  const { on } = powerOf(c.g, c.o);
  const w = new Set(wrongs(c));
  // walk the SOLVED pipes out from the powered part: the first wrong tiles met, nearest first
  const seen = new Uint8Array(c.g.n * c.g.n);
  const q: number[] = [];
  for (let i = 0; i < on.length; i++) if (on[i] && isRight(c.g, c.o, i)) { seen[i] = 1; q.push(i); }
  if (!q.length) { seen[c.g.src] = 1; q.push(c.g.src); }
  const out: number[] = [];
  if (w.has(c.g.src)) out.push(c.g.src);
  while (q.length) {
    const x = q.shift()!;
    for (let d = 0; d < 4; d++) {
      if (!(c.g.sol[x] & (1 << d))) continue;
      const j = nb(c.g, x, d);
      if (j < 0 || seen[j]) continue;
      seen[j] = 1;
      if (w.has(j)) out.push(j);
      q.push(j);
    }
  }
  // anything left (cut off behind a locked wrong tile): add it at the end
  for (const i of w) if (!out.includes(i)) out.push(i);
  return out;
}
const pickRandom = (xs: number[], n: number, r: () => number) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
};
/** the row (or column) with the most wrong tiles */
function busiestLine(c: Ctx, col: boolean) {
  const n = c.g.n;
  const w = new Set(wrongs(c));
  let best = 0, bestN = -1;
  for (let a = 0; a < n; a++) {
    let s = 0;
    for (let b = 0; b < n; b++) if (w.has(col ? b * n + a : a * n + b)) s++;
    if (s > bestN) { bestN = s; best = a; }
  }
  return best;
}
/** the solved path from the core to a pod (pipe tiles on it; a bridge is passed straight through) */
function pathTo(g: Grid, pod: number) {
  const prev = new Map<number, number>([[g.src, -1]]);
  const q = [g.src];
  while (q.length) {
    const x = q.shift()!;
    if (x === pod) break;
    for (let d = 0; d < 4; d++) {
      if (!(g.sol[x] & (1 << d))) continue;
      let j = nb(g, x, d);
      if (j >= 0 && g.kind[j] === 'bridge') j = nb(g, j, d);
      if (j < 0 || prev.has(j)) continue;
      prev.set(j, x);
      q.push(j);
    }
  }
  if (!prev.has(pod)) return [];
  const out: number[] = [];
  for (let x = pod; x >= 0; x = prev.get(x)!) out.push(x);
  return out.reverse();
}

/** what a power does: tiles to turn right, tiles to mark, and the extras */
export type PowerResult = {
  fix: number[];
  /** Bibo: marked tiles with the taps they need; Pixel: tiles whose solved pipes are drawn faintly */
  marks?: { i: number; taps: number }[];
  ghost?: number[];
  shield?: boolean;
  freeTaps?: number;
  freezeS?: number;
  /** Halo: the player picks a tile, twice */
  aim?: number;
};

export function runPower(id: PowerId, c: Ctx, pods: number[]): PowerResult {
  const { g } = c;
  const n = g.n;
  const w = wrongs(c);
  const fr = frontier(c);
  switch (id) {
    case 'visor': return { fix: [], marks: fr.slice(0, 3).map((i) => ({ i, taps: tapsToSolve(g, c.o[i], i) })) };
    case 'static': return { fix: pickRandom(w, 2, c.rand) };
    case 'bubble': return { fix: fr.slice(0, 3) };
    case 'ghost': {
      const { on } = powerOf(g, c.o);
      const dark = pods.filter((p) => !on[p]);
      const pod = dark.length ? dark[Math.floor(c.rand() * dark.length)] : pods[0];
      return { fix: [], ghost: pod === undefined ? [] : pathTo(g, pod).filter((i) => g.kind[i] === 'pipe') };
    }
    case 'gear': { const r = busiestLine(c, false); return { fix: w.filter((i) => Math.floor(i / n) === r) }; }
    case 'claw': return { fix: fr.slice(0, 4) };
    case 'shield': {
      // the 2x2 block with the most wrong tiles
      const ws = new Set(w);
      let best = 0, bestN = -1;
      for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
        const s = [0, 1, n, n + 1].filter((d) => ws.has(y * n + x + d)).length;
        if (s > bestN) { bestN = s; best = y * n + x; }
      }
      return { fix: [0, 1, n, n + 1].map((d) => best + d).filter((i) => ws.has(i)), shield: true };
    }
    case 'zerog': return { fix: [], freeTaps: ZEROG_TAPS };
    case 'tailwind': return { fix: fr.slice(0, 4) };
    case 'fire': {
      const r = busiestLine(c, false), col = busiestLine(c, true);
      return { fix: w.filter((i) => Math.floor(i / n) === r || i % n === col) };
    }
    case 'mind': {
      // 4 stars: turns the 6 hardest tiles right, then reads the next 3 near the power and shows their taps
      const fix = [...w].sort((a, b) => tapsToSolve(g, c.o[b], b) * 4 + bits(g.sol[b]) - (tapsToSolve(g, c.o[a], a) * 4 + bits(g.sol[a]))).slice(0, 6);
      const done = new Set(fix);
      return { fix, marks: fr.filter((i) => !done.has(i)).slice(0, 3).map((i) => ({ i, taps: tapsToSolve(g, c.o[i], i) })) };
    }
    case 'warp': {
      const { on } = powerOf(g, c.o);
      const dark = pickRandom(pods.filter((p) => !on[p]), 2, c.rand);
      const ws = new Set(w);
      const fix = new Set<number>();
      for (const p of dark) for (const i of pathTo(g, p)) if (ws.has(i)) fix.add(i);
      return { fix: [...fix] };
    }
    case 'timefreeze': return { fix: [], freezeS: FREEZE_S };
    case 'ring': return { fix: w.filter((i) => { const x = i % n, y = Math.floor(i / n); return x === 0 || y === 0 || x === n - 1 || y === n - 1; }) };
    case 'wings': return { fix: [], aim: 2 };
  }
}
/** Halo's wings on a picked tile: the 3x3 around it */
export function wingsAt(c: Ctx, at: number) {
  const n = c.g.n;
  const w = new Set(wrongs(c));
  const x0 = at % n, y0 = Math.floor(at / n);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = x0 + dx, y = y0 + dy;
    if (x < 0 || y < 0 || x >= n || y >= n) continue;
    if (w.has(y * n + x)) out.push(y * n + x);
  }
  return out;
}

// ---------- rival effects: what each one does to this board (Yazan 2026-12-02, approved as listed) ----------
/**
 * The shared effect picture plays first (the board is locked for it, like every game); then Power Grid's own part
 * stays on the board for a while, so an effect always really gets in the way: Bibo hides the glow, Linky spins 3
 * tiles, Bloop puts bubbles on 4 tiles (pop before turning), Pixel lights 3 tiles falsely, Sprocket rusts 3 tiles (2
 * taps a turn), Kit tapes 4 tiles, Bulwark walls a row, Vex turns taps the other way, Nimbus' wind spins a tile every
 * 2 s, Ember burns your locks, Cortex mirrors the board, Zenith spins a 3x3 block, Argo freezes 6 tiles, Sovereign
 * keeps the board dark, Halo's feathers cover half the board. Spins never touch locked tiles (Ember burns locks first).
 */
export type Hex = { id: EffectId; until: number; cells: number[]; row?: number; half?: 'top' | 'left' };

/** right tiles first (an effect undoes progress), never locked ones */
function victims(c: Ctx, count: number) {
  const cand = c.g.sol.map((_, i) => i).filter((i) => c.g.kind[i] === 'pipe' && !c.locked.has(i) && i !== c.g.src);
  const right = cand.filter((i) => isRight(c.g, c.o, i) && bits(c.g.sol[i]) !== 4);
  const rest = cand.filter((i) => !right.includes(i));
  return [...pickRandom(right, count, c.rand), ...pickRandom(rest, count, c.rand)].slice(0, count);
}

/** spins that happen at once, and the marks that stay */
export function startHex(id: EffectId, c: Ctx, until: number): { hex: Hex; spin: number[] } {
  const n = c.g.n;
  const hex: Hex = { id, until, cells: [] };
  let spin: number[] = [];
  switch (id) {
    case 'static': spin = victims(c, 3); break;
    case 'underwater': hex.cells = victims(c, 4); break;
    case 'pixelate': {
      const { on } = powerOf(c.g, c.o);
      hex.cells = pickRandom(c.g.sol.map((_, i) => i).filter((i) => c.g.kind[i] === 'pipe' && !on[i]), 3, c.rand);
      break;
    }
    case 'boltRain': hex.cells = victims(c, 3); break;
    case 'cautionTape': hex.cells = victims(c, 4); break;
    case 'groundPound': {
      const { on } = powerOf(c.g, c.o);
      // the row with the most work left
      let best = 0, bestN = -1;
      for (let r = 0; r < n; r++) {
        let s = 0;
        for (let x = 0; x < n; x++) { const i = r * n + x; if (c.g.kind[i] === 'pipe' && (!isRight(c.g, c.o, i) || !on[i])) s++; }
        if (s > bestN) { bestN = s; best = r; }
      }
      hex.row = best;
      break;
    }
    case 'disco': {
      // the 3x3 block with the most right, unlocked tiles
      let best = 0, bestN = -1;
      for (let y = 0; y <= n - 3; y++) for (let x = 0; x <= n - 3; x++) {
        let s = 0;
        for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) { const i = (y + dy) * n + x + dx; if (c.g.kind[i] === 'pipe' && !c.locked.has(i) && isRight(c.g, c.o, i)) s++; }
        if (s > bestN) { bestN = s; best = y * n + x; }
      }
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) { const i = best + dy * n + dx; if (c.g.kind[i] === 'pipe' && !c.locked.has(i) && i !== c.g.src) spin.push(i); }
      break;
    }
    case 'freeze': hex.cells = victims(c, 6); break;
    case 'featherStorm': hex.half = c.rand() < 0.5 ? 'top' : 'left'; break;
    case 'clawSlash': {
      // burns every lock; with no locks, the heat spins 2 right tiles instead
      if (!c.locked.size) spin = victims(c, 2);
      break;
    }
    default: break;
  }
  return { hex, spin };
}
/** how long an effect's own part stays after its picture, as a share of the effect's time */
export const HEX_STAY = 1.3;
