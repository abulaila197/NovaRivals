import { Engine } from '@/features/slash/engine';
import { Script } from '@/features/slash/script';
import { bladeOf } from '@/features/slash/blades';
import { apply, drop, make, mirrorOf, slashEngine, type SlashCmd } from '@/features/slash/host';
import { applySlash, newSlashStore } from '@/features/slash/Canvas';

/** the Meteor Slash rules as the UI thread runs them: a free run with swipes through meteors, every helper and effect */
export function slashUiRun(seconds: number, blade: ReturnType<typeof bladeOf>) {
  'worklet';
  const e = new Engine(new Script(42, { kind: 'free' }), 400, 800, 1, 42);
  e.blade = blade;
  e.useHearts();
  e.setClock(seconds);
  let msgs = 0, events = 0, cuts = 0;
  const fx = ['visorFog', 'static', 'mindBlur', 'disco', 'cautionTape', 'pixelate'];
  for (let i = 0; i < seconds * 120; i++) {
    e.step(1 / 120, true);
    // a swipe through the first meteor on screen every 0.25 s
    if (i % 30 === 0) {
      const b = e.bodies.find((q) => q.kind !== 'mine' && q.entered);
      if (b) { e.touchAt(b.x - 80, b.y - 10, 'start'); e.touchAt(b.x, b.y, 'move'); e.touchAt(b.x + 80, b.y + 10, 'move'); e.touchAt(b.x + 80, b.y + 10, 'end'); }
    }
    if (i % 900 === 200) e.hexOn(fx[(i / 900) % fx.length | 0], 3, 200, 400);
    if (i % 1500 === 100) { e.slowMo(); e.shieldOn(); e.blast(); e.mateShot(i % 2 === 0); }
    msgs += e.uiSync().length;
    e.trailNow();
    e.colorAt(200, 400);
    for (const ev of e.drain()) { events++; if (ev.type === 'cut') cuts++; }
  }
  return { score: e.score, hearts: e.hearts, msgs, events, cuts };
}

/** the host path as the game screens use it: made by id, driven by commands, stepped and read the way the frame does */
export function slashHostRun(seconds: number, blade: ReturnType<typeof bladeOf>) {
  'worklet';
  make(77, { seed: 9, mode: { kind: 'match', n: 6, secs: seconds }, secs: seconds, hearts: true }, 400, 760, 1, blade);
  const st = newSlashStore();
  let events = 0;
  const cmds: SlashCmd[] = [{ c: 'slow' }, { c: 'blast' }, { c: 'shield' }, { c: 'mate', left: true }, { c: 'clock', secs: 30 }, { c: 'hexOn', id: 'cautionTape', s: 2, cx: 200, cy: 380 }, { c: 'hexOff' }, { c: 'size', W: 390, H: 740, k: 1 }, { c: 'blade', b: blade }, { c: 'exec', f: (e) => { 'worklet'; e.touchAt(10, 10, 'start'); e.touchAt(300, 400, 'move'); e.touchAt(300, 400, 'end'); } }];
  for (let i = 0; i < seconds * 120; i++) {
    const e = slashEngine(77)!;
    e.step(1 / 120, true);
    const msgs = e.uiSync();
    if (msgs.length) applySlash(st, msgs, e.rt);
    if (e.events.length || e.rt - e.mirAt > 0.066) { e.mirAt = e.rt; const m = mirrorOf(e); events += e.drain().length + (m.blastable >= 0 ? 0 : 1); }
    if (i % 200 === 0) apply(77, cmds[(i / 200) % cmds.length]);
    if (i % 300 === 0) apply(77, { c: 'launch', th: { id: -1, t: 0, kind: 'rock', col: 1, x: 0.5, y: 1.05, vx: 0, vy: -1.2, g: 1, spin: 1, wave: 0, waveKind: 'single' } });
  }
  const score = slashEngine(77)!.score;
  drop(77);
  return { score, events, bodies: st.bodies.filter((b) => !!b).length, gone: slashEngine(77) === null };
}
