import { scheduleOnUI } from 'react-native-worklets';
import type { Blade } from './blades';
import { Engine } from './engine';
import { Script, type ScriptMode, type Throw } from './script';

/**
 * Meteor Slash's rules on the UI thread (Yazan 2026-12-13: frames came unevenly on a 120 Hz phone because the rules ran
 * on the app thread). The Engine and its Script (worklet classes) are made and kept on the UI thread: the Skia frame
 * steps them and draws them in the same frame, and the swipe cuts there straight from the finger (Field.tsx,
 * Canvas.tsx). The app thread holds this host: it sends commands (helpers, the teammate, the match clock, effects) and
 * keeps a mirror of the few numbers the screens read, updated with every batch of events and about 15 times a second.
 */
export type SlashSpec = {
  seed: number; mode: ScriptMode;
  /** the engine's own seed (sparks, bits, crits) */
  eseed?: number;
  /** a clock of this many seconds from the start (Infinity = none) */
  secs?: number;
  /** hearts: the full 3, or Infinity (How to play) */
  hearts?: boolean | number;
  /** no meteors from the script (How to play throws its own) */
  hold?: boolean;
};
export type SlashMirror = { score: number; hearts: number | null; rt: number; timeLeft: number; shield: boolean; hex: boolean; bodies: number; blastable: number };
export type SlashCmd =
  | { c: 'slow' } | { c: 'blast' } | { c: 'shield' } | { c: 'mate'; left: boolean } | { c: 'clock'; secs: number }
  | { c: 'hexOn'; id: string; s: number; cx: number; cy: number } | { c: 'hexOff' }
  | { c: 'size'; W: number; H: number; k: number } | { c: 'blade'; b: Blade }
  /** How to play: a meteor thrown now */
  | { c: 'launch'; th: Throw }
  /** screenshot builds only: run a worklet on the engine */
  | { c: 'exec'; f: (e: Engine) => void };

const START: SlashMirror = { score: 0, hearts: null, rt: 0, timeLeft: Infinity, shield: false, hex: false, bodies: 0, blastable: 0 };
let nextId = 1;

function reg(): Record<number, Engine> {
  'worklet';
  const g = globalThis as unknown as { __slashEngines?: Record<number, Engine> };
  if (!g.__slashEngines) g.__slashEngines = {};
  return g.__slashEngines;
}
/** the engine of a host on the UI thread (null before it is made or after it is gone) */
export function slashEngine(id: number): Engine | null {
  'worklet';
  return reg()[id] ?? null;
}
export function make(id: number, s: SlashSpec, W: number, H: number, k: number, blade: Blade) {
  'worklet';
  const e = new Engine(new Script(s.seed, s.mode), W, H, k, s.eseed ?? s.seed);
  e.blade = blade;
  if (s.secs !== undefined && s.secs < Infinity) e.setClock(s.secs);
  if (s.hearts === true) e.useHearts();
  else if (typeof s.hearts === 'number') e.useHearts(s.hearts);
  e.hold = !!s.hold;
  reg()[id] = e;
}
export function drop(id: number) {
  'worklet';
  delete reg()[id];
}
export function apply(id: number, cmd: SlashCmd) {
  'worklet';
  const e = reg()[id];
  if (!e) return;
  switch (cmd.c) {
    case 'slow': e.slowMo(); break;
    case 'blast': e.blast(); break;
    case 'shield': e.shieldOn(); break;
    case 'mate': e.mateShot(cmd.left); break;
    case 'clock': e.setClock(cmd.secs); break;
    case 'hexOn': e.hexOn(cmd.id, cmd.s, cmd.cx, cmd.cy); break;
    case 'hexOff': e.hexOff(); break;
    case 'size': e.resize(cmd.W, cmd.H, cmd.k); break;
    case 'blade': e.blade = cmd.b; break;
    case 'launch': cmd.th.t = e.rt; e.launch(cmd.th); break;
    case 'exec': cmd.f(e); break;
  }
}
/** the numbers the app thread mirrors */
export function mirrorOf(e: Engine): SlashMirror {
  'worklet';
  let blastable = 0;
  for (const b of e.bodies) if (b.kind !== 'mine' && b.kind !== 'core' && b.entered) blastable++;
  return { score: e.score, hearts: e.hearts, rt: e.rt, timeLeft: e.timeLeft, shield: e.shield, hex: !!e.hex, bodies: e.bodies.length, blastable };
}

export class SlashHost {
  readonly id = nextId++;
  m: SlashMirror = { ...START };
  private made = false;
  private shieldHold = 0;
  constructor(readonly spec: SlashSpec) {
    if (spec.secs !== undefined) this.m.timeLeft = spec.secs;
  }
  get seed() { return this.spec.seed; }
  get score() { return this.m.score; }
  get rt() { return this.m.rt; }
  get timeLeft() { return this.m.timeLeft; }
  get shield() { return this.m.shield; }
  get hex() { return this.m.hex; }

  /** makes the engine on the UI thread (the field does this once it knows its size) */
  start(W: number, H: number, k: number, blade: Blade) {
    if (this.made) return;
    this.made = true;
    scheduleOnUI(make, this.id, this.spec, W, H, k, blade);
  }
  stop() {
    if (!this.made) return;
    this.made = false;
    scheduleOnUI(drop, this.id);
  }
  send(cmd: SlashCmd) { scheduleOnUI(apply, this.id, cmd); }
  /** a new mirror from the UI thread */
  take(m: SlashMirror) {
    if (Date.now() < this.shieldHold) m.shield = true;
    this.m = m;
  }

  slowMo() { this.send({ c: 'slow' }); }
  /** false when there is nothing on screen to cut (the UI thread checks again) */
  blast() {
    if (this.m.blastable <= 0) return false;
    this.m.blastable = 0;
    this.send({ c: 'blast' });
    return true;
  }
  shieldOn() { this.m.shield = true; this.shieldHold = Date.now() + 250; this.send({ c: 'shield' }); }
  mateShot(left: boolean) { this.send({ c: 'mate', left }); }
  setClock(secs: number) { this.send({ c: 'clock', secs }); }
  launch(th: Throw) { this.m.bodies += 1; this.send({ c: 'launch', th }); }
  hexOn(id: string, s: number, cx: number, cy: number) { this.m.hex = true; this.send({ c: 'hexOn', id, s, cx, cy }); }
  hexOff() { this.m.hex = false; this.send({ c: 'hexOff' }); }
  /** screenshot builds only */
  exec(f: (e: Engine) => void) { this.send({ c: 'exec', f }); }
}
