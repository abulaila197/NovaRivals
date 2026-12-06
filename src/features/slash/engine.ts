import type { Blade } from './blades';
import { rng, type Kind, type Script, type Throw } from './script';
import { BLITZ_GAP_S, blitzBonus, comboBonus, COMBO_GAP_S, CORE_MS, CORE_SLOW, CRIT, FIRE_S, FRENZY_COUNT, FRENZY_S, ICE_S, ICE_SLOW, IRON_HITS, MIN_SWIPE_SPEED, MINE_PTS, PTS, RADIUS, RUSH_S, RUSH_X, SLOW_FACTOR, SLOW_S, SWARM_COUNT, SWARM_S, TIME_BONUS_S } from './tune';

/**
 * Meteor Slash's world: meteors flying, swipes cutting them, halves, splats, sparks and the score. Plain TypeScript
 * (no React): the field calls step() every frame and draws the snapshot; the board (PlayArea / Free play) listens to
 * the events (score, mine hit, power comets) for the hearts, the HUD, the rival chase and sounds.
 *
 * Two clocks: `rt` = game time (meteors are launched on it, so the board's schedule never changes) and the motion
 * clock, which Ice, Slow-mo and the Star Core slow down (meteors fly slower, nothing is launched later).
 */

export const ROCK_COLS = ['coral', 'mint', 'violet', 'sky', 'pink', 'orange'] as const;
/** main colour and inside colour of each body (for splats, sparks and Pixel's effect) */
export const COL_HEX: Record<string, [string, string]> = {
  coral: ['#F0624D', '#FFD2B8'], mint: ['#42B883', '#C9F5DE'], violet: ['#8E6BD6', '#E3D6FF'], sky: ['#3FA9E8', '#CDEEFF'], pink: ['#F286B4', '#FFE0EE'], orange: ['#F5913A', '#FFE2B8'],
  gold: ['#F5B62E', '#FFF3C4'], iron: ['#8C9AAD', '#E6ECF3'], ice: ['#7FD3F2', '#F2FCFF'], fire: ['#F2552C', '#FFE08A'], swarm: ['#B04FC8', '#F4D2FF'], frenzy: ['#FF5FA2', '#FFE3F0'], heart: ['#F0506E', '#FFD6E0'], core: ['#F5B62E', '#FFFFFF'], mine: ['#4A4458', '#FF5A3A'],
};

/** body size per kind: view = sprite radius (the sprite is 2.56 x this wide), hit = cut radius (x RADIUS*k) */
const SIZE: Record<Kind, { view: number; hit: number }> = {
  rock: { view: 1, hit: 0.95 }, mini: { view: 0.6, hit: 0.62 }, twin: { view: 1.05, hit: 1.0 }, gold: { view: 1.05, hit: 1.0 }, iron: { view: 1.05, hit: 1.0 },
  ice: { view: 1, hit: 0.95 }, fire: { view: 1.4, hit: 0.95 }, swarm: { view: 1, hit: 0.95 }, frenzy: { view: 1.1, hit: 1.0 }, heart: { view: 1.05, hit: 0.95 }, core: { view: 1.6, hit: 1.25 }, mine: { view: 1.15, hit: 0.7 },
};
export const SPRITE_K = 2.56;

type Body = {
  id: number; kind: Kind; col: string; x: number; y: number; vx: number; vy: number; g: number; rot: number; spin: number;
  r: number; view: number; slot: number; born: number; entered: boolean; stage: number; dulled?: number;
  /** iron: the blade is inside it now (a new hit each time the blade goes back in, Yazan 2026-12-06) */
  inBlade?: boolean;
  core?: { until: number; hits: number; lastHit: number };
};
type Half = { x: number; y: number; vx: number; vy: number; g: number; rot: number; spin: number; born: number; slot: number; view: number };
type Part = { x: number; y: number; vx: number; vy: number; g: number; born: number; life: number; size: number; color: string };
type Splat = { x: number; y: number; rot: number; scale: number; born: number; slot: number };
type Boom = { x: number; y: number; born: number; r: number };
/** a bit of the player's blade (hearts, gears, feathers...): sprite variant = slot % 3 */
type Bit = { x: number; y: number; vx: number; vy: number; rot: number; spin: number; born: number; life: number; size: number; slot: number };
type CutFx = { x: number; y: number; born: number; rot: number };

export type Tone = 'plain' | 'combo' | 'gold' | 'bad' | 'ice' | 'fire' | 'swarm' | 'core' | 'blitz' | 'shield' | 'heart' | 'crit' | 'rush';
export type EngineEvent =
  | { type: 'seen'; what: Kind }
  | { type: 'score'; pts: number; total: number }
  | { type: 'pop'; key: string; n?: number; x: number; y: number; tone: Tone; big?: boolean }
  | { type: 'mine' }
  | { type: 'blocked' }
  | { type: 'heart' }
  | { type: 'power'; kind: 'ice' | 'fire' | 'swarm' | 'core' | 'frenzy' }
  /** the clock: +s seconds (Free play's heart comet), the final rush starts, a last-seconds tick, time is up */
  | { type: 'time'; s: number }
  | { type: 'rush' }
  | { type: 'tick'; n: number }
  | { type: 'timeup' }
  | { type: 'cut'; kind: Kind; by: 'you' | 'blast' | 'mate' }
  | { type: 'combo'; n: number }
  | { type: 'missed'; kind: Kind };

/** What a slot shows (changes only when something is born or changes look; the field re-renders those slots). */
export type SlotLook = { sprite: string; tint?: string } | null;

export const NB = 26;
export const NH = 30;
export const NP = 36;
export const NS = 14;
export const NBOOM = 2;
export const NBIT = 20;
export const NCUT = 3;
/** how long the swipe ribbon stays (s) */
export const TRAIL_S = 0.16;

/**
 * A rival's effect is never only a picture (Yazan 2026-12-02): while it plays, it stops good slicing in its own way.
 * dull: a meteor takes 2 separate swipes; lag: the blade follows the finger LAG_S late; mirror: the swipe lands
 * mirrored left and right; fast: meteors fly FAST_X faster; wall: the tape / crack lines stop the blade; disguise:
 * mines look like rocks. (Argo's freeze: no cutting at all, the field's canCut.)
 */
export type Hex = 'dull' | 'lag' | 'mirror' | 'fast' | 'wall' | 'disguise';
export const HEX_OF: Partial<Record<string, Hex>> = {
  visorFog: 'dull', snowDrift: 'dull', featherStorm: 'dull',
  static: 'lag', underwater: 'lag',
  mindBlur: 'mirror', boltRain: 'mirror',
  disco: 'fast', clawSlash: 'fast',
  cautionTape: 'wall', groundPound: 'wall',
  pixelate: 'disguise', starryNight: 'disguise', blackout: 'disguise',
};
const LAG_S = 0.28;
const FAST_X = 1.5;
/** a wall line: a point and an angle (radians) */
type Wall = { x: number; y: number; a: number };

/** Everything the field draws this frame (numbers only, so it moves to the UI thread cheaply). */
export type Snap = {
  /** per body slot: x, y, rot, scale (0 = hidden), tail angle, tail length, tail alpha, mine light */
  b: number[];
  /** per half slot: x, y, rot, alpha */
  h: number[];
  /** per spark: x, y, size, alpha */
  p: number[];
  pc: string[];
  /** per splat slot: x, y, rot, scale, alpha */
  s: number[];
  /** per boom: x, y, age 0..1 (or -1), radius */
  bo: number[];
  /** swipe ribbon: one SVG path per blade layer */
  tr: string[];
  /** blade tip: x, y, alpha */
  tip: number[];
  /** per blade bit slot: x, y, rot, size, alpha */
  bi: number[];
  /** per cut flash slot: x, y, age 0..1 (or -1), rot */
  cf: number[];
  /** co-op laser: x1, y1, x2, y2, alpha */
  lz: number[];
  /** screen shake */
  sx: number;
  sy: number;
  /** 0..1: how strongly the slow (ice / slow-mo / core) and fire (x2) tints show */
  slow: number;
  fire: number;
};

const EMPTY_TRAIL = 'M0 0';

export class Engine {
  W: number;
  H: number;
  k: number;
  R: number;
  rt = 0;
  mt = 0;
  score = 0;
  shield = false;
  slowUntil = 0;
  iceUntil = 0;
  fireUntil = 0;
  shakeUntil = 0;
  bodies: Body[] = [];
  halves: Half[] = [];
  parts: Part[] = [];
  splats: Splat[] = [];
  booms: Boom[] = [];
  laser: { x1: number; y1: number; x2: number; y2: number; born: number } | null = null;
  bits: Bit[] = [];
  cuts: CutFx[] = [];
  /** the player's blade (their character's): ribbon layers, bits, tip and cut flash */
  blade: Blade | null = null;
  private bitDist = 0;
  private bitSlot = 0;
  private cutSlot = 0;
  next = 0;
  pending: Throw[] = [];
  looksB: SlotLook[] = Array(NB).fill(null);
  looksH: SlotLook[] = Array(NH).fill(null);
  looksS: SlotLook[] = Array(NS).fill(null);
  /** a slot look changed since the field last read them */
  dirty = true;
  events: EngineEvent[] = [];
  private trail: { x: number; y: number; t: number }[] = [];
  private touch: { x: number; y: number; at: number } | null = null;
  private stroke = 0;
  private group: { stroke: number; n: number; last: number; x: number; y: number } | null = null;
  private chain = { n: 0, last: -9 };
  private r: () => number;
  private uid = 1;
  /** the rival effect that is hindering you now, until rt `hexUntil` */
  hex: Hex | null = null;
  hexUntil = 0;
  private walls: Wall[] = [];
  private lagQ: { x: number; y: number; t: number; phase: 'start' | 'move' | 'end' }[] = [];
  private wallStroke = -1;
  /** tutorial / screenshot hooks: meteors that must not be launched yet */
  hold = false;
  /** the field draws the swipe on the UI thread (no lag); the engine draws it only while an effect bends the blade */
  uiTrail = false;
  /** the clock (game seconds): when the run / round ends (Infinity = no clock: Co-op, How to play) */
  endAt = Infinity;
  private rushOn = false;
  private lastTick = 99;
  private ended = false;
  /** speed of the last swipe move (px / s), for critical cuts */
  private swipeSpeed = 0;

  constructor(public script: Script, W: number, H: number, k: number, seed: number) {
    this.W = W;
    this.H = H;
    this.k = k;
    this.R = RADIUS * k;
    this.r = rng(seed ^ 0x9e3779b9);
  }
  resize(W: number, H: number, k: number) { this.W = W; this.H = H; this.k = k; this.R = RADIUS * k; }

  get slowFactor() {
    let f = 1;
    if (this.rt < this.slowUntil) f = Math.min(f, SLOW_FACTOR);
    if (this.rt < this.iceUntil) f = Math.min(f, ICE_SLOW);
    if (this.bodies.some((b) => b.core)) f = Math.min(f, CORE_SLOW);
    return f;
  }
  get fire() { return this.rt < this.fireUntil; }
  get rush() { return this.rt >= this.endAt - RUSH_S; }
  /** seconds left on the clock */
  get timeLeft() { return Math.max(0, this.endAt - this.rt); }
  /** starts the clock: `secs` from now */
  setClock(secs: number) {
    this.endAt = this.rt + secs;
    this.script.rushFrom = this.endAt - RUSH_S;
  }
  /** points multiplier now: fire x2, final rush x2 */
  private get mult() { return (this.fire ? 2 : 1) * (this.rush ? RUSH_X : 1); }

  // ---------- time ----------
  step(dtReal: number) {
    const dt = Math.min(0.05, Math.max(0, dtReal));
    this.rt += dt;
    const sf = this.slowFactor;
    if (this.hex && this.rt >= this.hexUntil) this.hexOff();
    const dm = dt * sf * (this.hex === 'fast' ? FAST_X : 1);
    // the lagging blade: finger points land LAG_S late
    while (this.lagQ.length && this.lagQ[0].t <= this.rt - LAG_S) { const q = this.lagQ.shift() as (typeof this.lagQ)[number]; this.applyTouch(q.x, q.y, q.phase, true); }
    this.mt += dm;
    if (this.endAt < Infinity && !this.ended) {
      const left = this.endAt - this.rt;
      if (!this.rushOn && left <= RUSH_S) {
        this.rushOn = true;
        this.events.push({ type: 'rush' }, { type: 'pop', key: 'msRush', x: this.W / 2, y: this.H * 0.3, tone: 'rush', big: true });
      }
      const n = Math.ceil(left);
      if (n <= 5 && n < this.lastTick && n > 0) { this.lastTick = n; this.events.push({ type: 'tick', n }); }
      if (left <= 0) { this.ended = true; this.events.push({ type: 'timeup' }); }
    }
    // launch what is due (the script grows as time goes on: endless runs)
    if (!this.hold) {
      const list = this.script.upTo(this.rt + 3);
      while (this.next < list.length && list[this.next].t <= this.rt) this.launch(list[this.next++]);
      this.pending.sort((a, b) => a.t - b.t);
      while (this.pending.length && this.pending[0].t <= this.rt) this.launch(this.pending.shift() as Throw);
    }
    const { W, H } = this;
    for (const b of this.bodies) {
      if (b.core) {
        if (this.rt >= b.core.until) this.coreBurst(b);
        continue;
      }
      b.vy += b.g * dm;
      b.x += b.vx * dm;
      b.y += b.vy * dm;
      b.rot += b.spin * dm;
      if (!b.entered && b.x > -b.r && b.x < W + b.r && b.y > -b.r && b.y < H + b.r) b.entered = true;
    }
    // gone off screen: missed (no cost, Yazan 2026-12-02)
    this.bodies = this.bodies.filter((b) => {
      const gone = b.entered ? b.y > H + b.r * 2.2 || b.x < -b.r * 3 || b.x > W + b.r * 3 : this.rt - b.born > 6;
      if (gone) { this.freeBody(b); if (b.kind !== 'mine') this.events.push({ type: 'missed', kind: b.kind }); }
      return !gone;
    });
    for (const h of this.halves) { h.vy += h.g * dm; h.x += h.vx * dm; h.y += h.vy * dm; h.rot += h.spin * dm; }
    this.halves = this.halves.filter((h) => {
      const gone = h.y > H + this.R * 3 || this.rt - h.born > 4;
      if (gone) { this.looksH[h.slot] = null; this.dirty = true; }
      return !gone;
    });
    for (const p of this.parts) { p.vy += p.g * dm; p.x += p.vx * dm; p.y += p.vy * dm; }
    this.parts = this.parts.filter((p) => this.rt - p.born < p.life);
    this.splats = this.splats.filter((s) => {
      const gone = this.rt - s.born > 2.2;
      if (gone) { this.looksS[s.slot] = null; this.dirty = true; }
      return !gone;
    });
    this.booms = this.booms.filter((b) => this.rt - b.born < 0.8);
    if (this.laser && this.rt - this.laser.born > 0.35) this.laser = null;
    this.trail = this.trail.filter((p) => this.rt - p.t < TRAIL_S);
    for (const o of this.bits) { o.vy += this.H * 0.9 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.spin * dt; }
    this.bits = this.bits.filter((o) => this.rt - o.born < o.life);
    this.cuts = this.cuts.filter((o) => this.rt - o.born < 0.45);
    // a combo / blitz ends when no cut follows soon enough
    if (this.group && this.rt - this.group.last > COMBO_GAP_S) this.closeGroup();
    if (this.chain.n && this.rt - this.chain.last > BLITZ_GAP_S) this.closeChain();
  }

  // ---------- launching ----------
  private slotFree(looks: SlotLook[]) {
    for (let i = 0; i < looks.length; i++) if (!looks[i]) return i;
    return -1;
  }
  /** Yazan's Flow meteors (2026-12-06): one shape per rock colour; twins and minis are rocks of their colour */
  private spriteOf(kind: Kind, col: string, stage = 0) {
    if (kind === 'rock' || kind === 'mini' || kind === 'twin') return `rock-${col}`;
    if (kind === 'iron') return `iron-${stage}`;
    return kind;
  }
  private seenKinds = new Set<Kind>();
  launch(t: Throw) {
    const slot = this.slotFree(this.looksB);
    if (slot < 0) return;
    const col = t.kind === 'rock' || t.kind === 'mini' || t.kind === 'twin' ? ROCK_COLS[t.col % 6] : t.kind;
    const sz = SIZE[t.kind];
    const b: Body = {
      id: this.uid++, kind: t.kind, col, x: t.x * this.W, y: t.y * this.H, vx: t.vx * this.W, vy: t.vy * this.H, g: t.g * this.H,
      rot: this.r() * 6, spin: t.kind === 'core' ? 0.6 : t.spin, r: sz.hit * this.R, view: sz.view * this.R, slot, born: this.rt, entered: false, stage: 0,
    };
    this.bodies.push(b);
    // the first of a kind on screen (the play screen shows its new-thing tip; a disguised mine is not news)
    if (!this.seenKinds.has(t.kind) && !(this.hex === 'disguise' && t.kind === 'mine')) { this.seenKinds.add(t.kind); this.events.push({ type: 'seen', what: t.kind }); }
    const tint = t.kind === 'mine' ? undefined : (COL_HEX[col]?.[0] ?? '#FFFFFF');
    this.looksB[slot] = this.hex === 'disguise' && t.kind === 'mine' ? this.mask(b) : { sprite: this.spriteOf(t.kind, col), tint };
    this.dirty = true;
  }
  /** a mine dressed as a rock */
  private mask(b: Body): SlotLook {
    const col = ROCK_COLS[b.id % 6];
    return { sprite: `rock-${col}`, tint: COL_HEX[col][0] };
  }

  // ---------- a rival's effect ----------
  /** a rival's effect starts (its id from rivals/effects), `secs` long; `cx`, `cy` = the field point under the middle
   * of the effect, where its walls cross (Kit's tape is an X, Bulwark's cracks split the field in 4) */
  hexOn(fx: string, secs: number, cx: number, cy: number) {
    const h = HEX_OF[fx];
    if (this.hex) this.hexOff();
    if (!h) return;
    this.hex = h;
    this.hexUntil = this.rt + secs;
    this.lagQ = [];
    const deg = (d: number) => (d * Math.PI) / 180;
    this.walls = fx === 'groundPound' ? [{ x: cx, y: cy, a: 0 }, { x: cx, y: cy, a: deg(90) }] : fx === 'cautionTape' ? [{ x: cx, y: cy, a: deg(-38) }, { x: cx, y: cy, a: deg(38) }] : [];
    if (h === 'disguise') for (const b of this.bodies) if (b.kind === 'mine') { this.looksB[b.slot] = this.mask(b); this.dirty = true; }
  }
  hexOff() {
    if (this.hex === 'disguise') for (const b of this.bodies) if (b.kind === 'mine') { this.looksB[b.slot] = { sprite: 'mine' }; this.dirty = true; }
    if (this.hex === 'lag') { for (const q of this.lagQ) this.applyTouch(q.x, q.y, q.phase, true); this.lagQ = []; }
    this.hex = null;
    this.walls = [];
  }
  private crossesWall(x1: number, y1: number, x2: number, y2: number) {
    for (const w of this.walls) {
      const nx = -Math.sin(w.a);
      const ny = Math.cos(w.a);
      const d1 = (x1 - w.x) * nx + (y1 - w.y) * ny;
      const d2 = (x2 - w.x) * nx + (y2 - w.y) * ny;
      if ((d1 < 0) !== (d2 < 0)) return true;
    }
    return false;
  }

  // ---------- input ----------
  /** finger down / move / up, in field px. `allowed` = false while the board is locked (Argo's freeze etc). */
  touchAt(x: number, y: number, phase: 'start' | 'move' | 'end', allowed = true) {
    if (this.hex === 'mirror') x = this.W - x;
    if (this.hex === 'lag' && allowed) { this.lagQ.push({ x, y, t: this.rt, phase }); return; }
    this.applyTouch(x, y, phase, allowed);
  }
  private applyTouch(x: number, y: number, phase: 'start' | 'move' | 'end', allowed: boolean) {
    const now = this.rt;
    if (phase === 'start') {
      this.stroke += 1;
      this.touch = { x, y, at: now };
      if (allowed) this.trail.push({ x, y, t: now });
      return;
    }
    if (phase === 'end') { this.touch = null; this.leaveIron(); return; }
    const last = this.touch;
    this.touch = { x, y, at: now };
    if (!allowed) return;
    // a wall stops the blade until the finger lifts
    if (this.wallStroke === this.stroke) return;
    if (last && this.walls.length && this.crossesWall(last.x, last.y, x, y)) { this.wallStroke = this.stroke; this.sparks(x, y, 6, ['#F6C33B', '#2B2118', '#FFFFFF'], 0.4); return; }
    this.trail.push({ x, y, t: now });
    if (!last) return;
    const d = Math.hypot(x - last.x, y - last.y);
    this.dropBits(last.x, last.y, x, y, d);
    const dt = Math.max(1 / 240, now - last.at);
    this.swipeSpeed = d / dt;
    if (d / dt < MIN_SWIPE_SPEED * this.k && d < this.R * 0.5) { this.leaveIron(); return; }
    this.cutAlong(last.x, last.y, x, y);
  }
  private cutAlong(x1: number, y1: number, x2: number, y2: number) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const L2 = dx * dx + dy * dy || 1;
    const ang = Math.atan2(dy, dx);
    for (const b of [...this.bodies]) {
      const u = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / L2));
      const px = x1 + dx * u;
      const py = y1 + dy * u;
      if (Math.hypot(b.x - px, b.y - py) > b.r) { b.inBlade = false; continue; }
      // iron: one hit each time the blade goes in, so going back and forth over it in one swipe counts every pass
      if (b.kind === 'iron') { if (b.inBlade) continue; b.inBlade = true; }
      this.hit(b, ang, 'you');
    }
  }
  /** the finger stopped or lifted: the blade is out of every iron meteor */
  private leaveIron() { for (const b of this.bodies) b.inBlade = false; }

  // ---------- cutting ----------
  private hit(b: Body, ang: number, by: 'you' | 'blast' | 'mate') {
    if (b.kind === 'core') {
      const c = b.core;
      if (!c) {
        b.core = { until: this.rt + CORE_MS / 1000, hits: 1, lastHit: this.rt };
        this.events.push({ type: 'power', kind: 'core' });
        this.addPoints(PTS.coreHit, b.x, b.y, true);
        this.sparks(b.x, b.y, 8, ['#FFFFFF', '#FFE08A'], 0.6);
        return;
      }
      if (this.rt - c.lastHit < 0.06) return;
      c.hits += 1;
      c.lastHit = this.rt;
      this.addPoints(PTS.coreHit, b.x, b.y, true);
      this.sparks(b.x + (this.r() - 0.5) * b.r, b.y + (this.r() - 0.5) * b.r, 6, ['#FFFFFF', '#FFE08A'], 0.5);
      return;
    }
    if (b.kind === 'mine') {
      this.removeBody(b);
      if (this.shield) {
        this.shield = false;
        this.events.push({ type: 'blocked' }, { type: 'pop', key: 'msBlocked', x: b.x, y: b.y - b.r, tone: 'shield' });
        this.sparks(b.x, b.y, 14, ['#BFE6FF', '#FFFFFF', '#4FB3E8'], 0.7);
        return;
      }
      this.booms.push({ x: b.x, y: b.y, born: this.rt, r: b.r });
      if (this.booms.length > NBOOM) this.booms.shift();
      this.shakeUntil = this.rt + 0.45;
      this.sparks(b.x, b.y, 18, ['#FF7A3A', '#FFD15A', '#6A5A6E'], 0.9, 1.6);
      // a mine costs points, never below 0 (Yazan 2026-12-06: timed games, no hearts)
      const lose = Math.min(this.score, MINE_PTS);
      this.score -= lose;
      this.events.push({ type: 'mine' }, { type: 'score', pts: -lose, total: this.score }, { type: 'pop', key: 'minus', n: MINE_PTS, x: b.x, y: b.y - b.r * 1.2, tone: 'bad', big: true });
      this.breakChain();
      return;
    }
    // a dull blade: the first swipe only knocks the meteor, a second swipe cuts it
    if (this.hex === 'dull' && by === 'you' && b.kind !== 'heart') {
      if (b.dulled === undefined) {
        b.dulled = this.stroke;
        b.vy = Math.min(b.vy, 0) - this.H * 0.12;
        b.vx += Math.cos(ang) * this.W * 0.05;
        this.sparks(b.x, b.y, 5, ['#FFFFFF', '#DDE3EA'], 0.35);
        return;
      }
      if (b.dulled === this.stroke) return;
    }
    if (b.kind === 'iron' && b.stage < IRON_HITS - 1) {
      b.stage += 1;
      b.vy = Math.min(b.vy, 0) - this.H * 0.22;
      b.vx += Math.cos(ang) * this.W * 0.08;
      this.looksB[b.slot] = { sprite: this.spriteOf('iron', 'iron', b.stage), tint: COL_HEX.iron[0] };
      this.dirty = true;
      this.sparks(b.x, b.y, 7, ['#FFFFFF', '#E6ECF3', '#FFD15A'], 0.45);
      this.events.push({ type: 'cut', kind: 'iron', by });
      return;
    }
    // a clean cut
    this.removeBody(b);
    this.cutLook(b, ang);
    this.events.push({ type: 'cut', kind: b.kind, by });
    const pts = b.kind === 'gold' ? PTS.gold : b.kind === 'iron' ? PTS.iron : 1;
    this.addPoints(pts, b.x, b.y, false);
    if (b.kind === 'gold') this.events.push({ type: 'pop', key: 'plus', n: pts * this.mult, x: b.x, y: b.y - b.r * 1.2, tone: 'gold' });
    if (b.kind === 'iron') this.events.push({ type: 'pop', key: 'plus', n: pts * this.mult, x: b.x, y: b.y - b.r * 1.2, tone: 'plain' });
    // a critical cut: a very fast swipe sometimes gives +10
    if (by === 'you' && b.kind !== 'heart' && this.swipeSpeed >= CRIT.speed * this.k && this.r() < CRIT.p) {
      this.addPoints(CRIT.pts, b.x, b.y, false);
      this.events.push({ type: 'pop', key: 'msCrit', n: CRIT.pts * this.mult, x: b.x, y: b.y - b.r * 1.6, tone: 'crit', big: true });
      this.shakeUntil = Math.max(this.shakeUntil, this.rt + 0.15);
    }
    if (b.kind === 'ice') { this.iceUntil = this.rt + ICE_S; this.events.push({ type: 'power', kind: 'ice' }, { type: 'pop', key: 'msIce', x: b.x, y: b.y - b.r * 1.2, tone: 'ice', big: true }); }
    if (b.kind === 'fire') { this.fireUntil = this.rt + FIRE_S; this.events.push({ type: 'power', kind: 'fire' }, { type: 'pop', key: 'msFire', x: b.x, y: b.y - b.r * 1.2, tone: 'fire', big: true }); }
    if (b.kind === 'heart') {
      if (this.endAt < Infinity) { this.setClock(this.endAt - this.rt + TIME_BONUS_S); this.rushOn = this.rush; this.events.push({ type: 'time', s: TIME_BONUS_S }, { type: 'pop', key: 'msTime', n: TIME_BONUS_S, x: b.x, y: b.y - b.r * 1.2, tone: 'heart', big: true }); }
      else this.events.push({ type: 'heart' }, { type: 'pop', key: 'msHeart', x: b.x, y: b.y - b.r * 1.2, tone: 'heart' });
    }
    if (b.kind === 'frenzy') { this.frenzy(b); this.events.push({ type: 'power', kind: 'frenzy' }, { type: 'pop', key: 'msFrenzy', x: b.x, y: b.y - b.r * 1.2, tone: 'swarm', big: true }); }
    if (b.kind === 'swarm') { this.swarm(b); this.events.push({ type: 'power', kind: 'swarm' }, { type: 'pop', key: 'msSwarm', x: b.x, y: b.y - b.r * 1.2, tone: 'swarm', big: true }); }
    if (b.kind === 'twin') this.twinSplit(b, ang);
    if (by === 'you') this.bladeCut(b.x, b.y, ang);
    if (by !== 'mate') this.countCut(b.x, b.y, by);
  }
  private removeBody(b: Body) {
    this.bodies = this.bodies.filter((x) => x !== b);
    this.freeBody(b);
  }
  private freeBody(b: Body) {
    this.looksB[b.slot] = null;
    this.dirty = true;
  }
  private cutLook(b: Body, ang: number) {
    const [main, inner] = COL_HEX[b.col] ?? ['#FFFFFF', '#FFFFFF'];
    // two halves fly apart across the cut (twins burst into two minis instead)
    if (b.kind !== 'twin') {
      const base = b.kind === 'rock' || b.kind === 'mini' ? `rock-${b.col}` : b.kind;
      const nx = Math.sin(ang);
      const ny = -Math.cos(ang);
      const sep = this.R * 2.4;
      for (const side of [1, -1]) {
        const slot = this.slotFree(this.looksH);
        if (slot < 0) break;
        this.looksH[slot] = { sprite: `${base}-${side > 0 ? 'top' : 'bot'}` };
        this.halves.push({ x: b.x, y: b.y, vx: b.vx * 0.45 + nx * side * sep, vy: Math.min(b.vy * 0.35, 0) + ny * side * sep - this.H * 0.12, g: this.H * 1.25, rot: ang, spin: side * (1.6 + this.r() * 1.6), born: this.rt, slot, view: b.view });
      }
    }
    const slot = this.slotFree(this.looksS);
    if (slot >= 0) {
      this.looksS[slot] = { sprite: `splat-${Math.floor(this.r() * 3)}`, tint: main };
      this.splats.push({ x: b.x, y: b.y, rot: ang, scale: b.view / this.R, born: this.rt, slot });
    }
    this.dirty = true;
    this.sparks(b.x, b.y, 8, [inner, main, '#FFFFFF'], 0.7);
  }
  /** the blade drops its bits along the swipe (more with more stars) */
  private dropBits(x1: number, y1: number, x2: number, y2: number, d: number) {
    const bl = this.blade;
    if (!bl) return;
    const every = (260 / bl.bits) * (this.R / 34);
    this.bitDist += d;
    while (this.bitDist >= every) {
      this.bitDist -= every;
      const u = 1 - this.bitDist / Math.max(1, d);
      const off = (this.r() - 0.5) * this.R * 0.5;
      this.addBit(x1 + (x2 - x1) * u + off, y1 + (y2 - y1) * u + off, (this.r() - 0.5) * this.R * 2, (this.r() - 0.3) * this.R * 1.5, 0.7, 3.2 + bl.stars * 0.85);
    }
  }
  private addBit(x: number, y: number, vx: number, vy: number, life: number, size: number) {
    if (this.bits.length >= NBIT) this.bits.shift();
    const slot = this.bitSlot;
    this.bitSlot = (this.bitSlot + 1) % NBIT;
    this.bits = this.bits.filter((o) => o.slot !== slot);
    this.bits.push({ x, y, vx, vy, rot: this.r() * 6, spin: (this.r() - 0.5) * 6, born: this.rt, life: life * (0.8 + this.r() * 0.4), size: size * (this.R / 34), slot });
  }
  /** a cut by the player: the blade's flash and a burst of its bits */
  private bladeCut(x: number, y: number, ang: number) {
    const bl = this.blade;
    if (!bl) return;
    if (bl.cut) {
      const slot = this.cutSlot;
      this.cutSlot = (this.cutSlot + 1) % NCUT;
      this.cuts = this.cuts.filter((o) => o !== this.cuts[slot]);
      this.cuts[slot] = { x, y, born: this.rt, rot: ang };
    }
    for (let i = 0; i < bl.burst; i++) {
      const a = (i / bl.burst) * Math.PI * 2 + this.r();
      const sp = this.R * (3 + this.r() * 2.5);
      this.addBit(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 1.0, 4 + bl.stars * 1.1);
    }
  }
  private sparks(x: number, y: number, n: number, colors: string[], life: number, speed = 1) {
    for (let i = 0; i < n; i++) {
      if (this.parts.length >= NP) this.parts.shift();
      const a = (i / n) * Math.PI * 2 + this.r() * 0.6;
      const sp = (0.32 + this.r() * 0.45) * this.H * 0.5 * speed;
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.85 - this.H * 0.1, g: this.H * 1.1, born: this.rt, life: life * (0.6 + this.r() * 0.5), size: this.R * (0.1 + this.r() * 0.12), color: colors[i % colors.length] });
    }
  }
  private twinSplit(b: Body, ang: number) {
    const nx = Math.sin(ang);
    const ny = -Math.cos(ang);
    for (const side of [1, -1]) {
      this.launchBody('mini', b.col, b.x + nx * side * this.R * 0.4, b.y + ny * side * this.R * 0.4, b.vx * 0.3 + nx * side * this.W * 0.28 + side * this.W * 0.05, -this.H * 0.55 + ny * side * this.H * 0.1);
    }
  }
  private launchBody(kind: Kind, col: string, x: number, y: number, vx: number, vy: number) {
    const slot = this.slotFree(this.looksB);
    if (slot < 0) return;
    const sz = SIZE[kind];
    this.bodies.push({ id: this.uid++, kind, col, x, y, vx, vy, g: this.H * 1.1, rot: this.r() * 6, spin: (this.r() - 0.5) * 5, r: sz.hit * this.R, view: sz.view * this.R, slot, born: this.rt, entered: true, stage: 0 });
    this.looksB[slot] = { sprite: this.spriteOf(kind, col), tint: COL_HEX[col]?.[0] };
    this.dirty = true;
  }
  /** Swarm: mini meteors from every side for a few seconds (made from the board's seed: the same for you and a rival). */
  private swarm(b: Body) {
    const r = rng(b.id * 7919 + 17);
    for (let i = 0; i < SWARM_COUNT; i++) {
      const side = Math.floor(r() * 3);
      const g = 1.1;
      const t = this.rt + 0.15 + (i * SWARM_S) / SWARM_COUNT;
      if (side === 0) this.pending.push({ id: -1, t, kind: 'mini', col: Math.floor(r() * 6), x: 0.15 + r() * 0.7, y: 1.06, vx: (r() - 0.5) * 0.3, vy: -Math.sqrt(2 * g * (0.7 + r() * 0.2)), g, spin: 3, wave: -1, waveKind: 'single' });
      else {
        const left = side === 1;
        this.pending.push({ id: -1, t, kind: 'mini', col: Math.floor(r() * 6), x: left ? -0.06 : 1.06, y: 0.4 + r() * 0.35, vx: (left ? 1 : -1) * (0.55 + r() * 0.3), vy: -(0.4 + r() * 0.3) * Math.sqrt(g), g, spin: 3, wave: -1, waveKind: 'single' });
      }
    }
  }
  /** Frenzy: rocks stream in from both sides for a few seconds (from the board's seed: the same for a rival) */
  private frenzy(b: Body) {
    const r = rng(b.id * 6151 + 29);
    for (let i = 0; i < FRENZY_COUNT; i++) {
      const left = i % 2 === 0;
      const g = 1.0;
      const t = this.rt + 0.2 + (i * FRENZY_S) / FRENZY_COUNT;
      const rise = 0.22 + r() * 0.2;
      const vy = -Math.sqrt(2 * g * rise);
      this.pending.push({ id: -1, t, kind: 'rock', col: Math.floor(r() * 6), x: left ? -0.08 : 1.08, y: 0.42 + r() * 0.3, vx: (left ? 1 : -1) * (0.5 + r() * 0.35), vy, g, spin: 3, wave: -1, waveKind: 'single' });
    }
  }
  private coreBurst(b: Body) {
    const c = b.core;
    this.removeBody(b);
    const n = c?.hits ?? 0;
    this.addPoints(PTS.coreBurst, b.x, b.y, true);
    const mult = this.mult;
    this.events.push({ type: 'pop', key: 'msCore', n: (n + PTS.coreBurst) * mult, x: this.W / 2, y: b.y - b.r * 1.6, tone: 'core', big: true });
    this.sparks(b.x, b.y, 26, ['#FFFFFF', '#FFE08A', '#F5B62E', '#FFB13B'], 1.0, 1.5);
    const slot = this.slotFree(this.looksS);
    if (slot >= 0) {
      this.looksS[slot] = { sprite: 'splat-1', tint: '#FFD15A' };
      this.splats.push({ x: b.x, y: b.y, rot: 0, scale: 1.6, born: this.rt, slot });
    }
  }

  // ---------- points ----------
  private addPoints(base: number, _x: number, _y: number, _quiet: boolean) {
    const pts = base * this.mult;
    this.score += pts;
    this.events.push({ type: 'score', pts, total: this.score });
  }
  private countCut(x: number, y: number, by: 'you' | 'blast') {
    const sid = by === 'blast' ? -1 : this.stroke;
    const g = this.group;
    if (g && g.stroke === sid && this.rt - g.last <= COMBO_GAP_S) { g.n += 1; g.last = this.rt; g.x = x; g.y = y; }
    else { this.closeGroup(); this.group = { stroke: sid, n: 1, last: this.rt, x, y }; }
    this.chain.n += 1;
    this.chain.last = this.rt;
  }
  private closeGroup() {
    const g = this.group;
    this.group = null;
    if (!g) return;
    const bonus = comboBonus(g.n);
    if (!bonus) return;
    this.addPoints(bonus, g.x, g.y, false);
    this.events.push({ type: 'combo', n: g.n }, { type: 'pop', key: 'msCombo', n: g.n, x: this.W / 2, y: Math.max(this.H * 0.22, g.y - this.R * 2), tone: 'combo', big: true });
  }
  private closeChain() {
    const n = this.chain.n;
    this.chain = { n: 0, last: -9 };
    const bonus = blitzBonus(n);
    if (!bonus) return;
    this.addPoints(bonus, this.W / 2, this.H * 0.3, false);
    this.events.push({ type: 'pop', key: 'msBlitz', n: bonus * this.mult, x: this.W / 2, y: this.H * 0.3, tone: 'blitz', big: true });
  }
  private breakChain() { this.chain = { n: 0, last: -9 }; }

  // ---------- helpers + teammate ----------
  /** Slow-mo: everything at half speed for 6 s. */
  slowMo() { this.slowUntil = this.rt + SLOW_S; }
  /** Blast: every meteor on screen is cut (not mines, not a Star Core); one combo. False when there is nothing. */
  blast() {
    const list = this.bodies.filter((b) => b.kind !== 'mine' && b.kind !== 'core' && b.entered);
    if (!list.length) return false;
    for (const b of list) {
      if (b.kind === 'iron') b.stage = IRON_HITS - 1;
      this.hit(b, this.r() * Math.PI, 'blast');
    }
    this.closeGroup();
    this.shakeUntil = this.rt + 0.2;
    return true;
  }
  /** Shield: the next mine is harmless. */
  shieldOn() { this.shield = true; }
  /**
   * Co-op teammate: a laser from the side cuts one meteor about to fall away (or any), never a mine; with nothing on
   * screen it adds one point. `fromLeft` = which side the beam comes from.
   */
  mateShot(fromLeft: boolean) {
    const list = this.bodies.filter((b) => b.kind !== 'mine' && b.kind !== 'core' && b.entered && !b.core);
    const target = list.sort((a, b) => (b.vy > 0 ? 1 : 0) - (a.vy > 0 ? 1 : 0) || b.y - a.y)[0];
    const x1 = fromLeft ? 0 : this.W;
    const y1 = this.H * 0.55;
    if (!target) {
      this.addPoints(1, this.W / 2, this.H / 2, false);
      this.events.push({ type: 'pop', key: 'plus', n: this.mult, x: this.W / 2, y: this.H * 0.45, tone: 'plain' });
      return;
    }
    this.laser = { x1, y1, x2: target.x, y2: target.y, born: this.rt };
    if (target.kind === 'iron') target.stage = IRON_HITS - 1;
    this.hit(target, Math.atan2(target.y - y1, target.x - x1), 'mate');
  }

  /** colour under a point (Pixel's effect samples the field) */
  colorAt(x: number, y: number) {
    for (const b of this.bodies) if (Math.hypot(b.x - x, b.y - y) < b.view) return COL_HEX[b.col]?.[0] ?? '#5B5568';
    return '#F3E5CC';
  }

  // ---------- drawing ----------
  snap(): Snap {
    const b = new Array(NB * 8).fill(0);
    for (const o of this.bodies) {
      const i = o.slot * 8;
      const sp = Math.hypot(o.vx, o.vy);
      b[i] = o.x; b[i + 1] = o.y; b[i + 2] = o.rot; b[i + 3] = o.view;
      b[i + 4] = Math.atan2(-o.vy, -o.vx);
      b[i + 5] = o.core || (o.kind === 'mine' && this.hex !== 'disguise') ? 0 : Math.min(this.R * 4, sp * 0.16);
      b[i + 6] = o.core ? 0 : Math.min(0.85, sp / (this.H * 0.9));
      b[i + 7] = o.kind === 'mine' ? (Math.sin(this.rt * 11 + o.id) + 1) / 2 : o.core ? 0.6 + 0.4 * Math.sin(this.rt * 20) : 0;
    }
    const h = new Array(NH * 4).fill(0);
    for (const o of this.halves) { const i = o.slot * 4; h[i] = o.x; h[i + 1] = o.y; h[i + 2] = o.rot; h[i + 3] = o.view * Math.max(0, Math.min(1, (4 - (this.rt - o.born)) / 0.5)); }
    const p = new Array(NP * 4).fill(0);
    const pc: string[] = new Array(NP).fill('#FFFFFF');
    this.parts.forEach((o, j) => { const i = j * 4; const f = 1 - (this.rt - o.born) / o.life; p[i] = o.x; p[i + 1] = o.y; p[i + 2] = o.size * (0.4 + 0.6 * f); p[i + 3] = f; pc[j] = o.color; });
    const s = new Array(NS * 5).fill(0);
    for (const o of this.splats) {
      const i = o.slot * 5;
      const age = this.rt - o.born;
      s[i] = o.x; s[i + 1] = o.y; s[i + 2] = o.rot; s[i + 3] = o.scale * Math.min(1, age / 0.1); s[i + 4] = 0.42 * Math.min(1, age / 0.06) * (age > 1.2 ? Math.max(0, 1 - (age - 1.2)) : 1);
    }
    const bo = new Array(NBOOM * 4).fill(-1);
    this.booms.forEach((o, j) => { bo[j * 4] = o.x; bo[j * 4 + 1] = o.y; bo[j * 4 + 2] = (this.rt - o.born) / 0.8; bo[j * 4 + 3] = o.r; });
    const lz = this.laser ? [this.laser.x1, this.laser.y1, this.laser.x2, this.laser.y2, 1 - (this.rt - this.laser.born) / 0.35] : [0, 0, 0, 0, 0];
    let sx = 0;
    let sy = 0;
    if (this.rt < this.shakeUntil) { const f = (this.shakeUntil - this.rt) / 0.45; sx = Math.sin(this.rt * 80) * 9 * this.k * f; sy = Math.cos(this.rt * 65) * 6 * this.k * f; }
    const slowLeft = Math.max(this.slowUntil, this.iceUntil) - this.rt;
    const slow = this.bodies.some((x) => x.core) ? 1 : slowLeft > 0 ? Math.min(1, slowLeft / 0.4, (Math.max(SLOW_S, ICE_S) - slowLeft + 0.3) / 0.3) : 0;
    const fireLeft = this.fireUntil - this.rt;
    const bi = new Array(NBIT * 5).fill(0);
    for (const o of this.bits) { const i = o.slot * 5; const f = 1 - (this.rt - o.born) / o.life; bi[i] = o.x; bi[i + 1] = o.y; bi[i + 2] = o.rot; bi[i + 3] = o.size; bi[i + 4] = Math.min(1, f * 1.4); }
    const cf = new Array(NCUT * 4).fill(-1);
    this.cuts.forEach((o, j) => { if (!o) return; cf[j * 4] = o.x; cf[j * 4 + 1] = o.y; cf[j * 4 + 2] = (this.rt - o.born) / 0.45; cf[j * 4 + 3] = o.rot; });
    const head = this.trail[this.trail.length - 1];
    const tip = !this.uiTrail && head && this.touch && this.trail.length > 2 ? [head.x, head.y, 1] : [0, 0, 0];
    return { b, h, p, pc, s, bo, tr: this.uiTrail ? [] : this.trailPaths(), tip, bi, cf, lz, sx, sy, slow, fire: fireLeft > 0 ? Math.min(1, fireLeft / 0.4) : 0 };
  }
  /** the swipe as tapered ribbons, one per blade layer: thin at the old end, wide at the finger */
  private trailPaths(): string[] {
    const layers = this.blade?.layers ?? [{ w: 1, c: '#FFFFFF' }];
    const pts = this.trail;
    if (pts.length < 2) return layers.map(() => EMPTY_TRAIL);
    const n = pts.length;
    const u = this.R / 34;
    const base = (this.blade?.base ?? 7) * u;
    const nx: number[] = [];
    const ny: number[] = [];
    const wf: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const c = pts[Math.min(n - 1, i + 1)];
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      nx.push(-dy / l);
      ny.push(dx / l);
      wf.push(Math.pow((i + 1) / n, 0.65) * Math.min(1, (TRAIL_S - (this.rt - pts[i].t)) / 0.05 + 0.3));
    }
    return layers.map((ly) => {
      const L: string[] = [];
      const Rr: string[] = [];
      for (let i = 0; i < n; i++) {
        const w = base * ly.w * wf[i];
        const o = (ly.off ?? 0) * u * (0.4 + 0.6 * ((i + 1) / n));
        const cx = pts[i].x + nx[i] * o;
        const cy = pts[i].y + ny[i] * o;
        L.push(`${(cx + nx[i] * w).toFixed(1)} ${(cy + ny[i] * w).toFixed(1)}`);
        Rr.push(`${(cx - nx[i] * w).toFixed(1)} ${(cy - ny[i] * w).toFixed(1)}`);
      }
      return `M${L.join('L')}L${Rr.reverse().join('L')}Z`;
    });
  }
  /** events since the last call */
  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
