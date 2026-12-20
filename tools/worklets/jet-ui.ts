import { Engine } from '@/features/jet/engine';
import { apply, drop, make, mirrorOf, jetEngine, type JetCmd } from '@/features/jet/host';

/** the Jet Hop rules as the UI thread runs them: a free flight on autopilot with every helper and effect, a match, How to play */
export function jetUiRun(seconds: number) {
  'worklet';
  const e = new Engine(42, { kind: 'free' });
  e.autopilot = true;
  e.resize(560);
  let events = 0;
  const effects = ['boltRain', 'cautionTape', 'disco', 'clawSlash', 'starryNight', 'pixelate', 'underwater', 'featherStorm', 'groundPound', 'visorFog', 'freeze', 'mindBlur', 'static', 'snowDrift', 'blackout'];
  for (let i = 0; i < seconds * 120 && !e.dead; i++) {
    e.step(1 / 120, true);
    events += e.drain().length;
    if (i % 600 === 100) e.hexOn(effects[(i / 600) % effects.length | 0] as never, 3);
    if (i % 600 === 500) e.hexOff();
    if (i % 1200 === 50) { e.shieldOn(); e.magnetOn(); e.slowOn(); }
  }
  const m = new Engine(7, { kind: 'match', start: 60, goal: 40 });
  m.autopilot = true; m.resize(560);
  for (let i = 0; i < 120 * 90 && !m.goalHit; i++) { m.step(1 / 120, true); m.drain(); }
  const tut = new Engine(7, { kind: 'tutorial' });
  tut.waiting = true; tut.resize(560);
  for (let i = 0; i < 600; i++) { if (i === 100) tut.tap(); tut.step(1 / 120, true); tut.drain(); }
  return { best: e.best, events, matchGoal: m.goalHit, matchT: Math.round(m.t), tutBest: tut.best };
}

/** the host path as the game screens use it */
export function jetHostRun(seconds: number) {
  'worklet';
  make(901, { seed: 42, opts: { kind: 'free' }, autopilot: true }, 560);
  const cmds: JetCmd[] = [{ c: 'shield' }, { c: 'magnet' }, { c: 'slow' }, { c: 'tap' }, { c: 'hexOn', id: 'featherStorm', s: 3 }, { c: 'hexOff' }, { c: 'set', patch: { vw: 600, autopilot: true } }, { c: 'exec', f: (x) => { 'worklet'; x.shieldOn(); } }];
  let events = 0;
  for (let i = 0; i < seconds * 60; i++) {
    const e = jetEngine(901);
    if (!e) break;
    e.step(1 / 60, true);
    if (i % 30 === 0) apply(901, cmds[(i / 30) % cmds.length | 0]);
    const m = mirrorOf(e);
    events += e.drain().length + (m.dead ? 0 : 0);
  }
  const best = jetEngine(901)?.best ?? -1;
  drop(901);
  return { best, events };
}

/** Free play's ad continue: crash, revive (hover in front of the last gate until the tap), fly on */
export function jetReviveRun() {
  'worklet';
  make(902, { seed: 5, opts: { kind: 'free' }, autopilot: true }, 560);
  const e = jetEngine(902)!;
  for (let i = 0; i < 120 * 20; i++) { e.step(1 / 120, true); e.drain(); }
  e.autopilot = false;
  for (let i = 0; i < 120 * 10 && !e.dead; i++) { e.step(1 / 120, true); e.drain(); }
  const deadAt = e.best;
  const wasDead = e.dead;
  apply(902, { c: 'revive' });
  const d0 = e.dist;
  for (let i = 0; i < 240; i++) { e.step(1 / 120, true); e.drain(); }
  const heldStill = e.dist === d0 && e.waiting && !e.dead;
  apply(902, { c: 'tap' });
  e.autopilot = true;
  for (let i = 0; i < 120 * 15 && !e.dead; i++) { e.step(1 / 120, true); e.drain(); }
  const out = { wasDead, deadAt, heldStill, after: e.best, dead: e.dead };
  drop(902);
  return out;
}
