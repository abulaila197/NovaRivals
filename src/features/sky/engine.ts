import type { CharId } from '@/features/characters/data';
import type { EffectId } from '@/features/rivals/effects';
import { droneX, hash, platX, rng, Tower, type Drone, type Laser, type Plat, type PlatKind, type Ring } from './tower';
import { BO, BO0, DR, DR0, LA, LA0, ME, ME0, NLA, NME, NRI, RI, RI0, WI0, emptyPack, resetPack, F_LAND, F_SPRING, F_TAPE, F_VISOR, NBO, ND, NPA, NPL, PA, PA0, PCOL, PL, PL0, SK, STAR } from './pack';
import {
  ACCEL, BOOTS_BOUNCES, BOOTS_X, clamp, COMBO_MIN, COMBO_S, DECEL, DRONE_R, FALL_BACK, FL, FOLLOW, G, HALF, HERO_K, INNER_L, INNER_R, JETPACK_FLOORS, JETPACK_S,
  LASER_ON, METEOR_R, METEOR_VY, METEOR_WARN, meteorGap, RING_JUMP, RING_R, WIND_ACC, WIND_CARRY,
  JUMP, JUMP_RUN, MAX_VX, LAND_HOLD, DRAG_GAIN, DRAG_MAX, DRAG_FOLLOW, METER_FULL, rise, SAFE_S, SPRING_JUMP, STOMP_JUMP, WALL_KEEP, BIG_JUMP_FLOORS, dFree, D_TOP, THEME_EVERY, OPENS_FREE, OPENS_MATCH,
} from './tune';

/**
 * Sky Tower's engine: one character bouncing up one tower, at a fixed 120 Hz step (the same tower and the same inputs
 * always give the same climb). Since 2026-12-13 (Yazan: uneven frames on a 120 Hz phone) it is a worklet class: in a
 * game it lives on the UI thread and steps inside the Skia renderer's own frame (host.ts), so the rules never wait for
 * the app thread; it writes one flat list of numbers (pack.ts) the renderer reads in the same frame. The bot that
 * times every tower (profile.ts) runs the same class on the app thread.
 * Rival effects change the physics for their few seconds (Yazan 2026-12-02: never only a picture), helpers and the
 * 15 character powers help. Matches race to the tower's goal floor; Free play climbs for ever.
 */
export type PowerId = 'visor' | 'zap' | 'bubble' | 'bridge' | 'gear' | 'claw' | 'wall' | 'zerog' | 'tailwind' | 'rocket' | 'auto' | 'warp' | 'timefreeze' | 'stairs' | 'wings';
export const POWER_OF: Record<CharId, PowerId> = {
  bibo: 'visor', linky: 'zap', bloop: 'bubble',
  pixel: 'bridge', sprocket: 'gear', kit: 'claw',
  bulwark: 'wall', vex: 'zerog', nimbus: 'tailwind',
  ember: 'rocket', cortex: 'auto', zenith: 'warp',
  argo: 'timefreeze', sovereign: 'stairs', halo: 'wings',
};
export const POWER_IDS: PowerId[] = ['visor', 'zap', 'bubble', 'bridge', 'gear', 'claw', 'wall', 'zerog', 'tailwind', 'rocket', 'auto', 'warp', 'timefreeze', 'stairs', 'wings'];
/** how long each power lasts (s); the single hits (zap, bridge, gear, warp, stairs) play their picture this long */
export const POWER_S: Record<PowerId, number> = {
  visor: 8, zap: 0.9, bubble: 2.2, bridge: 1, gear: 4, claw: 1.7, wall: 6, zerog: 5, tailwind: 2.2, rocket: 1.4, auto: 6, warp: 0.8, timefreeze: 8, stairs: 1.2, wings: 6,
};

export type Tone = 'plain' | 'combo' | 'gold' | 'bad' | 'power' | 'heart' | 'shield';
export type EngineEvent =
  | { type: 'land'; floor: number; kind: PlatKind }
  | { type: 'floor'; best: number }
  | { type: 'combo'; n: number; floors: number }
  | { type: 'comboEnd'; n: number; floors: number }
  | { type: 'spring' } | { type: 'break' } | { type: 'wall' } | { type: 'stomp' } | { type: 'knock' } | { type: 'stun' }
  | { type: 'fall' } | { type: 'saved' }
  | { type: 'meter'; v: number }
  | { type: 'power'; id: PowerId }
  | { type: 'helper'; id: 'spring' | 'jetpack' | 'shield' }
  | { type: 'goal' }
  /** a new kind of thing came into view (the play screen shows its tip) */
  | { type: 'seen'; what: Seen }
  /** Free play's new things: a boost ring, a laser or a meteor hit you */
  | { type: 'ring' } | { type: 'zap' } | { type: 'meteor' }
  /** sounds (Yazan 2026-12-14): every 50th floor (theme = a new theme starts), a laser in view turns on, a meteor
   * starts to fall; vol = how near it is (0..1) */
  | { type: 'mark'; theme: boolean } | { type: 'laserOn'; vol: number } | { type: 'drop'; vol: number }
  | { type: 'pop'; key: string; n?: number; x: number; y: number; tone: Tone; big?: boolean };


/** the big jump's star colours */
const BIG_STARS = ['#FFE45C', '#FF7AD9', '#9EE7FF', '#9B7BFF', '#FFFFFF', '#FFB23E'];

const TRAIL: Partial<Record<PowerId | 'jetpack', string>> = {
  jetpack: '#FFB23E', bubble: '#9EE7FF', tailwind: '#E8F6FF', rocket: '#FF7A2E', claw: '#FFB13B', wings: '#FFFFFF',
};

/**
 * The autopilot (Cortex's Auto Climb, the bot that times every tower, and the demo): aim for the highest platform it
 * can land on from this bounce, run to it and slow down in time.
 */
export function autoDir(e: Engine): number {
  'worklet';
  const g = G * (e.powerIs('zerog') ? 0.45 : 1);
  const vy = e.upV;
  const apex = vy > 0 ? e.y + (vy * vy) / (2 * g) : e.y;
  const tUp = vy > 0 ? vy / g : 0;
  let best: { cx: number; y: number; t: number } | null = null;
  for (const p of e.near(e.y - 2 * FL, apex)) {
    if (!e.landable(p) || p.y > apex - 12) continue;
    if (vy <= 0 && p.y > e.y) continue;
    if (p.y < e.y - 1 && vy > 0 && p.y < e.y - FL * 2) continue;
    const tFall = Math.sqrt((2 * Math.max(0, apex - p.y)) / g);
    const tt = tUp + tFall;
    // a moving platform: where it will be when you come down
    const g_ = e.geo(p), x0 = g_[0], w = g_[1];
    const x = p.amp && !e.powerIs('timefreeze') ? x0 + platX(p, e.pt + tt) - platX(p, e.pt) : x0;
    const cx = clamp(e.x, x + 14, x + w - 14);
    const reach = MAX_VX * Math.max(0, tt - 0.15) + 30;
    if (Math.abs(cx - e.x) > reach) continue;
    if (!best || p.y > best.y + 1 || (Math.abs(p.y - best.y) <= 1 && Math.abs(cx - e.x) < Math.abs(best.cx - e.x))) best = { cx, y: p.y, t: tt };
  }
  // a drone in the way: get out from under it or out of its path (stomping is for people)
  for (const d of e.visibleDrones()) {
    const dx = droneX(d, e.pt) - e.x;
    const top = vy > 0 ? apex + 40 : e.y + 100;
    if (d.dead < 0 && d.y > e.y - 30 && d.y < top && Math.abs(dx) < DRONE_R + HALF + 50) return dx > 0 ? -1 : 1;
  }
  if (!best) return 0;
  // get there early (by 60% of the flight), so the last part is only fine steering
  const want = clamp((best.cx - e.x) / Math.max(0.1, best.t * 0.6), -MAX_VX, MAX_VX);
  if (Math.abs(want - e.vx) < 40) return 0;
  return want > e.vx ? 1 : -1;
}

export type Seen = 'spring' | 'break' | 'once' | 'move' | 'gap' | 'drone' | 'ring' | 'laser' | 'wind' | 'meteor';
/** a falling meteor: x, y, when its warning ends (it falls from then) */
type Meteor = { x: number; y: number; fallAt: number; fell?: boolean };

/** a laser gate burns now (platform clock, so Time Freeze stops it too) */
export function laserOn(l: Laser, pt: number) {
  'worklet';
  const q = (((pt + l.ph) % l.T) + l.T) % l.T;
  return q < LASER_ON;
}

type Lift = { kind: PowerId | 'jetpack'; until: number; vy: number; from: number };
type Hex = { id: EffectId; until: number; start: number; dir: number };
type Part = { x: number; y: number; vx: number; vy: number; r: number; life: number; age: number; c: string; star?: boolean };

export type EngineOpts = { kind: 'free' } | { kind: 'match'; n: number; goal: number } | { kind: 'tutorial' };

export class Engine {
  __workletClass = true;
  tower: Tower;
  /** run time, platform clock (stops in Time Freeze), camera bottom, view height (world units) */
  t = 0;
  pt = 0;
  cam = 0;
  vh = 700;
  x = 195;
  y = 0;
  vx = 0;
  vy = JUMP;
  face = 1;
  input = 0;
  /** relative drag (Yazan 2026-12-02): finger movement since the last frame, world units, and whether a finger is down */
  dragDx = 0;
  dragging = false;
  private dragV = 0;
  private wallT = -9;
  /** feet span from the middle, facing right (FEET in feet.ts) */
  feet: [number, number] = [-HALF + 4, HALF - 4];
  private holdUntil = -1;
  private holdV = 0;
  /** the up speed you have, or are about to launch with while your feet are still on the plank */
  get upV() { return this.holdUntil > 0 && this.vy === 0 ? this.holdV : this.vy; }
  private holdY = 0;
  best = 0;
  lastFloor = 0;
  combo = 0;
  comboFloors = 0;
  comboT = -9;
  meter = 0;
  meterRate = 1;
  power: PowerId = 'visor';
  powerOn = -1;
  powerUntil = -1;
  lift: Lift | null = null;
  springLeft = 0;
  shield = false;
  safeUntil = 0;
  stunUntil = 0;
  knockUntil = 0;
  spin = 0;
  /** a big jump (BIG_JUMP_FLOORS+ floors) spins once over its rise and leaves a trail */
  private spinRate = 1.4;
  bigUntil = -1;
  private starT = 0;
  private starN = 0;
  landedAt = -9;
  goalHit = false;
  hex: Hex | null = null;
  slow = 1;
  extras: Plat[] = [];
  taped = new Set<number>();
  bolts: { x: number; y: number; vy: number; born: number }[] = [];
  meteors: Meteor[] = [];
  meteorNext = -1;
  /** the floor the last 50-floor sound was checked at */
  lastMark = 0;
  boltNext = 0;
  parts: Part[] = [];
  events: EngineEvent[] = [];
  /** the renderer's slots: which platform each holds, and its look */
  slotOf = new Map<number, number>();
  slotPlat: (Plat | null)[] = new Array(NPL).fill(null);
  /** each slot's look: the kind, and the floor number of a number floor ("number:40") */
  looks: (string | null)[] = new Array(NPL).fill(null);
  droneSlot: (Drone | null)[] = new Array(ND).fill(null);
  dirty = true;
  /** the renderer's numbers: one list, filled again each frame (nothing new is made per frame) */
  pack: number[] = emptyPack();
  /** the finger, read on the UI thread (host.ts): drag added up so far, and whether a finger was steering last frame */
  dragTaken = 0;
  dragWas = false;
  /** the UI clock time the app thread last heard the mirror (host.ts) */
  mirAt = -1;
  rand: () => number;
  autopilot = false;
  /** How to play: the screen does not rise yet */
  noRise = false;
  /** the demo: the screen rises this many times faster */
  riseX = 1;
  /** a test run (the bot timing a tower) skips the pictures' particles */
  headless = false;
  readonly goal: number;

  constructor(public seed: number, public opts: EngineOpts, public D0 = 0) {
    this.goal = opts.kind === 'match' ? opts.goal : opts.kind === 'tutorial' ? 15 : Infinity;
    this.tower = new Tower(seed, (f) => this.D(f), this.goal, opts.kind === 'free' ? OPENS_FREE : OPENS_MATCH);
    this.rand = rng(hash(seed, 99));
    this.cam = -60;
  }

  /** difficulty at floor f */
  D(f: number) {
    if (this.opts.kind === 'free') return dFree(f);
    if (this.opts.kind === 'tutorial') return 0;
    return clamp(this.D0 + f * 0.002, 0, D_TOP);
  }

  resize(vh: number) { this.vh = vh; }

  // ---------- geometry (effects change where platforms are and whether you can land) ----------
  hexOn(id: EffectId, s: number) {
    this.hex = { id, until: this.t + s, start: this.t, dir: this.rand() < 0.5 ? -1 : 1 };
    if (id === 'cautionTape') {
      this.taped.clear();
      const f = Math.floor(this.y / FL);
      let n = 0;
      for (let i = f + 1; i < f + 9 && n < 3; i++) for (const p of this.tower.floor(i)) if (this.solid(p) && n < 3) { this.taped.add(p.id); n++; }
    }
    if (id === 'boltRain') this.boltNext = this.t + 0.2;
  }
  hexOff() { this.hex = null; this.taped.clear(); }
  private hexIs(id: EffectId) { return !!this.hex && this.hex.id === id && this.t < this.hex.until; }

  /** a platform you could stand on with no effect playing */
  solid(p: Plat) { return p.kind !== 'break' && p.gone < 0; }
  /** left edge and width right now */
  /** a platform's left edge and width now (written into one kept pair: read it at once, Dec 20 zero-garbage) */
  private gb: [number, number] = [0, 0];
  geo(p: Plat, pt = this.pt): [number, number] {
    let x = platX(p, pt);
    let w = p.w;
    if (this.hexIs('disco') && p.kind !== 'ground' && p.kind !== 'pad') x = clamp(x + 70 * Math.sin(pt * 3.2 + p.id), INNER_L, INNER_R - w);
    if (this.hexIs('clawSlash') && p.kind !== 'ground' && p.kind !== 'pad') { x += w * 0.225; w *= 0.55; }
    this.gb[0] = x; this.gb[1] = w;
    return this.gb;
  }
  /** shown (0..1): Vex's starry night makes platforms blink out, Pixel's fakes look the same as real ones */
  shown(p: Plat) {
    if (this.hexIs('starryNight') && p.kind !== 'pad') return Math.sin(this.t * 5 + p.id * 1.7) > -0.15 ? 1 : 0.12;
    return 1;
  }
  landable(p: Plat) {
    if (p.gone >= 0) return false;
    if (p.until !== undefined && this.t > p.until) return false;
    const visor = this.powerIs('visor');
    if (p.kind === 'break' && !visor) return false;
    if (p.kind === 'pad' || p.kind === 'ground') return true;
    if (this.hexIs('pixelate') && p.id % 2 === 0 && !visor) return false;
    if (this.hexIs('cautionTape') && this.taped.has(p.id)) return false;
    if (this.hexIs('starryNight') && this.shown(p) < 1) return false;
    return true;
  }
  powerIs(id: PowerId) { return this.power === id && this.powerOn >= 0 && this.t < this.powerUntil; }
  get powerLive() { return this.powerOn >= 0 && this.t < this.powerUntil; }

  /** platforms near heights [lo, hi] */
  /** (one kept list, refilled each call: callers read it before asking again) */
  private nearBuf: Plat[] = [];
  near(lo: number, hi: number) {
    const out = this.nearBuf;
    out.length = 0;
    const f0 = Math.max(0, Math.floor(lo / FL) - 1);
    const f1 = Math.floor(hi / FL) + 1;
    for (let f = f0; f <= f1; f++) for (const p of this.tower.floor(f)) out.push(p);
    for (const p of this.extras) if (p.y >= lo - FL && p.y <= hi + FL && (p.until === undefined || this.t <= p.until)) out.push(p);
    return out;
  }

  /** put the character on floor f's standable platform (the demo and tests start mid-tower) */
  placeAt(f: number) {
    const p = this.tower.floor(f).find((q) => this.solid(q)) ?? this.tower.floor(f + 1).find((q) => this.solid(q));
    if (p) { const g_ = this.geo(p), x = g_[0], w = g_[1]; this.x = x + w / 2; this.y = p.y; } else this.y = f * FL;
    this.vy = JUMP;
    this.vx = 0;
    this.best = Math.max(this.best, f);
    this.lastFloor = f;
    this.lastMark = this.best;
    this.cam = this.y - this.vh * 0.3;
  }

  // ---------- helpers and power ----------
  springBoots() { this.springLeft += BOOTS_BOUNCES; this.events.push({ type: 'helper', id: 'spring' }); }
  jetpack() {
    if (this.lift) return false;
    this.lift = { kind: 'jetpack', until: this.t + JETPACK_S, vy: (JETPACK_FLOORS * FL) / JETPACK_S, from: this.y };
    this.events.push({ type: 'helper', id: 'jetpack' });
    return true;
  }
  shieldOn() { if (this.shield) return false; this.shield = true; this.events.push({ type: 'helper', id: 'shield' }); return true; }
  get meterFull() { return this.meter >= METER_FULL; }
  /** fire your power (the meter must be full and no rival effect playing) */
  firePower() {
    if (!this.meterFull || this.powerLive || this.hex) return false;
    this.meter = 0;
    const id = this.power;
    this.powerOn = this.t;
    this.powerUntil = this.t + Math.max(0.3, POWER_S[id]);
    this.events.push({ type: 'power', id }, { type: 'meter', v: 0 });
    const f = Math.floor(this.y / FL);
    const lift = (floors: number, s: number) => { this.lift = { kind: id, until: this.t + s, vy: (floors * FL) / s, from: this.y }; };
    switch (id) {
      case 'zap': this.vy = Math.sqrt(2 * G * 8 * FL); this.spin = 1; this.spinRate = 1.4; this.burst(this.x, this.y, '#FFE45C', 18); break;
      case 'bubble': lift(6, POWER_S.bubble); break;
      case 'tailwind': lift(10, POWER_S.tailwind); break;
      case 'rocket': lift(12, POWER_S.rocket); break;
      case 'claw': lift(8, POWER_S.claw); for (const d of this.tower.drones.values()) if (d.dead < 0 && Math.abs(d.y - this.y) < this.vh) d.dead = this.t; break;
      case 'wings': lift(15, POWER_S.wings); break;
      case 'gear': this.springLeft += 5; break;
      case 'bridge': for (let i = 1; i <= 6; i++) this.addExtra(f + i, clamp(this.x - 55 + (i % 2 ? 40 : -40), INNER_L + 4, INNER_R - 114), 110, 'bridge', 14); break;
      case 'stairs': for (let i = 1; i <= 15; i++) this.addExtra(f + i, clamp(195 - 60 + 60 * Math.sin(i * 0.9), INNER_L + 4, INNER_R - 124), 120, 'stair', 16); break;
      case 'warp': {
        const to = f + 10;
        const p = this.tower.floor(to).find((q) => this.solid(q)) ?? this.tower.floor(to + 1).find((q) => this.solid(q));
        this.burst(this.x, this.y + 40, '#FF7AD9', 20);
        if (p) { const g_ = this.geo(p), px = g_[0], pw = g_[1]; this.x = px + pw / 2; this.y = p.y + 2; } else this.y += 10 * FL;
        this.vy = JUMP;
        this.vx = 0;
        this.combo = Math.max(1, this.combo) * 2;
        this.comboT = this.t;
        this.burst(this.x, this.y + 40, '#FFD84D', 20);
        this.reachFloor(Math.floor(this.y / FL));
        break;
      }
      default: break;
    }
    return true;
  }
  private addExtra(floor: number, x0: number, w: number, kind: PlatKind, life: number) {
    this.extras.push({ id: this.tower.newId(), floor, x0, w, y: floor * FL, kind, amp: 0, spd: 0, ph: 0, gone: -1, until: this.t + life });
  }
  /** Co-op: the teammate drops a spring under you */
  mateSpring() {
    const y = Math.max(this.cam + 40, Math.min(this.y - 30, this.y + (this.vy > 0 ? -60 : -30)));
    this.extras.push({ id: this.tower.newId(), floor: Math.floor(y / FL), x0: clamp(this.x - 45, INNER_L + 2, INNER_R - 92), w: 90, y, kind: 'mate', amp: 0, spd: 0, ph: 0, gone: -1, until: this.t + 4 });
  }

  // ---------- the step ----------
  /** time not yet stepped (exact mode: under one 120 Hz tick) */
  acc = 0;
  /** the screen's rise speed at the last tick (units/s), for the renderer */
  camRate = 0;
  /**
   * Moves the climb on by dt. Exact (the game screen): follows the UI clock tick for tick, keeping what is left over;
   * otherwise (tests, the bot) rounds to whole ticks.
   */
  step(dt: number, exact = false) {
    // the finger's speed over this frame is the speed the character wants (a fast swipe = a fast run)
    if (dt > 0) this.dragV = this.dragging ? this.dragV * 0.45 + 0.55 * clamp((this.dragDx * DRAG_GAIN) / dt, -DRAG_MAX, DRAG_MAX) : 0; // smoothed: touch events and frames don't line up
    this.dragDx = 0;
    if (exact) {
      this.acc = Math.min(0.25, this.acc + dt * this.slow);
      while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.tick(1 / 120); }
      // the next 50 floors are always built ahead (Dec 20 plan): no frame ever has to build a new part of the tower
      this.tower.floor(this.best + 50);
      return;
    }
    const n = Math.min(12, Math.max(1, Math.round((dt * this.slow) / (1 / 120))));
    for (let i = 0; i < n; i++) this.tick(1 / 120);
  }

  /** gravity now (rival effects and Zero-G change it) */
  gravity() {
    let g = G;
    if (this.hexIs('underwater')) g *= 0.55;
    if (this.hexIs('featherStorm')) g *= 1.45;
    if (this.powerIs('zerog')) g *= 0.45;
    return g;
  }

  private steerDir() {
    if (this.t < this.stunUntil || this.t < this.knockUntil) return 0;
    let d = this.autopilot || this.powerIs('auto') ? autoDir(this) : this.input;
    if (this.hexIs('mindBlur')) d = -d;
    if (this.hexIs('static') && Math.floor((this.t - this.hex!.start) / 0.8) % 2 === 0) d = -d;
    return d;
  }

  private tick(dt: number) {
    this.t += dt;
    if (!this.powerIs('timefreeze')) this.pt += dt;
    // physics numbers, changed by rival effects and powers
    const g = this.gravity();
    let jumpX = 1;
    let acc = ACCEL;
    let dec = DECEL;
    if (this.hexIs('underwater')) jumpX *= 0.62;
    if (this.hexIs('groundPound')) jumpX *= 0.55;
    if (this.hexIs('visorFog')) acc *= 0.45;
    if (this.hexIs('freeze')) { acc *= 0.3; dec *= 0.08; jumpX *= 0.85; }

    const dir = this.steerDir();
    const drag = this.dragging && !this.autopilot && !this.powerIs('auto') && this.t >= this.stunUntil && this.t >= this.knockUntil;
    if (drag) {
      // the character follows the finger, a little behind it (slower in fog and on ice); a still finger stops it
      let want = this.dragV;
      if (this.hexIs('mindBlur')) want = -want;
      if (this.hexIs('static') && Math.floor((this.t - this.hex!.start) / 0.8) % 2 === 0) want = -want;
      const bounced = this.t - this.wallT < 0.3 && Math.sign(want) !== Math.sign(this.vx);
      if (bounced) {
        // just off a wall: the bounce keeps its speed for a moment unless you drag the same way
      } else if (Math.abs(want) < 25) {
        // a still finger: brake hard (so you can stop over a plank), not a dead stop
        const sg = Math.sign(this.vx);
        this.vx -= sg * dec * 1.6 * dt;
        if (Math.sign(this.vx) !== sg) this.vx = 0;
      } else {
        const k = 1 - Math.exp(-DRAG_FOLLOW * (acc / ACCEL) * dt);
        this.vx += (want - this.vx) * k;
        this.face = Math.sign(want);
      }
    } else if (dir) { this.vx += dir * acc * dt; this.face = dir; } else {
      const s = Math.sign(this.vx);
      this.vx -= s * dec * dt;
      if (Math.sign(this.vx) !== s) this.vx = 0;
    }
    if (this.hexIs('snowDrift')) this.vx += this.hex!.dir * (Math.floor((this.t - this.hex!.start) / 1.5) % 2 ? -1 : 1) * 950 * dt;
    const cap = this.dragging ? DRAG_MAX : MAX_VX;
    this.vx = clamp(this.vx, -cap, cap);
    this.x += this.vx * dt;
    if (this.x < INNER_L + HALF) { this.x = INNER_L + HALF; this.wallHit(1); }
    if (this.x > INNER_R - HALF) { this.x = INNER_R - HALF; this.wallHit(-1); }

    const py = this.y;
    if (this.lift) {
      const L = this.lift;
      this.vy = L.vy;
      this.holdUntil = -1;
      this.y += this.vy * dt;
      if (!this.headless && this.rand() < 0.6) this.trail(L.kind);
      this.reachFloor(Math.floor(this.y / FL));
      if (this.t >= L.until) { this.lift = null; this.vy = JUMP * 0.75; }
    } else if (this.t < this.holdUntil && this.vy === 0) {
      this.y = this.holdY;
    } else {
      // the hold ends with the bounce (unless something else launched you meanwhile: a power, a stomp, a respawn)
      if (this.holdUntil > 0) { if (this.vy === 0) { this.vy = this.holdV; this.launch(g); } this.holdUntil = -1; }
      this.vy -= g * dt;
      this.y += this.vy * dt;
      if (this.vy < 0 && this.t >= this.knockUntil) this.landCheck(py, jumpX);
    }
    this.spin = Math.max(0, this.spin - dt * this.spinRate);
    // the big jump (Yazan 2026-12-08, like the classic tower climbers' spinning star jump): bright stars spill out
    // behind the spinning character and tumble down
    if (this.t < this.bigUntil && !this.headless && this.t - this.starT > 0.035) {
      this.starT = this.t;
      const c = BIG_STARS[this.starN++ % BIG_STARS.length];
      this.parts.push({ x: this.x + (this.rand() - 0.5) * 34 * HERO_K, y: this.y + (10 + this.rand() * 40) * HERO_K, vx: (this.rand() - 0.5) * 110, vy: this.vy * 0.6 - this.rand() * 60, r: 6 + this.rand() * 2.5, life: 0.32 + this.rand() * 0.12, age: 0, c, star: true });
    }
    // drones: stomp from above, a side touch knocks you down
    for (const d of this.dronesNear()) {
      if (d.dead >= 0) continue;
      const dx = droneX(d, this.pt) - this.x;
      const dy = this.y - d.y;
      if (Math.abs(dx) < DRONE_R + HALF - 4 && dy > -DRONE_R - 30 && dy < DRONE_R) {
        if (this.vy < 0 && dy > 0) {
          d.dead = this.t;
          this.vy = STOMP_JUMP * jumpX;
          this.events.push({ type: 'stomp' });
          this.addMeter(2);
          this.burst(droneX(d, this.pt), d.y, '#9B7BFF', 16);
        } else if (!this.lift && this.t > this.knockUntil && this.t > this.safeUntil) {
          if (this.shield) { this.shield = false; d.dead = this.t; this.events.push({ type: 'saved' }); this.burst(this.x, this.y + 30, '#BFE6FF', 14); }
          else { this.knockUntil = this.t + 0.55; this.vx = -Math.sign(dx || 1) * 260; this.vy = -380; this.events.push({ type: 'knock' }); }
        }
      }
    }

    this.newThings(dt, jumpX);

    // Sprocket's bolt rain
    if (this.hexIs('boltRain') && this.t >= this.boltNext) {
      this.boltNext = this.t + 0.5;
      this.bolts.push({ x: clamp(this.x + (this.rand() - 0.5) * 150, INNER_L + 10, INNER_R - 10), y: this.cam + this.vh + 30, vy: -720, born: this.t });
    }
    for (const b of this.bolts) {
      b.y += b.vy * dt;
      if (Math.abs(b.x - this.x) < 22 * HERO_K && Math.abs(b.y - (this.y + 30 * HERO_K)) < 34 * HERO_K && this.t > this.stunUntil) {
        this.stunUntil = this.t + 0.7;
        this.vx *= 0.25;
        b.y = -1e6;
        this.events.push({ type: 'stun' });
        this.burst(this.x, this.y + 40, '#FFC94A', 10);
      }
    }
    this.bolts = this.bolts.filter((b) => b.y > this.cam - 60);

    // combo ends after a while with no long bounce
    if (this.combo && this.t - this.comboT > COMBO_S) this.endCombo();

    // the camera: follows you up, and rises by itself
    let r = this.t < this.safeUntil || this.noRise ? 0 : rise(this.D(this.best), this.t);
    if (this.powerIs('timefreeze')) r = 0;
    if (this.hexIs('blackout')) r *= 1.6;
    r *= this.riseX;
    this.camRate = r;
    this.cam = Math.max(this.cam + r * dt, this.y - this.vh * FOLLOW);

    // falling off the bottom
    if (this.y < this.cam - 40) {
      if (this.powerIs('wall')) { this.y = this.cam - 30; this.vy = SPRING_JUMP; this.burst(this.x, this.cam, '#7FB2FF', 16); }
      else if (this.shield) { this.shield = false; this.y = this.cam - 30; this.vy = SPRING_JUMP; this.events.push({ type: 'saved' }); }
      else this.fall();
    }
    // particles
    for (const p of this.parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 600 * dt; }
    if (this.parts.length > NPA) this.parts.splice(0, this.parts.length - NPA);
    this.parts = this.parts.filter((p) => p.age < p.life);
  }

  /** a hit from a laser or a meteor: like a drone's side touch (the shield takes it) */
  private hit(type: 'zap' | 'meteor', from: number) {
    if (this.lift || this.t <= this.knockUntil || this.t <= this.safeUntil) return false;
    if (this.shield) { this.shield = false; this.events.push({ type: 'saved' }); this.burst(this.x, this.y + 30, '#BFE6FF', 14); return true; }
    this.knockUntil = this.t + 0.55;
    this.vx = -Math.sign(from - this.x || 1) * 220;
    this.vy = Math.min(this.vy, -320);
    this.events.push({ type });
    this.burst(this.x, this.y + 30 * HERO_K, type === 'zap' ? '#FF7AD9' : '#FF7A2E', 12);
    return true;
  }

  /** Free play's new things (Yazan 2026-12-13): boost rings, laser gates, wind bands, falling meteors */
  private newThings(dt: number, jumpX: number) {
    const mid = this.y + 30 * HERO_K;
    const f = Math.floor(this.y / FL);
    for (let i = f - 1; i <= f + 1; i++) {
      const rg = this.tower.ring(i);
      if (rg && rg.used < 0 && Math.abs(rg.x - this.x) < RING_R + 6 && Math.abs(rg.y - mid) < RING_R + 10) {
        rg.used = this.t;
        this.holdUntil = -1;
        this.vy = Math.max(this.vy, RING_JUMP * jumpX);
        this.launch(this.gravity());
        this.events.push({ type: 'ring' });
        this.addMeter(2);
        this.burst(rg.x, rg.y, '#FFE45C', 14);
      }
      const lz = this.tower.laser(i);
      if (lz && laserOn(lz, this.pt) && this.x + HALF > lz.x0 && this.x - HALF < lz.x1 && Math.abs(lz.y - mid) < 30 * HERO_K) this.hit('zap', this.x - this.vx);
    }
    const w = this.tower.wind(f);
    if (w && !this.lift) {
      this.vx += w.dir * WIND_ACC * dt;
      this.x = clamp(this.x + w.dir * WIND_CARRY * dt, INNER_L + HALF, INNER_R - HALF);
    }
    // meteors: once open, one every few seconds over where you are heading; a mark shows first, then it drops
    if (this.best >= this.tower.opens.meteor) {
      if (this.meteorNext < 0) this.meteorNext = this.t + 2;
      if (this.t >= this.meteorNext && this.t > this.safeUntil) {
        this.meteorNext = this.t + meteorGap(this.D(this.best)) * (0.8 + this.rand() * 0.4);
        const x = clamp(this.x + this.vx * 0.6 + (this.rand() - 0.5) * 140, INNER_L + METEOR_R + 4, INNER_R - METEOR_R - 4);
        this.meteors.push({ x, y: this.cam + this.vh + 40, fallAt: this.t + METEOR_WARN });
      }
    }
    for (const m of this.meteors) {
      if (this.t < m.fallAt) { m.y = this.cam + this.vh + 40; continue; }
      if (!m.fell) { m.fell = true; this.events.push({ type: 'drop', vol: this.nearVol(m.x, this.y) }); }
      m.y += METEOR_VY * dt;
      if (Math.abs(m.x - this.x) < METEOR_R + HALF - 2 && Math.abs(m.y - mid) < METEOR_R + 26 * HERO_K && this.hit('meteor', m.x)) m.y = -1e6;
    }
    if (this.meteors.length) this.meteors = this.meteors.filter((m) => m.y > this.cam - 80);
  }

  visibleDrones() { return this.dronesNear(); }
  /** how loud a thing at (x, y) sounds to you: full next to you, silent past ~520 units */
  nearVol(x: number, y: number) {
    const d = Math.hypot(x - this.x, y - this.y);
    return Math.max(0, Math.min(1, 1.25 - d / 420));
  }
  /** the living sounds' volumes now (the app thread reads them with the mirror): the nearest drone's hum, the wind's fan */
  hum() {
    const f0 = Math.floor((this.cam - 40) / FL);
    const f1 = Math.floor((this.cam + this.vh + 40) / FL);
    let v = 0;
    for (let f = f0; f <= f1; f++) {
      const d = this.tower.drone(f);
      if (d && d.dead < 0) v = Math.max(v, this.nearVol(droneX(d, this.pt), d.y));
    }
    return v * v;
  }
  fan() { return this.tower.wind(Math.floor(this.y / FL)) && !this.lift ? 1 : 0; }
  private dronesNear() {
    const out: Drone[] = [];
    const f0 = Math.floor((this.cam - 40) / FL);
    const f1 = Math.floor((this.cam + this.vh + 40) / FL);
    for (let f = f0; f <= f1; f++) { const d = this.tower.drone(f); if (d) out.push(d); }
    return out;
  }

  private wallHit(away: number) {
    const sp = Math.abs(this.vx);
    this.vx = away * sp * WALL_KEEP;
    this.wallT = this.t;
    this.face = away;
    if (sp > 220) {
      this.events.push({ type: 'wall' });
      this.burst(away > 0 ? INNER_L : INNER_R, this.y + 30, '#FFFFFF', 6);
    }
  }

  private landCheck(py: number, jumpX: number) {
    for (const p of this.near(this.y - 10, py + 10)) {
      if (!(py >= p.y - 0.01 && this.y <= p.y)) continue;
      const g_ = this.geo(p), x = g_[0], w = g_[1];
      // the feet must be over the wood (not the middle of the picture): at least 2 units of foot on the plank
      const [fl, fr] = this.face >= 0 ? [this.x + this.feet[0], this.x + this.feet[1]] : [this.x - this.feet[1], this.x - this.feet[0]];
      if (Math.min(fr, x + w) - Math.max(fl, x) < 2) continue;
      if (p.kind === 'break' && !this.powerIs('visor')) {
        if (p.gone < 0) { p.gone = this.t; this.events.push({ type: 'break' }); this.burst(x + w / 2, p.y, '#C98E57', 14); }
        continue;
      }
      if (!this.landable(p)) continue;
      this.y = p.y;
      let v = (JUMP + JUMP_RUN * Math.abs(this.vx)) * jumpX;
      if (p.kind === 'spring' || p.kind === 'mate') { v = SPRING_JUMP * jumpX; this.events.push({ type: 'spring' }); }
      else if (this.springLeft > 0) { this.springLeft -= 1; v = Math.max(v * BOOTS_X, SPRING_JUMP * 0.9 * jumpX); this.events.push({ type: 'spring' }); }
      if (p.kind === 'once' && !this.powerIs('visor')) { p.gone = this.t; this.burst(x + w / 2, p.y, '#FFFFFF', 8); }
      // the feet stay on the plank for a moment (the squash), then launch
      this.vy = 0;
      this.holdV = v;
      this.holdY = p.y;
      this.holdUntil = this.t + LAND_HOLD;
      this.landedAt = this.t;
      // landing dust puffs out sideways from the feet (not on top of them, so the touch stays visible)
      if (!this.headless) for (const sd of [-1, 1]) {
        const fx = this.x + sd * (Math.abs(sd < 0 ? this.feet[0] : this.feet[1]) + 3);
        this.parts.push({ x: fx, y: p.y + 2, vx: sd * (90 + this.rand() * 60), vy: 40 + this.rand() * 40, r: 2.5 + this.rand() * 1.5, life: 0.3, age: 0, c: '#FFFFFF' });
      }
      this.events.push({ type: 'land', floor: p.floor, kind: p.kind });
      const f = Math.round(p.y / FL);
      const gained = f - this.lastFloor;
      if (gained >= COMBO_MIN) {
        this.combo += 1;
        this.comboFloors += gained;
        this.comboT = this.t;
        this.addMeter(gained - 1);
        if (this.combo >= 2) this.events.push({ type: 'combo', n: this.combo, floors: this.comboFloors });
      } else if (this.combo && gained >= 0) this.endCombo();
      this.lastFloor = Math.max(this.lastFloor, f);
      this.reachFloor(f);
      return;
    }
  }

  /** the feet leave the plank: a bounce that will climb BIG_JUMP_FLOORS or more spins once on the way up */
  private launch(g: number) {
    const v = this.vy;
    if (v <= 0) return;
    const up = (v * v) / (2 * g);
    if (Math.floor((this.y + up) / FL) - Math.floor(this.y / FL + 0.01) >= BIG_JUMP_FLOORS) {
      const rise = v / g;
      this.spin = 1;
      this.spinRate = 1 / Math.max(0.35, rise * 0.9);
      this.bigUntil = this.t + rise;
    }
  }

  private endCombo() {
    if (this.combo >= 2) this.events.push({ type: 'comboEnd', n: this.combo, floors: this.comboFloors });
    this.combo = 0;
    this.comboFloors = 0;
  }

  addMeter(v: number) {
    if (this.powerLive) return;
    const was = this.meter;
    this.meter = Math.min(METER_FULL, this.meter + v * this.meterRate);
    if (this.meter !== was) this.events.push({ type: 'meter', v: this.meter / METER_FULL });
  }

  private reachFloor(f: number) {
    if (f > this.best) {
      const crossed = Math.floor(f / THEME_EVERY) > Math.floor(this.best / THEME_EVERY);
      this.best = f;
      this.events.push({ type: 'floor', best: f });
      // the only text on the field: a floor milestone (a new theme starts there), in the middle of the screen
      if (crossed) this.pop('skyFloor', 195, 0, 'gold', true, Math.floor(f / THEME_EVERY) * THEME_EVERY);
      if (Math.floor(f / 50) > Math.floor(this.lastMark / 50)) this.events.push({ type: 'mark', theme: crossed });
      this.lastMark = f;
      if (!this.goalHit && f >= this.goal) { this.goalHit = true; this.events.push({ type: 'goal' }); }
    }
    if (this.lift) this.lastFloor = Math.max(this.lastFloor, f);
  }

  /** a fall: back 5 floors onto a rescue pad (hearts are the caller's) */
  fall() {
    this.events.push({ type: 'fall' });
    this.endCombo();
    const f = Math.max(0, this.best - FALL_BACK);
    const y = f * FL;
    // the tower above the pad is whole again (used-up and broken platforms come back)
    for (let i = f; i <= this.best + 8; i++) for (const p of this.tower.floor(i)) p.gone = -1;
    this.extras.push({ id: this.tower.newId(), floor: f, x0: INNER_L, w: INNER_R - INNER_L, y, kind: 'pad', amp: 0, spd: 0, ph: 0, gone: -1, until: this.t + 3 });
    this.x = 195;
    this.y = y + 2;
    this.vy = JUMP;
    this.vx = 0;
    this.lift = null;
    this.meteors = [];
    this.meteorNext = this.t + 3;
    this.lastFloor = f;
    this.cam = y - this.vh * 0.2;
    this.safeUntil = this.t + SAFE_S;
    this.knockUntil = 0;
  }

  // ---------- pictures ----------
  pop(key: string, x: number, y: number, tone: Tone, big?: boolean, n?: number) { if (!this.headless) this.events.push({ type: 'pop', key, x, y, tone, big, n: n ?? (key === 'skyCombo' ? this.combo : undefined) }); }
  burst(x: number, y: number, c: string, n: number) {
    if (this.headless) return;
    for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: (this.rand() - 0.5) * 320, vy: this.rand() * 260, r: 2.5 + this.rand() * 3.5, life: 0.45 + this.rand() * 0.25, age: 0, c });
  }
  private trail(kind: PowerId | 'jetpack') {
    const c = TRAIL[kind] ?? '#FFFFFF';
    this.parts.push({ x: this.x + (this.rand() - 0.5) * 24, y: this.y + 4, vx: (this.rand() - 0.5) * 80, vy: -120 - this.rand() * 120, r: 3 + this.rand() * 4, life: 0.5, age: 0, c });
  }

  drain() { const e = this.events; this.events = []; return e; }
  private seenKinds = new Set<string>();
  private see(what: Seen) { if (!this.seenKinds.has(what)) { this.seenKinds.add(what); this.events.push({ type: 'seen', what }); } }

  /**
   * The numbers the renderer reads this frame (pack.ts), with speeds; `t0` = the UI clock time the state stands at.
   * Also keeps each platform in its own slot (looks change only when a new platform takes a slot: `dirty`).
   */
  private snapBuf: Plat[] = [];
  private snapIds = new Set<number>();
  snap(t0: number): number[] {
    const lo = this.cam - 50;
    const hi = this.cam + this.vh + 80;
    const all = this.near(lo, hi);
    const list = this.snapBuf;
    list.length = 0;
    for (let i = 0; i < all.length; i++) { const p = all[i]; if (p.y >= lo && p.y <= hi && !(p.gone >= 0 && this.t - p.gone > 0.8)) list.push(p); }
    // keep slots stable: free the ones that left
    const ids = this.snapIds;
    ids.clear();
    for (let i = 0; i < list.length; i++) ids.add(list[i].id);
    for (let s = 0; s < this.slotPlat.length; s++) { const q = this.slotPlat[s]; if (q && !ids.has(q.id)) { this.slotOf.delete(q.id); this.slotPlat[s] = null; } }
    for (const p of list) {
      if (this.slotOf.has(p.id)) continue;
      const s = this.slotPlat.indexOf(null);
      if (s < 0) break;
      this.slotOf.set(p.id, s);
      this.slotPlat[s] = p;
      const look = p.kind === 'number' ? `number:${p.floor}` : p.kind === 'break' ? `break:${Math.round(p.w)}:${p.id % 97}` : p.kind;
      if (this.looks[s] !== look) { this.looks[s] = look; this.dirty = true; }
    }
    // new kinds coming into view (well inside the screen, so the tip shows what you can see)
    const inView = (y: number) => y > this.cam + 30 && y < this.cam + this.vh * 0.85;
    for (const p of list) if ((p.kind === 'spring' || p.kind === 'break' || p.kind === 'once' || p.kind === 'move') && inView(p.y)) this.see(p.kind);
    if (!this.seenKinds.has('gap')) for (let f = Math.ceil((this.cam + 30) / FL); f * FL < this.cam + this.vh * 0.85; f++) if (this.tower.isGap(f)) { this.see('gap'); break; }
    const o = this.pack;
    resetPack(o);
    const frozen = this.powerIs('timefreeze');
    const visor = this.powerIs('visor');
    const taping = this.hexIs('cautionTape');
    for (let s = 0; s < NPL; s++) {
      const p = this.slotPlat[s];
      if (!p) continue;
      const g_ = this.geo(p), x = g_[0], w = g_[1];
      const j = PL0 + s * PL;
      const gone = p.gone >= 0 ? this.t - p.gone : -1;
      const fade = p.until !== undefined ? clamp((p.until - this.t) / 0.5, 0, 1) : 1;
      o[j] = x;
      o[j + 1] = frozen ? 0 : (this.geo(p, this.pt + 0.01)[0] - x) / 0.01;
      o[j + 2] = p.y;
      o[j + 3] = w;
      o[j + 4] = (gone >= 0 ? Math.max(0, 1 - gone * 1.4) : 1) * this.shown(p) * fade;
      o[j + 5] = gone >= 0 && p.kind === 'break' ? 500 * gone * gone : 0;
      o[j + 6] = (taping && this.taped.has(p.id) ? F_TAPE : 0) + (p.kind === 'spring' || p.kind === 'mate' ? F_SPRING : 0) + (this.landable(p) ? F_LAND : 0) + (visor && (p.kind === 'break' || p.kind === 'once') ? F_VISOR : 0);
      o[j + 7] = s;
    }
    // drones
    const ds = this.dronesNear();
    if (ds.some((d) => d.dead < 0 && inView(d.y))) this.see('drone');
    for (let s = 0; s < ND; s++) {
      const d = ds[s];
      if (!d) continue;
      const j = DR0 + s * DR;
      const dead = d.dead >= 0 ? this.t - d.dead : -1;
      const dx = droneX(d, this.pt);
      o[j] = dx;
      o[j + 1] = d.y + Math.sin(this.t * 5 + d.id) * 4 - (dead > 0 ? 300 * dead * dead : 0);
      o[j + 2] = dead >= 0 ? Math.max(0, 1 - dead * 1.6) : 1;
      o[j + 3] = frozen || dead >= 0 ? 0 : (droneX(d, this.pt + 0.01) - dx) / 0.01;
    }
    // Free play's new things
    const f0 = Math.floor(lo / FL), f1 = Math.floor(hi / FL);
    let ri = 0, li = 0;
    for (let fl = f0; fl <= f1; fl++) {
      const rg: Ring | undefined = this.tower.ring(fl);
      if (rg && ri < NRI) {
        const used = rg.used >= 0 ? this.t - rg.used : -1;
        if (used < 0.5) {
          const j = RI0 + ri++ * RI;
          o[j] = rg.x; o[j + 1] = rg.y; o[j + 2] = used >= 0 ? 1 - used * 2 : 1; o[j + 3] = used >= 0 ? used * 2 : 0;
          if (used < 0 && inView(rg.y)) this.see('ring');
        }
      }
      const lz: Laser | undefined = this.tower.laser(fl);
      if (lz && li < NLA) {
        const j = LA0 + li++ * LA;
        const q = (((this.pt + lz.ph) % lz.T) + lz.T) % lz.T;
        const on = q < LASER_ON;
        o[j] = lz.x0; o[j + 1] = lz.x1; o[j + 2] = lz.y; o[j + 3] = on ? 1 : 0; o[j + 4] = q > lz.T - 0.5 ? (q - (lz.T - 0.5)) / 0.5 : 0;
        if (inView(lz.y)) {
          this.see('laser');
          if (on && !lz.on) this.events.push({ type: 'laserOn', vol: this.nearVol((lz.x0 + lz.x1) / 2, lz.y) });
        }
        lz.on = on;
      }
    }
    const wn = this.tower.wind(Math.floor((this.cam + this.vh * 0.5) / FL)) ?? this.tower.wind(Math.floor(this.y / FL));
    if (wn) { o[WI0] = wn.f0 * FL; o[WI0 + 1] = (wn.f1 + 1) * FL; o[WI0 + 2] = wn.dir; if (inView(wn.f0 * FL) || inView(this.y)) this.see('wind'); }
    for (let i = 0; i < NME && i < this.meteors.length; i++) {
      const m = this.meteors[i];
      const j = ME0 + i * ME;
      o[j] = m.x; o[j + 1] = m.y; o[j + 2] = this.t < m.fallAt ? 0 : METEOR_VY; o[j + 3] = this.t < m.fallAt ? (m.fallAt - this.t) / METEOR_WARN : 0; o[j + 4] = 1;
      this.see('meteor');
    }
    const bs = this.bolts.slice(-NBO);
    for (let i = 0; i < bs.length; i++) { const j = BO0 + i * BO; o[j] = bs[i].x; o[j + 1] = bs[i].y; o[j + 2] = 1; }
    for (let i = 0; i < this.parts.length && i < NPA; i++) {
      const p = this.parts[i];
      const j = PA0 + i * PA;
      o[j] = p.x; o[j + 1] = p.y; o[j + 2] = p.vx; o[j + 3] = p.vy; o[j + 4] = p.r; o[j + 5] = p.age; o[j + 6] = p.life;
      o[j + 7] = Math.max(0, PCOL.indexOf(p.c)) + (p.star ? STAR : 0);
    }
    // the character: squash right after landing, stretch when rising fast, spin on a long combo bounce
    const since = this.t - this.landedAt;
    const sq = since < 0.12 ? 0.22 * (1 - since / 0.12) : 0;
    // riding the rocket (or any lift) keeps the true shape: the stretch made the character look thin (Yazan 2026-12-06)
    const st = this.lift ? 0 : clamp(this.vy / 9000, -0.08, 0.14);
    const held = this.t < this.holdUntil && this.vy === 0;
    o[SK.T0] = t0;
    o[SK.CAM] = this.cam;
    o[SK.CAMV] = this.camRate;
    o[SK.VH] = this.vh;
    o[SK.X] = this.x;
    o[SK.Y] = this.y;
    o[SK.VX] = this.vx;
    o[SK.VY] = held ? 0 : this.vy;
    o[SK.G] = held || this.lift ? 0 : this.gravity();
    o[SK.SX] = 1 + sq * 0.8 - st * 0.5;
    o[SK.SY] = 1 - sq + st;
    o[SK.FACE] = this.face;
    o[SK.ROT] = this.spin > 0 ? (1 - this.spin) * Math.PI * 2 * this.face : 0;
    o[SK.BLINK] = this.t < this.safeUntil ? (Math.floor(this.t * 12) % 2 ? 0.35 : 1) : 1;
    o[SK.DIZZY] = this.t < this.stunUntil || this.t < this.knockUntil ? 1 : 0;
    o[SK.PW] = this.powerLive ? POWER_IDS.indexOf(this.power) + 1 : 0;
    o[SK.PWQ] = this.powerLive ? clamp((this.t - this.powerOn) / Math.max(0.3, POWER_S[this.power] || 0.6), 0, 1) : 0;
    o[SK.JET] = this.lift?.kind === 'jetpack' ? 1 : 0;
    o[SK.SHIELD] = this.shield ? 1 : 0;
    o[SK.BOOTS] = this.springLeft;
    o[SK.T] = this.t;
    o[SK.DANGER] = this.t > 3 ? 1 : 0;
    o[SK.FROZEN] = frozen ? 1 : 0;
    return o;
  }
}
