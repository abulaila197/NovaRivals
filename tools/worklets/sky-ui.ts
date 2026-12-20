import { Engine } from '@/features/sky/engine';
import { LA0, ME0, RI0, WI0 } from '@/features/sky/pack';
import { apply, drop, make, mirrorOf, skyEngine, type SkyCmd } from '@/features/sky/host';
import { parseLook } from '@/features/sky/Canvas';

/** the Sky Tower rules as the UI thread runs them: a free climb on autopilot, every helper, power and effect */
export function skyUiRun(seconds: number) {
  'worklet';
  const e = new Engine(42, { kind: 'free' });
  e.autopilot = true;
  e.resize(760);
  let events = 0;
  const effects = ['boltRain', 'cautionTape', 'disco', 'clawSlash', 'starryNight', 'pixelate', 'underwater', 'featherStorm', 'groundPound', 'visorFog', 'freeze', 'mindBlur', 'static', 'snowDrift', 'blackout'];
  const powers = ['visor', 'zap', 'bubble', 'bridge', 'gear', 'claw', 'wall', 'zerog', 'tailwind', 'rocket', 'auto', 'warp', 'timefreeze', 'stairs', 'wings'];
  for (let i = 0; i < seconds * 120; i++) {
    e.step(1 / 120, true);
    if (i % 2 === 0) { e.snap(i / 120); events += e.drain().length; }
    if (i % 600 === 100) e.hexOn(effects[(i / 600) % effects.length | 0] as never, 3);
    if (i % 600 === 500) e.hexOff();
    if (i % 900 === 300) { e.power = powers[(i / 900) % powers.length | 0] as never; e.meter = 999; e.firePower(); }
    if (i % 1200 === 50) { e.springBoots(); e.jetpack(); e.shieldOn(); e.mateSpring(); }
    if (i % 3000 === 2999) e.fall();
  }
  const m = new Engine(7, { kind: 'match', n: 5, goal: 110 }, 0.5);
  m.autopilot = true; m.resize(760);
  for (let i = 0; i < 120 * 60 && !m.goalHit; i++) { m.step(1 / 120, true); if (i % 2) m.snap(0); m.drain(); }
  const tut = new Engine(7, { kind: 'tutorial' });
  tut.noRise = true; tut.resize(760); tut.dragging = true; tut.dragDx = 30;
  for (let i = 0; i < 600; i++) { tut.step(1 / 120, true); tut.snap(0); tut.drain(); }
  return { best: e.best, events, matchGoal: m.goalHit, matchT: Math.round(m.t), tutBest: tut.best };
}

/** the host path as the game screens use it: made by id, driven by commands, stepped and read the way the frame does */
export function skyHostRun(seconds: number) {
  'worklet';
  make(901, { seed: 42, opts: { kind: 'free' }, power: 'rocket', meterRate: 1.2, autopilot: true }, 760);
  let events = 0;
  let clock = 0;
  let looks = 0;
  const cmds: SkyCmd[] = [{ c: 'boots' }, { c: 'jetpack' }, { c: 'shield' }, { c: 'mate' }, { c: 'hexOn', id: 'freeze', s: 2 }, { c: 'hexOff' }, { c: 'set', patch: { meter: 999, feet: [-10, 10], vh: 700 } }, { c: 'power' }, { c: 'drag', dx: 12 }, { c: 'exec', f: (e) => { 'worklet'; e.riseX = 1; } }];
  for (let i = 0; i < seconds * 120; i++) {
    const e = skyEngine(901)!;
    clock += 1 / 120;
    e.step(1 / 120, true);
    const P = e.snap(clock - e.acc);
    if (e.dirty) { e.dirty = false; for (let s = 0; s < e.looks.length; s++) if (parseLook(e.looks[s])) looks++; }
    if (e.events.length || clock - e.mirAt > 0.066) { e.mirAt = clock; const m = mirrorOf(e); events += e.drain().length + (m.best >= 0 ? 0 : 1) + (P.length ? 0 : 1); }
    if (i % 240 === 0) apply(901, cmds[(i / 240) % cmds.length]);
  }
  const best = skyEngine(901)!.best;
  drop(901);
  return { best, events, looks, gone: skyEngine(901) === null };
}

/** Free play's new things (2026-12-13): a climb from floor `from` on autopilot; counts rings, zaps, meteors and what the renderer got */
export function skyNewRun(from: number, seconds: number) {
  'worklet';
  const e = new Engine(42, { kind: 'free' });
  e.autopilot = true;
  e.resize(760);
  e.placeAt(from);
  e.best = from;
  const n: Record<string, number> = {};
  let rings = 0, lasers = 0, wind = 0, meteors = 0;
  for (let i = 0; i < seconds * 120; i++) {
    e.step(1 / 120, true);
    if (i % 2 === 0) {
      const o = e.snap(i / 120);
      for (let s = 0; s < 4; s++) if (o[RI0 + s * 4 + 2] > 0) rings++;
      for (let s = 0; s < 3; s++) if (o[LA0 + s * 5 + 1] > 0) lasers++;
      if (o[WI0 + 2]) wind++;
      for (let s = 0; s < 3; s++) if (o[ME0 + s * 5 + 4]) meteors++;
      for (const ev of e.drain()) { const k = ev.type === 'seen' ? `seen:${ev.what}` : ev.type; n[k] = (n[k] ?? 0) + 1; }
    }
  }
  return { best: e.best, rings, lasers, wind, meteors, ring: n.ring ?? 0, zap: n.zap ?? 0, meteor: n.meteor ?? 0, fall: n.fall ?? 0, seen: Object.keys(n).filter((k) => k.startsWith('seen:')).join(',') };
}
