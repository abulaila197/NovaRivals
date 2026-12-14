import type { EffectId } from '@/features/rivals/effects';
import { scheduleOnUI } from 'react-native-worklets';
import { Engine, type EngineEvent, type EngineOpts, type PowerId } from './engine';

/**
 * Sky Tower's rules on the UI thread (Yazan 2026-12-13: frames came unevenly on a 120 Hz phone because the rules ran on
 * the app thread and the screen waited for them). The Engine (a worklet class) is made and kept on the UI thread; the
 * Skia frame steps it and draws it in the same frame (Canvas.tsx). The app thread holds this host: it sends commands
 * (helpers, power, effects) and keeps a mirror of the few numbers the screens read (floor, time, speed...), updated
 * with every batch of events and about 15 times a second.
 */
export type SkySpec = { seed: number; opts: EngineOpts; D0?: number; power?: PowerId; meterRate?: number; noRise?: boolean; autopilot?: boolean };
export type SkyMirror = {
  best: number; t: number; x: number; y: number; vx: number; cam: number; dragging: boolean; meter: number; meterFull: boolean;
  lift: boolean; shield: boolean; hex: boolean; powerLive: boolean; goalHit: boolean;
  /** living sounds: the nearest drone's hum and the wind's fan (0..1) */
  hum: number; fan: number;
};
/** what the screens may change on the rules from the app thread */
export type SkyCmd =
  | { c: 'boots' } | { c: 'jetpack' } | { c: 'shield' } | { c: 'power' } | { c: 'mate' } | { c: 'fall' }
  | { c: 'hexOn'; id: EffectId; s: number } | { c: 'hexOff' }
  | { c: 'set'; patch: Partial<Pick<Engine, 'noRise' | 'autopilot' | 'input' | 'riseX' | 'meter' | 'feet' | 'vh'>> }
  | { c: 'drag'; dx: number }
  | { c: 'placeAt'; f: number }
  /** screenshot builds only: run a worklet on the engine */
  | { c: 'exec'; f: (e: Engine) => void };

const START: SkyMirror = { best: 0, t: 0, x: 195, y: 0, vx: 0, cam: 0, dragging: false, meter: 0, meterFull: false, lift: false, shield: false, hex: false, powerLive: false, goalHit: false, hum: 0, fan: 0 };
let nextId = 1;

/** the UI thread's engines, by host id */
function reg(): Record<number, Engine> {
  'worklet';
  const g = globalThis as unknown as { __skyEngines?: Record<number, Engine> };
  if (!g.__skyEngines) g.__skyEngines = {};
  return g.__skyEngines;
}
/** the engine of a host on the UI thread (null before it is made or after it is gone) */
export function skyEngine(id: number): Engine | null {
  'worklet';
  return reg()[id] ?? null;
}
export function make(id: number, s: SkySpec, vh: number) {
  'worklet';
  const e = new Engine(s.seed, s.opts, s.D0 ?? 0);
  if (s.power) e.power = s.power;
  if (s.meterRate) e.meterRate = s.meterRate;
  e.noRise = !!s.noRise;
  e.autopilot = !!s.autopilot;
  e.resize(vh);
  reg()[id] = e;
}
export function drop(id: number) {
  'worklet';
  delete reg()[id];
}
export function apply(id: number, cmd: SkyCmd) {
  'worklet';
  const e = reg()[id];
  if (!e) return;
  switch (cmd.c) {
    case 'boots': e.springBoots(); break;
    case 'jetpack': e.jetpack(); break;
    case 'shield': e.shieldOn(); break;
    case 'power': e.firePower(); break;
    case 'mate': e.mateSpring(); break;
    case 'fall': e.fall(); break;
    case 'hexOn': e.hexOn(cmd.id, cmd.s); break;
    case 'hexOff': e.hexOff(); break;
    case 'drag': e.dragDx += cmd.dx; e.dragging = true; break;
    case 'placeAt': e.placeAt(cmd.f); break;
    case 'exec': cmd.f(e); break;
    case 'set': {
      const p = cmd.patch;
      if (p.noRise !== undefined) e.noRise = p.noRise;
      if (p.autopilot !== undefined) e.autopilot = p.autopilot;
      if (p.input !== undefined) e.input = p.input;
      if (p.riseX !== undefined) e.riseX = p.riseX;
      if (p.meter !== undefined) e.meter = p.meter;
      if (p.feet !== undefined) e.feet = p.feet;
      if (p.vh !== undefined) e.resize(p.vh);
      break;
    }
  }
}
/** the numbers the app thread mirrors */
export function mirrorOf(e: Engine): SkyMirror {
  'worklet';
  return {
    best: e.best, t: e.t, x: e.x, y: e.y, vx: e.vx, cam: e.cam, dragging: e.dragging, meter: e.meter, meterFull: e.meterFull,
    lift: !!e.lift, shield: e.shield, hex: !!e.hex, powerLive: e.powerLive, goalHit: e.goalHit,
    hum: e.hum(), fan: e.fan(),
  };
}

export class SkyHost {
  readonly id = nextId++;
  m: SkyMirror = { ...START };
  private made = false;
  /** a helper or power just asked for stays on in the mirror until the UI thread has surely seen the command */
  private hold = { lift: 0, shield: 0, power: 0 };
  constructor(readonly spec: SkySpec) {}
  get seed() { return this.spec.seed; }
  get best() { return this.m.best; }
  get t() { return this.m.t; }
  get vx() { return this.m.vx; }
  get dragging() { return this.m.dragging; }
  get meterFull() { return this.m.meterFull; }
  get hex() { return this.m.hex; }

  /** makes the engine on the UI thread (the field does this once it knows the view height) */
  start(vh: number) {
    if (this.made) return;
    this.made = true;
    scheduleOnUI(make, this.id, this.spec, vh);
  }
  stop() {
    if (!this.made) return;
    this.made = false;
    scheduleOnUI(drop, this.id);
  }
  send(cmd: SkyCmd) { scheduleOnUI(apply, this.id, cmd); }
  /** screenshot builds only: run a worklet on the engine on the UI thread */
  exec(f: (e: Engine) => void) { this.send({ c: 'exec', f }); }
  /** a new mirror from the UI thread, then the events that came with it */
  take(m: SkyMirror, ev: EngineEvent[]) {
    const now = Date.now();
    if (now < this.hold.lift) m.lift = true;
    if (now < this.hold.shield) m.shield = true;
    if (now < this.hold.power) { m.powerLive = true; m.meterFull = false; }
    this.m = m;
    return ev;
  }

  // helpers and power: answered at once from the mirror (the UI thread does the same check again)
  springBoots() { this.send({ c: 'boots' }); }
  jetpack() { if (this.m.lift) return false; this.m.lift = true; this.hold.lift = Date.now() + 250; this.send({ c: 'jetpack' }); return true; }
  shieldOn() { if (this.m.shield) return false; this.m.shield = true; this.hold.shield = Date.now() + 250; this.send({ c: 'shield' }); return true; }
  firePower() {
    if (!this.m.meterFull || this.m.powerLive || this.m.hex) return false;
    this.m.meterFull = false;
    this.m.powerLive = true;
    this.hold.power = Date.now() + 250;
    this.send({ c: 'power' });
    return true;
  }
  mateSpring() { this.send({ c: 'mate' }); }
  hexOn(id: EffectId, s: number) { this.m.hex = true; this.send({ c: 'hexOn', id, s }); }
  hexOff() { this.m.hex = false; this.send({ c: 'hexOff' }); }
  set(patch: Extract<SkyCmd, { c: 'set' }>['patch']) { this.send({ c: 'set', patch }); }
}
