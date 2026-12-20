import type { EffectId } from '@/features/rivals/effects';
import { hash, rng } from '@/features/sky/tower';
import { Course, type Gate } from './course';
import {
  BAND_H, BAR_HALF, BAR_T, BAR_W, BOOST_S, BOOST_X, CHECK, clamp, dAt, DRONE_BOB, DRONE_R, ease, FLOAT_S, G, GATE_W, HERO_X, HIT_R, MAGNET_PULL, MAGNET_S, MOVE_W,
  CELL_OFF, MAX_FALL, MAX_RISE, OPENS, RING_R, SAFE_S, SLOW_S, SLOW_X, SPACING, speedAt, TAP, WIND_HALF, WIND_K,
} from './tune';

/** gates made ahead of the one you are at */
const AHEAD = 50;

/**
 * Jet Hop's engine: one character flying right through a course of gates, at a fixed 120 Hz step (the same course and
 * the same taps always give the same flight). A worklet class: in a game it lives on the UI thread and steps inside the
 * Skia renderer's own frame (host.ts), the same way as Sky Tower, so the rules never wait for the app thread.
 * Touching a pipe, a cap, an obstacle or the ground is a crash: Free play's run ends, a match puts you back to the last
 * checkpoint (every 5 gates). Rival effects change the course or the physics for their time (Yazan 2026-12-13: the 15
 * approved effects), helpers help.
 */
export type JetEvent =
  | { type: 'gate'; best: number }
  | { type: 'tap' } | { type: 'ring' } | { type: 'crash' } | { type: 'saved' } | { type: 'knock' } | { type: 'checkpoint'; gate: number }
  | { type: 'goal' } | { type: 'hexEnd' } | { type: 'rewind' }
  /** sounds (Yazan 2026-12-14): a new theme starts, a pass close to a pipe, the next moving gate turns round */
  | { type: 'theme' } | { type: 'close' } | { type: 'slide'; vol: number }
  | { type: 'helper'; id: 'shield' | 'magnet' | 'slow' }
  | { type: 'seen'; what: Seen }
  | { type: 'pop'; key: string; tone: 'gold' | 'bad' | 'plain' | 'power' };
export type Seen = 'move' | 'bars' | 'drones' | 'wind' | 'ring';
export type EngineOpts = { kind: 'free' } | { kind: 'match'; start: number; goal: number } | { kind: 'tutorial' };

/** cap size of each theme's gate picture (world units; tools: measured from the Flow pictures, gate body = GATE_W) */
export const CAP_W = [101.7, 99.4, 99.1, 121.2, 98];
export const CAP_H = [28.5, 37.5, 48.4, 80.2, 73.9];

/** rival effects: how long each lasts at the base 3 s cast (seconds; the gate ones end when you pass their gates) */
const BASE_S: Partial<Record<EffectId, number>> = { visorFog: 5, starryNight: 4, clawSlash: 5, freeze: 5, blackout: 6, mindBlur: 5, boltRain: 4.6, disco: 2.2, underwater: 7 };

/** one effect playing: which, when, until; `gs` = the gates it works on (course numbers) */
type Hex = { id: EffectId; start: number; until: number; k: number; gs: number[]; ended: boolean };
type Bolt = { t0: number; y: number; x: number; hit: number; set: boolean };
type Part = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; c: number };
export const NPA = 40;
/** the autopilot looks AT seconds ahead in AN samples */
const AT = 1.0;
/** Halo's orbs: one bounce across the gap and back (s) */
const ORB_T = 1.4;
/** ...at about this many units a second of your flight */
const ORB_V = 170;
const AN = 40;
export const TRAIL = 26;
/** particle colours */
export const PCOL = ['#FFB347', '#FFFFFF', '#F5B62E', '#9AA3B5', '#B99BFF', '#BFE6FF', '#8A8A8A', '#FF8FD1'];

export class Engine {
  __workletClass = true;
  course: Course;
  /** run time (real), world time (slow-mo slows it) */
  t = 0;
  wt = 0;
  /** the course x at the screen's left edge; your course x is dist + HERO_X */
  dist = 0;
  /** what the screen shows (world units, Field.tsx sets it) */
  vw = 520;
  y = BAND_H / 2;
  vy = 0;
  best = 0;
  goalHit = false;
  dead = false;
  /** a match: the last checkpoint gate reached */
  check = 0;
  safeUntil = 0;
  floatUntil = 0;
  shield = false;
  magnetUntil = -1;
  slowUntil = -1;
  boostUntil = -1;
  boostAt = -9;
  shakeAt = -9;
  lastTap = -9;
  flameAt = -9;
  hex: Hex | null = null;
  /** effect parts */
  lift: number[] = [];
  liftAt: number[] = [];
  spring: number[] = [];
  springAt: number[] = [];
  orbSide: number[] = [];
  twins: Gate[] = [];
  vents: number[] = [];
  bolts: Bolt[] = [];
  rewindAt = -1;
  rewindFrom = 0;
  dashAt = -9;
  /** the gold trail: your last positions (course x, y) */
  trailX: number[] = new Array(TRAIL).fill(0);
  trailY: number[] = new Array(TRAIL).fill(BAND_H / 2);
  trailAt = 0;
  parts: Part[] = [];
  events: JetEvent[] = [];
  seenKinds: Record<string, boolean> = {};
  autopilot = false;
  /** How to play: the course waits until the first tap */
  waiting = false;
  /** where the hero hovers while waiting for the first tap (mid band at the start; the gap after an ad continue) */
  hoverY = BAND_H / 2;
  /** after an ad continue the safe time starts with your first tap, not while you wait */
  safeOnTap = false;
  headless = false;
  readonly goal: number;
  rand: () => number;
  /** time not yet stepped (exact mode) */
  acc = 0;
  mirAt = -1;

  constructor(public seed: number, public opts: EngineOpts) {
    this.goal = opts.kind === 'match' ? opts.goal : Infinity;
    this.course = new Course(seed, opts.kind === 'match' ? opts.start : 0);
    this.rand = rng(hash(seed, 5));
    for (let i = 0; i < NPA; i++) this.parts.push({ x: 0, y: 0, vx: 0, vy: 0, r: 0, age: 1, life: 0, c: 0 });
  }

  resize(vw: number) { this.vw = vw; }
  /** difficulty right now */
  D() { return dAt(this.course.start + this.best + 1); }
  speed() {
    let s = speedAt(this.D());
    if (this.hexIs('clawSlash')) s *= 1.35;
    if (this.t < this.boostUntil) s *= BOOST_X;
    if (this.hexIs('mindBlur') && this.dashOn()) s *= 4.2;
    return s;
  }
  dashOn() { return !!this.hex && this.hex.id === 'mindBlur' && ((this.t - this.hex.start) % 1.15) < 0.24; }
  hexIs(id: EffectId) { return !!this.hex && this.hex.id === id && !this.hex.ended; }

  // ---------- input and helpers ----------
  tap() {
    if (this.dead || this.goalHit) return;
    if (this.waiting) {
      this.waiting = false;
      if (this.safeOnTap) { this.safeOnTap = false; this.safeUntil = this.t + SAFE_S; }
    }
    this.floatUntil = 0;
    let tm = 1;
    if (this.hexIs('freeze')) tm = 0.85;
    const dir = this.hexIs('starryNight') ? -1 : 1;
    this.vy = TAP * tm * dir;
    this.lastTap = this.t;
    this.flameAt = this.t;
    this.events.push({ type: 'tap' });
    if (!this.headless) this.puff(this.dist + HERO_X - 24, this.y + 20, 0, 3, 100);
  }
  shieldOn() { if (this.shield) return false; this.shield = true; this.events.push({ type: 'helper', id: 'shield' }); return true; }
  magnetOn() { if (this.t < this.magnetUntil) return false; this.magnetUntil = this.t + MAGNET_S; this.events.push({ type: 'helper', id: 'magnet' }); return true; }
  slowOn() { if (this.t < this.slowUntil) return false; this.slowUntil = this.t + SLOW_S; this.events.push({ type: 'helper', id: 'slow' }); return true; }
  get magnet() { return this.t < this.magnetUntil; }
  get slow() { return this.t < this.slowUntil; }

  // ---------- rival effects ----------
  /** the first gate still ahead of you by at least `ahead` units (course number) */
  nextGate(ahead: number) {
    let k = Math.max(1, this.best);
    while (this.course.gate(k).x - (this.dist + HERO_X) < ahead) k++;
    return k;
  }
  hexOn(id: EffectId, s: number) {
    const x = s / 3;
    const k = this.nextGate(id === 'underwater' ? -SPACING : id === 'pixelate' ? 200 : 60);
    const gs = [k, k + 1, k + 2];
    this.hex = { id, start: this.t, until: this.t + (BASE_S[id] ?? 14) * (BASE_S[id] ? x : 1), k, gs, ended: false };
    this.lift = []; this.liftAt = []; this.spring = []; this.springAt = []; this.orbSide = []; this.twins = []; this.vents = []; this.bolts = [];
    const c = this.course;
    if (id === 'static') {
      // Linky: a twin gate right behind each of the 3 gates after the next one
      for (let i = 1; i <= 3; i++) {
        const q = c.gate(k + i);
        // the twin takes the place of any obstacle after its gate (with the caps, the two must leave room to switch)
        q.bar = 0; q.drone = 0; q.wind = 0;
        this.twins.push({ ...q, k: -(k + i), x: q.x + GATE_W + 70, cy: clamp(q.cy + (i % 2 ? 50 : -50), 170, BAND_H - 170), gap: q.gap * 0.95, amp: 0, ring: false, bar: 0, drone: 0, wind: 0 });
      }
      this.hex.gs = [k + 1, k + 2, k + 3];
    }
    if (id === 'snowDrift') for (let i = 0; i < 3; i++) { const q = c.gate(k + i); this.lift.push(clamp(q.cy + (i % 2 ? 92 : -92), 150, BAND_H - 150) - q.cy); this.liftAt.push(-1); }
    if (id === 'cautionTape') for (let i = 0; i < 3; i++) { this.spring.push(i % 2 ? 1 : -1); this.springAt.push(-1); }
    if (id === 'featherStorm') for (let i = 0; i < 3; i++) this.orbSide.push(i % 2 ? 1 : -1);
    if (id === 'underwater') for (let i = 0; i < 4; i++) this.vents.push(c.midX(c.gate(k + i)));
    if (id === 'boltRain') for (let i = 0; i < 4; i++) this.bolts.push({ t0: this.t + (0.4 + i * 1.0) * Math.max(0.6, x), y: 0, x: 0, hit: -1, set: false });
    if (id === 'disco') this.rewindAt = this.t + 0.7;
  }
  hexOff() {
    if (!this.hex) return;
    this.hex.ended = true;
    this.hex = null;
    this.twins = [];
    this.bolts = [];
    this.vents = [];
  }
  /** a gate effect is over once you passed its last gate (or its time ran out) */
  private hexCheck() {
    const h = this.hex;
    if (!h || h.ended) return;
    const lastK = h.gs[h.gs.length - 1];
    const gateDone = !BASE_S[h.id] && this.course.gate(lastK).x + GATE_W + (h.id === 'static' ? GATE_W + 85 : 0) < this.dist + HERO_X - 30;
    if (this.t >= h.until || gateDone || (h.id === 'disco' && this.rewindAt < 0 && this.t > h.start + 1.6)) {
      h.ended = true;
      this.events.push({ type: 'hexEnd' });
    }
  }
  /** how much of the effect shows (0..1): in at its start, out at its end */
  hexK() {
    const h = this.hex;
    if (!h) return 0;
    return h.ended ? 0 : clamp(Math.min((this.t - h.start) / 0.4, (h.until - this.t) / 0.4), 0, 1);
  }
  /** this gate's effect slot (0..2) or -1 */
  slot(q: Gate) {
    const h = this.hex;
    if (!h || h.ended) return -1;
    return h.gs.indexOf(q.k);
  }

  /** a gate's real gap right now: [middle, top edge, bottom edge] (moving gates, Late Lift, Wall Slide, Spring Traps) */
  geo(q: Gate, out: number[]) {
    const c = this.course;
    let cy = c.cyAt(q, this.wt);
    let gap = q.gap;
    let top = 0, bot = 0;
    const s = this.slot(q);
    if (s >= 0 && this.hex) {
      const id = this.hex.id;
      if (id === 'snowDrift' && this.liftAt[s] >= 0) cy += this.lift[s] * ease((this.t - this.liftAt[s]) / 0.28);
      if (id === 'groundPound') gap *= 1 - 0.28 * ease((this.t - this.hex.start) / 0.5);
      if (id === 'cautionTape' && this.springAt[s] >= 0) {
        const a = clamp((this.t - this.springAt[s]) / 0.32, 0, 1);
        const b = 1 + 2.9 * Math.pow(a - 1, 3) + 1.9 * Math.pow(a - 1, 2);
        if (this.spring[s] < 0) top = 46 * b; else bot = 46 * b;
      }
    }
    out[0] = cy;
    out[1] = cy - gap / 2 + top;
    out[2] = cy + gap / 2 - bot;
    return out;
  }
  private g3: number[] = [0, 0, 0];
  private g4: number[] = [0, 0, 0];

  // ---------- stepping ----------
  step(dt: number, exact = false) {
    if (exact) {
      this.acc = Math.min(0.25, this.acc + dt);
      while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.pDist = this.dist; this.pY = this.y; this.pT = this.t; this.tick(1 / 120); }
      // the next 50 gates are always made ahead (Dec 20 plan): no frame ever has to make a new part of the course
      this.course.gate(this.best + AHEAD);
      return;
    }
    const n = Math.min(12, Math.max(1, Math.round(dt / (1 / 120))));
    for (let i = 0; i < n; i++) this.tick(1 / 120);
  }

  gravity() {
    let g = G;
    if (this.hexIs('freeze')) g *= 1.5;
    if (this.hexIs('starryNight')) g = -g;
    return g;
  }

  /**
   * Smooth motion (Dec 20 plan, step 5): the rules move in fixed 1/120 s steps, so a 60 Hz frame holds 1, 2 or 3 of
   * them depending on its exact timing and the picture jumped unevenly. The frame is drawn between the last two steps
   * instead (by the time left over), the standard fixed-step + in-between drawing of game engines. drawBegin sets the
   * in-between hero height, distance and time, drawEnd puts the real ones back (the rules never see them).
   */
  pDist = 0;
  pY = 0;
  pT = 0;
  private real = [0, 0, 0];
  drawBegin() {
    const a = Math.min(1, this.acc * 120);
    const d = this.dist, y = this.y, t = this.t;
    this.real[0] = d; this.real[1] = y; this.real[2] = t;
    // a jump (revive, rewind start, a new run) is drawn where it lands
    if (Math.abs(d - this.pDist) < 60 && Math.abs(y - this.pY) < 60 && t >= this.pT) {
      this.dist = this.pDist + (d - this.pDist) * a;
      this.y = this.pY + (y - this.pY) * a;
      this.t = this.pT + (t - this.pT) * a;
    }
  }
  drawEnd() {
    this.dist = this.real[0]; this.y = this.real[1]; this.t = this.real[2];
  }
  private tick(rdt: number) {
    if (this.dead) return;
    this.t += rdt;
    const dt = rdt * (this.slow ? SLOW_X : 1);
    this.wt += dt;
    this.hexCheck();
    if (this.waiting) { this.y = this.hoverY + Math.sin(this.t * 3) * 10; this.parts.forEach((p) => { p.age += rdt; }); return; }
    const c = this.course;
    const hx = () => this.dist + HERO_X;
    // ---- moving on (Zenith's Rewind pulls the course back two gates)
    if (this.rewindAt >= 0 && this.t >= this.rewindAt) {
      if (this.rewindFrom === 0) { this.rewindFrom = this.dist; this.shakeAt = this.t; this.events.push({ type: 'rewind' }); }
      const a = (this.t - this.rewindAt) / 0.75;
      this.dist = Math.max(0, this.rewindFrom - 2 * SPACING * ease(a));
      this.safeUntil = Math.max(this.safeUntil, this.t + 0.5);
      const n = this.ahead();
      if (n) { this.geo(n, this.g3); this.y += (this.g3[0] - this.y) * 0.08; this.vy *= 0.9; }
      if (a >= 1) { this.rewindAt = -1; this.rewindFrom = 0; }
    } else {
      const sp = this.speed();
      if (this.hexIs('mindBlur') && this.dashOn() && this.t - this.dashAt > 0.5) this.dashAt = this.t;
      this.dist += sp * dt;
    }
    // ---- triggers that wait for a gate to come close
    const h = this.hex;
    if (h && !h.ended) {
      for (let s = 0; s < h.gs.length; s++) {
        const sx = c.gate(h.gs[s]).x - this.dist;
        if (h.id === 'snowDrift' && this.liftAt[s] < 0 && sx < HERO_X + 140) { this.liftAt[s] = this.t; if (!this.headless) this.puff(c.gate(h.gs[s]).x + GATE_W / 2, c.gate(h.gs[s]).cy, 1, 7, 160); }
        if (h.id === 'cautionTape' && this.springAt[s] < 0 && sx < HERO_X + 230) this.springAt[s] = this.t;
      }
    }
    // ---- flying
    const g = this.gravity();
    if (this.autopilot) this.auto();
    if (this.t < this.floatUntil) { this.vy *= 0.9; }
    else this.vy += g * dt;
    // Bloop's vents lift you a little (weaker than the wind zones, Yazan 2026-12-13)
    if (this.hexIs('underwater')) for (const v of this.vents) if (Math.abs(v - hx()) < 30) this.vy -= G * 0.25 * dt;
    // wind zones (gate 100+): up or down at 40 % of gravity, fading at the zone's edges
    for (let k = Math.max(1, this.best - 1); k <= this.best + 2; k++) {
      const q = c.gate(k);
      if (!q.wind) continue;
      const d = Math.abs(c.midX(q) - hx());
      if (d < WIND_HALF) this.vy += -q.wind * G * WIND_K * Math.min(1, (WIND_HALF - d) / 18) * dt;
    }
    // Magnet: pulls you toward the next gap's middle
    if (this.magnet) {
      const n = this.ahead();
      if (n) { this.geo(n, this.g3); this.vy += (this.g3[0] - this.y) * MAGNET_PULL * dt * 6; this.vy *= 1 - 2.2 * dt; }
    }
    this.vy = clamp(this.vy, MAX_RISE, MAX_FALL);
    this.y += this.vy * dt;
    if (this.y < HIT_R) { this.y = HIT_R; if (this.vy < 0) this.vy = 0; }
    // ---- trail (the boost's gold ribbon)
    if (this.t - this.trailAt > 1 / 40) {
      this.trailAt = this.t;
      for (let i = TRAIL - 1; i > 0; i--) { this.trailX[i] = this.trailX[i - 1]; this.trailY[i] = this.trailY[i - 1]; }
      this.trailX[0] = hx() - 22;
      this.trailY[0] = this.y + 6;
    }
    // ---- gates: pass, rings, crash
    if (!this.headless) this.slideCheck();
    const X = hx();
    for (let k = Math.max(1, this.best - 1); k <= this.best + 3; k++) {
      const q = c.gate(k);
      if (q.x + GATE_W < X - HIT_R && k > this.best) this.passGate(k);
      if (q.ring && !this.ringUsed(k)) {
        this.cellPos(q, this.cp);
        const reach = this.magnet ? 70 : RING_R + HIT_R * 0.6;
        if (Math.abs(this.cp[0] - X) < reach && Math.abs(this.cp[1] - this.y) < reach) this.takeRing(k);
      }
      if (this.t >= this.safeUntil && this.hitsGate(q, X)) { this.crash(); return; }
      // obstacles after this gate
      if (this.t >= this.safeUntil && this.hitsObstacle(q, X)) { this.crash(); return; }
      if (!this.headless) {
        const sx = q.x - this.dist;
        if (sx < this.vw * 0.85) {
          if (q.amp) this.see('move');
          if (q.bar) this.see('bars');
          if (q.drone) this.see('drones');
          if (q.wind) this.see('wind');
        }
      }
    }
    for (const tw of this.twins) if (this.t >= this.safeUntil && this.t - (this.hex?.start ?? 0) > 0.35 && this.hitsGate(tw, X)) { this.crash(); return; }
    // Halo's orbs bounce in the gaps
    if (this.hexIs('featherStorm') && this.hex && this.t >= this.safeUntil) {
      for (let s = 0; s < 3; s++) {
        const q = c.gate(this.hex.gs[s]);
        const ox = q.x + GATE_W / 2;
        if (Math.abs(ox - X) > 40) continue;
        if (Math.hypot(ox - X, this.orbY(s) - this.y) < HIT_R + 12) { this.crash(); return; }
      }
    }
    // Sprocket's bolts fly in from the right with a warning first
    for (const b of this.bolts) {
      if (this.t < b.t0 - 0.6) continue;
      if (!b.set) { b.y = clamp(this.y + (this.rand() - 0.5) * 60, 80, BAND_H - 80); b.set = true; }
      b.x = this.t < b.t0 ? this.vw + 30 : this.vw + 30 - (this.t - b.t0) * 520;
      if (b.hit < 0 && this.t >= b.t0 && Math.abs(b.x - HERO_X) < 24 && Math.abs(b.y - this.y) < 34) {
        b.hit = this.t;
        if (this.shield) { this.shield = false; this.events.push({ type: 'saved' }); }
        else { this.vy = 260; this.shakeAt = this.t; this.events.push({ type: 'knock' }); this.events.push({ type: 'pop', key: 'jhClang', tone: 'bad' }); }
        if (!this.headless) this.puff(X + 10, this.y, 3, 12, 260);
      }
    }
    // the ground
    if (this.y + HIT_R > BAND_H && this.t >= this.safeUntil) { this.crash(); return; }
    if (this.y > BAND_H - HIT_R) { this.y = BAND_H - HIT_R; this.vy = Math.min(0, this.vy); }
    // particles
    for (const p of this.parts) { if (p.age >= p.life) continue; p.age += rdt; p.x += p.vx * rdt; p.y += p.vy * rdt; p.vy += 300 * rdt; }
  }

  /** the next gate still in front of you */
  ahead(): Gate | null {
    const X = this.dist + HERO_X;
    for (let k = Math.max(1, this.best); k <= this.best + 3; k++) { const q = this.course.gate(k); if (q.x + GATE_W > X - 10) return q; }
    return null;
  }
  orbY(s: number) {
    const h = this.hex;
    if (!h) return -999;
    const q = this.course.gate(h.gs[s]);
    this.geo(q, this.g4);
    const amp = (this.g4[2] - this.g4[1]) / 2 - 26;
    // the bounce keeps time with how far you are from the gate: whatever your speed (a ring, a checkpoint), the orb is
    // at its side's edge when you reach the gate, so passing on the other side always works
    const d = q.x + GATE_W / 2 - this.dist - HERO_X;
    return this.g4[0] + this.orbSide[s] * amp * Math.cos((2 * Math.PI * d) / (ORB_V * ORB_T));
  }

  /** where gate q's fuel cell is right now (follows a moving or pushed gap): out = [x, y] in course units */
  cp: number[] = [0, 0];
  private c4: number[] = [0, 0, 0];
  cellPos(q: Gate, out: number[]) {
    this.geo(q, this.c4);
    if (q.cell === 3) {
      const mid = this.c4[0];
      this.geo(this.course.gate(q.k + 1), this.c4);
      out[0] = this.course.midX(q);
      out[1] = (mid + this.c4[0]) / 2;
      return;
    }
    const half = (this.c4[2] - this.c4[1]) / 2;
    out[0] = q.x + GATE_W / 2;
    out[1] = this.c4[0] + (q.cell === 1 ? -1 : 1) * half * CELL_OFF * 2;
  }
  private ringsUsed: Record<number, number> = {};
  ringUsed(k: number) { return this.ringsUsed[k] !== undefined; }
  ringAt(k: number) { return this.ringsUsed[k] ?? -1; }
  private takeRing(k: number) {
    this.ringsUsed[k] = this.t;
    this.boostUntil = this.t + BOOST_S;
    this.boostAt = this.t;
    this.events.push({ type: 'ring' });
    this.events.push({ type: 'pop', key: 'jhBoost', tone: 'gold' });
    if (!this.headless) this.puff(this.dist + HERO_X, this.y, 2, 12, 240);
  }

  private passGate(k: number) {
    this.best = k;
    this.events.push({ type: 'gate', best: k });
    const q = this.course.gate(k);
    if (this.course.gate(k + 1).theme !== q.theme) this.events.push({ type: 'theme' });
    // a close call: through with less than 8 units to the pipe
    this.geo(q, this.g4);
    if (Math.min(this.y - this.g4[1], this.g4[2] - this.y) - HIT_R < 8) this.events.push({ type: 'close' });
    if (this.opts.kind === 'match' && k % CHECK === 0 && k > this.check) { this.check = k; this.events.push({ type: 'checkpoint', gate: k }); }
    if (!this.goalHit && k >= this.goal) { this.goalHit = true; this.events.push({ type: 'goal' }); }
  }

  /** does the round hit area at course x X touch this gate's pipes or caps? */
  hitsGate(q: Gate, X: number) {
    const th = q.theme;
    const cw = CAP_W[th], ch = CAP_H[th];
    const cx = q.x + GATE_W / 2;
    if (X + HIT_R < cx - cw / 2 || X - HIT_R > cx + cw / 2) return false;
    this.geo(q, this.g4);
    const top = this.g4[1], bot = this.g4[2];
    const r = HIT_R;
    const box = (x0: number, x1: number, y0: number, y1: number) => {
      const nx = clamp(X, x0, x1), ny = clamp(this.y, y0, y1);
      return (nx - X) * (nx - X) + (ny - this.y) * (ny - this.y) < r * r;
    };
    return box(q.x, q.x + GATE_W, -9999, top) || box(q.x, q.x + GATE_W, bot, 9999) || box(cx - cw / 2, cx + cw / 2, top - ch, top) || box(cx - cw / 2, cx + cw / 2, bot, bot + ch);
  }
  /** the obstacle after gate q: [x, y] of its middle */
  obstacleAt(q: Gate, out: number[]) {
    const c = this.course;
    const n = c.gate(q.k + 1);
    out[0] = c.midX(q);
    out[1] = (c.cyAt(q, this.wt) + c.cyAt(n, this.wt)) / 2 + (q.bar ? q.barY : q.droneY);
    if (q.drone) out[1] += Math.sin(this.wt * 2.2 + q.ph) * DRONE_BOB;
    return out;
  }
  barAngle(q: Gate) { return this.wt * BAR_W * q.bar + q.ph; }

  // ---------- living sounds (Yazan 2026-12-14): the app thread reads these with the mirror ----------
  /** how loud a thing at world (x, y) sounds: full beside you, silent ~420 units away */
  nearVol(x: number, y: number) {
    const d = Math.hypot(x - (this.dist + HERO_X), y - this.y);
    return Math.max(0, Math.min(1, 1.25 - d / 340));
  }
  /** [drone hum, bars whirr, fan, where the bars' whirr is in its loop (s)] */
  living(out: number[]) {
    out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 0;
    const c = this.course;
    for (let k = Math.max(1, this.best - 1); k <= this.best + 2; k++) {
      const q = c.gate(k);
      if (!q.bar && !q.drone && !q.wind) continue;
      this.obstacleAt(q, this.g4);
      const v = this.nearVol(this.g4[0], this.g4[1]);
      if (q.drone && v > out[0]) out[0] = v;
      if (q.wind) out[2] = Math.max(out[2], this.nearVol(this.g4[0], this.y));
      if (q.bar && v > out[1]) {
        out[1] = v;
        // the loop's swoosh peaks at its start, as an arm stands upright across your way
        const P = Math.PI / BAR_W;
        const a = ((((this.barAngle(q) - Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) / BAR_W;
        out[3] = q.bar > 0 ? (P - a) % P : a;
      }
    }
    out[0] *= out[0];
    return out;
  }
  private slideK = 0;
  private slideS = 0;
  /** the next moving gate turning round at its end makes its metal slide sound */
  private slideCheck() {
    const k = this.best + 1;
    const q = this.course.gate(k);
    if (!q.amp) { this.slideK = 0; return; }
    const s = Math.cos(this.wt * MOVE_W + q.ph) > 0 ? 1 : -1;
    if (this.slideK === k && s !== this.slideS) this.events.push({ type: 'slide', vol: this.nearVol(q.x + GATE_W / 2, this.course.cyAt(q, this.wt)) });
    this.slideK = k;
    this.slideS = s;
  }
  private hitsObstacle(q: Gate, X: number) {
    if (!q.bar && !q.drone) return false;
    this.obstacleAt(q, this.g4);
    const ox = this.g4[0], oy = this.g4[1];
    if (Math.abs(ox - X) > BAR_HALF + HIT_R + 4) return false;
    if (q.drone) return Math.hypot(ox - X, oy - this.y) < DRONE_R + HIT_R - 4;
    // a spinning bar: distance to the segment
    const a = this.barAngle(q);
    const ux = Math.cos(a), uy = Math.sin(a);
    const px = X - ox, py = this.y - oy;
    const tt = clamp(px * ux + py * uy, -BAR_HALF, BAR_HALF);
    return Math.hypot(px - ux * tt, py - uy * tt) < HIT_R + BAR_T / 2 - 2;
  }

  private crash() {
    if (this.shield) {
      this.shield = false;
      this.safeUntil = this.t + 1.1;
      this.events.push({ type: 'saved' });
      if (!this.headless) this.puff(this.dist + HERO_X, this.y, 5, 14, 220);
      return;
    }
    this.shakeAt = this.t;
    if (!this.headless) this.puff(this.dist + HERO_X, this.y, 3, 16, 280);
    this.events.push({ type: 'crash' });
    if (this.opts.kind === 'match' || this.opts.kind === 'tutorial') this.toCheckpoint();
    else this.dead = true;
  }
  /** a match: back to just after the last checkpoint gate, floating in its gap until you tap */
  private toCheckpoint() {
    this.placeAt(this.opts.kind === 'tutorial' ? Math.max(0, this.best) : this.check);
    this.safeUntil = this.t + SAFE_S;
    this.floatUntil = this.t + FLOAT_S;
  }
  /** Free play's one ad continue per flight: in front of the last gate you passed, hovering in its gap until you tap
   * (the course holds still), with the safe time from that tap */
  revive() {
    if (!this.dead) return;
    this.dead = false;
    this.placeAt(Math.max(0, this.best));
    this.hoverY = this.y;
    this.waiting = true;
    this.safeOnTap = true;
  }
  /** in front of gate k itself, level with its gap (never next to the obstacle that follows it) */
  private placeAt(k: number) {
    const c = this.course;
    const q = c.gate(Math.max(1, k));
    this.dist = (k > 0 ? q.x - 90 : 300) - HERO_X;
    this.geo(q, this.g3);
    this.y = this.g3[0];
    this.vy = 0;
    this.boostUntil = -1;
    this.rewindAt = -1;
    this.rewindFrom = 0;
    for (let i = 0; i < TRAIL; i++) { this.trailX[i] = this.dist + HERO_X - 22; this.trailY[i] = this.y; }
  }

  private see(w: Seen) {
    if (this.seenKinds[w]) return;
    this.seenKinds[w] = true;
    this.events.push({ type: 'seen', what: w });
  }
  puff(x: number, y: number, c: number, n: number, sp: number) {
    let made = 0;
    for (const p of this.parts) {
      if (made >= n) break;
      if (p.age < p.life) continue;
      p.x = x; p.y = y; p.vx = (this.rand() - 0.5) * sp - 60; p.vy = (this.rand() - 0.5) * sp; p.r = 2.5 + this.rand() * 4; p.age = 0; p.life = 0.5 + this.rand() * 0.4; p.c = c;
      made++;
    }
  }

  /**
   * The autopilot (the bot that times every course, the demo): it looks one second ahead along the course and works out,
   * for each point, the lowest and highest it may be there (gaps with their wide caps, obstacles passed on the side
   * away from the line, Halo's orbs, Sprocket's bolts, the ground). It taps when, without a tap, it would fall below
   * what it can still climb back from in time, unless the tap's hop would hit something above sooner.
   */
  private lo: number[] = new Array(AN + 1).fill(0);
  private hi: number[] = new Array(AN + 1).fill(0);
  private lo0: number[] = new Array(AN + 1).fill(0);
  private hi0: number[] = new Array(AN + 1).fill(0);
  private autoAt = -1;
  auto() {
    if (this.t - this.autoAt < 1 / 60) return;
    this.autoAt = this.t;
    const c = this.course;
    const X = this.dist + HERO_X;
    const sp = Math.max(60, this.speed() * (this.slow ? SLOW_X : 1));
    const g = this.gravity();
    const sg = g >= 0 ? 1 : -1;
    const dx = (sp * AT) / AN;
    const sw = this.wt, st = this.t;
    const ws = this.slow ? SLOW_X : 1;
    // lo[i] = the most "fallen" y allowed at sample i, hi[i] = the least (in gravity's direction: lo is below)
    for (let i = 0; i <= AN; i++) { this.lo[i] = BAND_H - HIT_R - 8; this.hi[i] = HIT_R + 2; }
    const lim = (i: number, a: number, b: number) => { if (a < this.hi[i]) {} if (b < this.lo[i]) this.lo[i] = b; if (a > this.hi[i]) this.hi[i] = a; };
    const k0 = Math.max(1, this.best - 1);
    for (let k = k0; k <= this.best + 4; k++) {
      const q = c.gate(k);
      const cw = CAP_W[q.theme] / 2 + HIT_R + 5;
      const cx = q.x + GATE_W / 2;
      for (let i = 0; i <= AN; i++) {
        const xx = X + i * dx;
        if (Math.abs(xx - cx) > cw) continue;
        this.wt = sw + ((i * dx) / sp) * ws;
        this.t = st + (i * dx) / sp;
        this.geo(q, this.g4);
        lim(i, this.g4[1] + HIT_R + 6, this.g4[2] - HIT_R - 6);
        // Halo's orbs: pass on the side the orb is not on when you get there
        if (this.hexIs('featherStorm') && this.hex) {
          const s = this.hex.gs.indexOf(k);
          if (s >= 0 && Math.abs(xx - cx) < 12 + HIT_R + 8) {
            const sd = this.dist;
            this.dist = sd + i * dx;
            const oy = this.orbY(s);
            this.dist = sd;
            const r = 12 + HIT_R + 8;
            if (oy > (this.g4[1] + this.g4[2]) / 2) lim(i, -9999, oy - r); else lim(i, oy + r, 9999);
          }
        }
      }
      // the obstacle after this gate: passed on the side away from the line between the two gaps
      if (q.bar || q.drone) {
        const ox = c.midX(q);
        const R = (q.bar ? BAR_HALF + BAR_T / 2 : DRONE_R + (q.drone ? 4 : 0)) + HIT_R + 7;
        for (let i = 0; i <= AN; i++) {
          const xx = X + i * dx;
          const d = Math.abs(xx - ox);
          if (d > R) continue;
          this.wt = sw + ((i * dx) / sp) * ws;
          this.obstacleAt(q, this.g4);
          const h = Math.sqrt(R * R - d * d);
          const mid = (c.cyAt(q, this.wt) + c.cyAt(c.gate(k + 1), this.wt)) / 2;
          if (this.g4[1] > mid) lim(i, -9999, this.g4[1] - h); else lim(i, this.g4[1] + h, 9999);
        }
      }
    }
    for (const tw of this.twins) {
      const cx = tw.x + GATE_W / 2, cw = CAP_W[tw.theme] / 2 + HIT_R + 5;
      for (let i = 0; i <= AN; i++) { if (Math.abs(X + i * dx - cx) > cw) continue; this.geo(tw, this.g4); lim(i, this.g4[1] + HIT_R + 6, this.g4[2] - HIT_R - 6); }
    }
    this.wt = sw;
    this.t = st;
    // Sprocket's bolts: stay out of their line when they reach you
    for (const b of this.bolts) {
      if (b.hit >= 0 || this.t < b.t0 - 0.6) continue;
      const tt = b.t0 + (b.x - HERO_X) / 520 - this.t;
      const reach = Math.max(0, (this.t < b.t0 ? b.t0 - this.t : 0) + (Math.min(b.x, this.vw + 30) - HERO_X) / 520);
      for (let i = 0; i <= AN; i++) {
        const tau = (i * dx) / sp;
        if (Math.abs(tau - reach) > 0.09 || tt < -0.1) continue;
        if (this.y > b.y) lim(i, b.y + 40, 9999); else lim(i, -9999, b.y - 40);
      }
    }
    for (let i = 0; i <= AN; i++) { this.lo0[i] = this.lo[i]; this.hi0[i] = this.hi[i]; }
    // a point further on can still be met by hopping toward it (about 220 units a second against gravity, to keep a margin)
    for (let i = AN - 1; i >= 0; i--) {
      const step = (dx / sp) * 220;
      if (sg > 0) this.lo[i] = Math.min(this.lo[i], this.lo[i + 1] + step);
      else this.hi[i] = Math.max(this.hi[i], this.hi[i + 1] - step);
    }
    // ...and a point further on that asks you to be lower can only be reached by falling (gravity from rest)
    for (let i = 0; i < AN; i++) {
      for (let j = i + 1; j <= AN; j++) {
        const dt = ((j - i) * dx) / sp;
        const d = 0.5 * Math.abs(g) * dt * dt;
        if (sg > 0) { if (this.hi0[j] - d > this.hi[i]) this.hi[i] = this.hi0[j] - d; }
        else if (this.lo0[j] + d < this.lo[i]) this.lo[i] = this.lo0[j] + d;
      }
    }
    const tv = TAP * (this.hexIs('freeze') ? 0.85 : 1) * sg;
    // without a tap: when do we first break the bound gravity pulls us to? with one: when do we first hit the other?
    let fall = 99, hop = 99;
    for (let i = 0; i <= AN; i++) {
      const tau = (i * dx) / sp;
      const yN = this.y + clamp(this.vy + g * tau * 0.5, MAX_RISE, MAX_FALL) * tau;
      const yT = this.y + (tv + g * tau * 0.5) * tau;
      if (fall > 98 && tau < 0.3 && (sg > 0 ? yN > this.lo0[i] : yN < this.hi0[i])) fall = tau;
      if (hop > 98 && tau < 0.36 && (sg > 0 ? yT < this.hi0[i] : yT > this.lo0[i])) hop = tau;
    }
    // hug the bound gravity pulls you to: tap just before you would pass it (so each hop rises from there), unless the
    // hop would hit something above and the fall is not yet close
    let L = sg > 0 ? 9999 : -9999;
    for (let i = 0; i <= AN; i++) { if ((i * dx) / sp > 0.1) break; L = sg > 0 ? Math.min(L, this.lo[i]) : Math.max(L, this.hi[i]); }
    const yNext = this.y + this.vy * 0.035 + g * 0.0006;
    const need = sg > 0 ? yNext > L - 3 : yNext < L + 3;
    // a lower gap ahead: hold off the tap while its peak would sit above where you must be (unless the floor is close)
    let H2 = sg > 0 ? -9999 : 9999;
    for (let i = 0; i <= AN; i++) { const tau = (i * dx) / sp; if (tau > 0.32) break; H2 = sg > 0 ? Math.max(H2, this.hi[i]) : Math.min(H2, this.lo[i]); }
    const peak = this.y + (sg > 0 ? -1 : 1) * (tv * tv) / (2 * Math.abs(g));
    if (need && (sg > 0 ? peak < H2 : peak > H2) && fall > 0.06) return;
    if (need && !(hop < 98 && hop < fall) && this.t - this.lastTap > 0.1) this.tap();
  }

  drain() {
    const ev = this.events;
    this.events = [];
    return ev;
  }
}
