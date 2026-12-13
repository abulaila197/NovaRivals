import { DRONE_R, droneGap, FL, gapP, INNER_L, INNER_R, KINDS, numberFloorW, OPENS_MATCH, platW, clamp, type Opens } from './tune';

/**
 * A Sky Tower tower: the same seed always builds the same platforms, floor by floor, so you and the rival climb the
 * same tower and the bot can time it (profile.ts). Floors are built only when the camera gets near them.
 * Every floor has one platform you can stand on, except a planned gap (never two in a row, from the floor `opens.gap`);
 * breaking platforms are decoys added next to it, never the only way up.
 */
export type PlatKind = 'ground' | 'number' | 'plain' | 'break' | 'once' | 'move' | 'spring' | 'pad' | 'stair' | 'bridge' | 'mate';
export type Plat = {
  id: number;
  floor: number;
  /** left edge when still, width, top (y up) */
  x0: number;
  w: number;
  y: number;
  kind: PlatKind;
  /** moving platforms: amplitude, speed, phase */
  amp: number;
  spd: number;
  ph: number;
  /** when it broke / was used up (-1 = whole) */
  gone: number;
  /** the extra ones (pads, stairs, bridges, Co-op springs) leave at this time */
  until?: number;
};
export type Drone = { id: number; floor: number; y: number; x0: number; amp: number; spd: number; ph: number; dead: number };

export function hash(a: number, b: number) {
  'worklet';
  let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  return (x ^ (x >>> 15)) >>> 0;
}
export function rng(seed: number) {
  'worklet';
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Tower {
  /** the tower is built on the UI thread with the rules (worklet class, Yazan 2026-12-13: smooth on 120 Hz phones) */
  __workletClass = true;
  floors = new Map<number, Plat[]>();
  drones = new Map<number, Drone>();
  /** x middle of the standable platform of each floor (to keep the next one reachable), and planned gaps */
  private mid = new Map<number, number>();
  private gap = new Map<number, boolean>();
  /** floor i has no plank to stand on (made as the tower grows) */
  isGap(i: number) { return this.gap.get(i) ?? false; }
  private nextId = 1;
  private built = -1;
  constructor(public seed: number, public D: (floor: number) => number, public goal = Infinity, public opens: Opens = OPENS_MATCH) {}

  newId() { return this.nextId++; }

  /** the platforms of floor i (built on first ask; floors are built in order) */
  floor(i: number): Plat[] {
    if (i < 0) return [];
    const have = this.floors.get(i);
    if (have) return have;
    for (let f = this.built + 1; f < i; f++) this.build(f);
    return this.build(i);
  }
  drone(i: number) { this.floor(i); return this.drones.get(i); }

  private build(i: number): Plat[] {
    const r = rng(hash(this.seed, i));
    const D = this.D(i);
    const out: Plat[] = [];
    const span = INNER_R - INNER_L;
    const mk = (x0: number, w: number, kind: PlatKind, amp = 0, spd = 0): Plat => ({ id: this.nextId++, floor: i, x0, w, y: i * FL, kind, amp, spd, ph: r() * 6.283, gone: -1 });
    if (i === 0) {
      out.push(mk(INNER_L, span, 'ground'));
      this.mid.set(0, (INNER_L + INNER_R) / 2);
    } else if (i === this.goal) {
      // the goal floor of a match: wall to wall, so reaching its height always counts
      out.push(mk(INNER_L, span, 'number'));
      this.mid.set(i, (INNER_L + INNER_R) / 2);
    } else if (i % 10 === 0) {
      const w = numberFloorW(D);
      const x0 = INNER_L + 15 + r() * Math.max(0, span - 30 - w);
      out.push(mk(x0, w, 'number'));
      this.mid.set(i, x0 + w / 2);
    } else {
      const prevGap = this.gap.get(i - 1) ?? false;
      const isGap = !prevGap && (i + 1) % 10 !== 0 && i >= this.opens.gap && i !== this.goal - 1 && r() < gapP(D);
      this.gap.set(i, isGap);
      const prevMid = this.mid.get(i - 1) ?? this.mid.get(i - 2) ?? (INNER_L + INNER_R) / 2;
      const w = clamp(platW(D) * (0.85 + r() * 0.3), 56, 170);
      // within 230 units of the last standable platform (always reachable in one bounce)
      const lo = Math.max(INNER_L + 4, prevMid - 230 - w / 2);
      const hi = Math.min(INNER_R - 4 - w, prevMid + 230 - w / 2);
      // pick the spot farthest from the last 3 standable platforms (of a few tries), so every bounce needs steering
      const recent = [1, 2, 3].map((d) => this.mid.get(i - d)).filter((m): m is number => m !== undefined);
      let x0 = lo + r() * Math.max(0, hi - lo);
      let score = -1;
      for (let k = 0; k < 6; k++) {
        const x = lo + r() * Math.max(0, hi - lo);
        const m = x + w / 2;
        const d = Math.min(...recent.map((q) => Math.abs(q - m)), 999);
        if (d > score) { score = d; x0 = x; }
      }
      if (isGap) {
        // no platform to stand on: sometimes a decoy that breaks
        if (i >= this.opens.break && r() < 0.6) out.push(mk(x0, w, 'break'));
      } else {
        let kind: PlatKind = 'plain';
        const roll = r();
        const pm = i >= this.opens.move ? KINDS.move.p(D) : 0;
        const po = i >= this.opens.once ? KINDS.once.p(D) : 0;
        const ps = i >= this.opens.spring ? KINDS.spring.p() : 0;
        if (roll < pm) kind = 'move';
        else if (roll < pm + po) kind = 'once';
        else if (roll < pm + po + ps) kind = 'spring';
        let amp = 0;
        let spd = 0;
        let px = x0;
        if (kind === 'move') {
          amp = Math.min(70 + D * 40, (span - w) / 2 - 4);
          spd = 1.2 + D * 1.3;
          px = clamp(x0, INNER_L + amp + 2, INNER_R - w - amp - 2);
        }
        out.push(mk(px, w, kind, amp, spd));
        this.mid.set(i, px + w / 2);
        // a breaking decoy beside it
        if (i >= this.opens.break && r() < KINDS.break.p(D)) {
          const bw = clamp(platW(D) * 0.9, 56, 140);
          const left = px - INNER_L - 10;
          const right = INNER_R - (px + w) - 10;
          if (left > bw) out.push(mk(INNER_L + 4 + r() * (left - bw), bw, 'break'));
          else if (right > bw) out.push(mk(px + w + 10 + r() * (right - bw), bw, 'break'));
        }
      }
      if (!this.mid.has(i)) this.mid.set(i, prevMid);
    }
    if (i >= this.opens.drone && i % droneGap(D) === 0 && i % 10 !== 0) {
      const amp = (span - DRONE_R * 2) / 2 - 6;
      this.drones.set(i, { id: this.nextId++, floor: i, y: i * FL + FL * 0.55, x0: (INNER_L + INNER_R) / 2, amp, spd: 0.9 + D * 0.9, ph: r() * 6.283, dead: -1 });
    }
    this.floors.set(i, out);
    this.built = Math.max(this.built, i);
    return out;
  }
}

/** where a platform's left edge is at time t */
/** where a platform's left edge is at platform-clock time t (the clock stops during Argo's Time Freeze) */
export function platX(p: Plat, t: number) {
  'worklet';
  return (p.amp ? p.x0 + p.amp * Math.sin(p.spd * t + p.ph) : p.x0);
}
export function droneX(d: Drone, t: number) {
  'worklet';
  return d.x0 + d.amp * Math.sin(d.spd * t + d.ph);
}
