import { hash, rng } from '@/features/sky/tower';
import {
  BAND_H, BAR_OFF, barP, clamp, dAt, DRONE_OFF, droneP, EDGE, gapAt, GATE_W, MOVE_AMP, MOVE_W, moveP, OPENS, RING_EVERY, SPACING, stepAt, THEME_EVERY, windP,
} from './tune';

/**
 * One Jet Hop course: an endless row of gates made from a seed (the same seed always gives the same course, so you and
 * the rival fly the same one). Gate k (1, 2, 3...) of the course is gate `start + k` of the difficulty curve (tune.ts
 * dAt): Free play starts at 0, a match level further in. Obstacles sit between gate k and gate k + 1 and belong to k.
 */
export type Gate = {
  k: number;
  /** left edge of the pipes, course units */
  x: number;
  /** middle of the gap and its height */
  cy: number;
  gap: number;
  /** moving gate: slide size (0 = still) and phase */
  amp: number;
  ph: number;
  ring: boolean;
  /** where this gate's boost fuel cell sits (only when ring): 1 high in the gap, 2 low in the gap, 3 out in the open
   * between this gate and the next (Yazan 2026-12-14: a small pickup in different places, not a ring in the middle) */
  cell: number;
  /** the theme its pipes are drawn in */
  theme: number;
  /** obstacles after this gate (0 = none): a spinning bar or a drone (y = its middle), a fan (dir 1 = blows up) */
  bar: number;
  barY: number;
  drone: number;
  droneY: number;
  wind: number;
};

export class Course {
  __workletClass = true;
  gates: Gate[] = [];
  private rand: () => number;
  constructor(public seed: number, public start: number) {
    this.rand = rng(hash(seed, 17));
  }

  /** the course's gate k (made on first ask, in order) */
  gate(k: number): Gate {
    while (this.gates.length < k) this.make();
    return this.gates[k - 1];
  }

  private make() {
    const k = this.gates.length + 1;
    const g = this.start + k;
    const D = dAt(g);
    const r = this.rand;
    const prev = this.gates[k - 2];
    const gap = gapAt(D);
    const lo = EDGE, hi = BAND_H - EDGE;
    // after an obstacle the next gap stays near (you already dodge the obstacle) and never moves
    const busy = !!prev && (prev.bar !== 0 || prev.drone !== 0 || prev.wind !== 0);
    const step = busy ? Math.min(90, stepAt(D)) : stepAt(D);
    let cy = prev ? prev.cy + (r() - 0.5) * 2 * step : BAND_H / 2 + (r() - 0.5) * 120;
    // ...and never moves toward the obstacle's side (the way past it stays open)
    const os = prev ? Math.sign(prev.bar ? prev.barY : prev.drone ? prev.droneY : 0) : 0;
    if (prev && os !== 0 && (cy - prev.cy) * os > 0) cy = prev.cy - (cy - prev.cy);
    cy = clamp(cy, lo, hi);
    const mv = r();
    const moving = g >= OPENS.move && k > 1 && !busy && mv < moveP(D);
    const gt: Gate = {
      k, x: 600 + (k - 1) * SPACING, cy, gap, amp: 0, ph: r() * 6.28, ring: k % RING_EVERY === 0, cell: 0,
      theme: Math.floor(g / THEME_EVERY) % 5, bar: 0, barY: 0, drone: 0, droneY: 0, wind: 0,
    };
    if (moving) gt.amp = MOVE_AMP * (0.8 + r() * 0.4);
    // obstacles between gates (one at most), each placed off the straight line from this gap to the next
    // a moving gate has no obstacle after it
    const roll = moving ? 1 : r();
    const side = r() < 0.5 ? -1 : 1;
    if (g >= OPENS.wind && roll < windP(D)) gt.wind = side;
    else if (g >= OPENS.drones && roll < windP(D) + droneP(D)) { gt.drone = 1; gt.droneY = side * DRONE_OFF; }
    else if (g >= OPENS.bars && roll < windP(D) + droneP(D) + barP(D)) { gt.bar = side; gt.barY = side * BAR_OFF; }
    // the fuel cell's place comes from its own hash, so the course itself (and the rival times) stay the same
    if (gt.ring) {
      const h = rng(hash(this.seed + k * 7919, 91))();
      gt.cell = h < 0.34 ? 1 : h < 0.67 ? 2 : 3;
      // out in the open only where the way to the next gate is clear (no obstacle, no moving gate)
      if (gt.cell === 3 && (gt.amp || gt.bar || gt.drone || gt.wind)) gt.cell = h < 0.83 ? 1 : 2;
    }
    this.gates.push(gt);
  }

  /** the gap's middle of gate `q` at time t (moving gates slide), before any rival effect */
  cyAt(q: Gate, t: number) {
    return q.amp ? clamp(q.cy + Math.sin(t * MOVE_W + q.ph) * q.amp, EDGE - 40, BAND_H - EDGE + 40) : q.cy;
  }
  /** the x between gate q and the next one (where its obstacle sits) */
  midX(q: Gate) {
    return q.x + GATE_W + (SPACING - GATE_W) / 2;
  }
}
