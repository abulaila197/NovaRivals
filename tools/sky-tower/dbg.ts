import { Engine } from '../../src/features/sky/engine';
for (let s = 1; s <= 6; s++) {
  const e = new Engine(1000 + s * 77 + 9, { kind: 'match', n: 9, goal: 150 }, 0.86);
  e.headless = true; e.autopilot = true; e.resize(760);
  let t = 0; const why: string[] = []; let knock = -9;
  while (!e.goalHit && t < 200) { e.step(1 / 60); t += 1 / 60; for (const ev of e.drain()) { if (ev.type === 'knock') knock = t; if (ev.type === 'fall') why.push((t - knock < 2 ? 'K' : 'F') + e.best); } }
  console.log(t.toFixed(1), why.join(' '));
}
