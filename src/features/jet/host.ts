import type { EffectId } from '@/features/rivals/effects';
import { scheduleOnUI } from 'react-native-worklets';
import { Engine, type EngineOpts, type JetEvent } from './engine';

/**
 * Jet Hop's rules on the UI thread (like Sky Tower's host.ts): the Engine (a worklet class) is made and kept on the UI
 * thread; the Skia frame steps it and draws it in the same frame (Canvas.tsx). The app thread holds this host: it sends
 * commands (helpers, effects) and keeps a mirror of the few numbers the screens read.
 */
export type JetSpec = { seed: number; opts: EngineOpts; autopilot?: boolean; waiting?: boolean };
export type JetMirror = {
  best: number; t: number; dead: boolean; goalHit: boolean; shield: boolean; magnet: boolean; slow: boolean; hex: boolean;
  /** living sounds (engine.living): drone hum, bars whirr, fan (0..1) and where the whirr is in its loop (s) */
  hum: number; bars: number; fan: number; barsAt: number;
};
export type JetCmd =
  | { c: 'shield' } | { c: 'magnet' } | { c: 'slow' } | { c: 'tap' } | { c: 'revive' }
  | { c: 'hexOn'; id: EffectId; s: number } | { c: 'hexOff' }
  | { c: 'set'; patch: { autopilot?: boolean; waiting?: boolean; vw?: number } }
  /** screenshot builds only: run a worklet on the engine */
  | { c: 'exec'; f: (e: Engine) => void };

const START: JetMirror = { best: 0, t: 0, dead: false, goalHit: false, shield: false, magnet: false, slow: false, hex: false, hum: 0, bars: 0, fan: 0, barsAt: 0 };
let nextId = 1;

function reg(): Record<number, Engine> {
  'worklet';
  const g = globalThis as unknown as { __jetEngines?: Record<number, Engine> };
  if (!g.__jetEngines) g.__jetEngines = {};
  return g.__jetEngines;
}
export function jetEngine(id: number): Engine | null {
  'worklet';
  return reg()[id] ?? null;
}
export function make(id: number, s: JetSpec, vw: number) {
  'worklet';
  const e = new Engine(s.seed, s.opts);
  e.autopilot = !!s.autopilot;
  e.waiting = !!s.waiting;
  e.resize(vw);
  reg()[id] = e;
}
export function drop(id: number) {
  'worklet';
  delete reg()[id];
}
export function apply(id: number, cmd: JetCmd) {
  'worklet';
  const e = reg()[id];
  if (!e) return;
  switch (cmd.c) {
    case 'shield': e.shieldOn(); break;
    case 'magnet': e.magnetOn(); break;
    case 'slow': e.slowOn(); break;
    case 'tap': e.tap(); break;
    case 'revive': e.revive(); break;
    case 'hexOn': e.hexOn(cmd.id, cmd.s); break;
    case 'hexOff': e.hexOff(); break;
    case 'exec': cmd.f(e); break;
    case 'set': {
      const p = cmd.patch;
      if (p.autopilot !== undefined) e.autopilot = p.autopilot;
      if (p.waiting !== undefined) e.waiting = p.waiting;
      if (p.vw !== undefined) e.resize(p.vw);
      break;
    }
  }
}
export function mirrorOf(e: Engine): JetMirror {
  'worklet';
  const L = e.dead ? [0, 0, 0, 0] : e.living([0, 0, 0, 0]);
  return { best: e.best, t: e.t, dead: e.dead, goalHit: e.goalHit, shield: e.shield, magnet: e.magnet, slow: e.slow, hex: !!e.hex && !e.hex.ended, hum: L[0], bars: L[1], fan: L[2], barsAt: L[3] };
}

export class JetHost {
  readonly id = nextId++;
  m: JetMirror = { ...START };
  private made = false;
  private hold = { shield: 0, magnet: 0, slow: 0 };
  constructor(readonly spec: JetSpec) {}
  get seed() { return this.spec.seed; }
  get best() { return this.m.best; }
  get t() { return this.m.t; }
  get hex() { return this.m.hex; }

  start(vw: number) {
    if (this.made) return;
    this.made = true;
    scheduleOnUI(make, this.id, this.spec, vw);
  }
  stop() {
    if (!this.made) return;
    this.made = false;
    scheduleOnUI(drop, this.id);
  }
  send(cmd: JetCmd) { scheduleOnUI(apply, this.id, cmd); }
  exec(f: (e: Engine) => void) { this.send({ c: 'exec', f }); }
  take(m: JetMirror, ev: JetEvent[]) {
    const now = Date.now();
    if (now < this.hold.shield) m.shield = true;
    if (now < this.hold.magnet) m.magnet = true;
    if (now < this.hold.slow) m.slow = true;
    this.m = m;
    return ev;
  }
  shieldOn() { if (this.m.shield) return false; this.m.shield = true; this.hold.shield = Date.now() + 250; this.send({ c: 'shield' }); return true; }
  magnetOn() { if (this.m.magnet) return false; this.m.magnet = true; this.hold.magnet = Date.now() + 250; this.send({ c: 'magnet' }); return true; }
  slowOn() { if (this.m.slow) return false; this.m.slow = true; this.hold.slow = Date.now() + 250; this.send({ c: 'slow' }); return true; }
  /** Free play's ad continue (engine.revive) */
  revive() { this.m.dead = false; this.send({ c: 'revive' }); }
  hexOn(id: EffectId, s: number) { this.m.hex = true; this.send({ c: 'hexOn', id, s }); }
  hexOff() { this.m.hex = false; this.send({ c: 'hexOff' }); }
  set(patch: Extract<JetCmd, { c: 'set' }>['patch']) { this.send({ c: 'set', patch }); }
}
