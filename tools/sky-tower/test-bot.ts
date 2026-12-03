import { Engine } from '../../src/features/sky/engine';
// the bot climbs towers: time to the goal, falls
for (const n of [1, 3, 5, 7, 9]) {
  const goals = [25, 35, 45, 55, 70, 85, 100, 120, 150];
  const res: string[] = [];
  for (let s = 1; s <= 6; s++) {
    const e = new Engine(1000 + s * 77 + n, { kind: 'match', n, goal: goals[n - 1] }, 0.06 + 0.1 * (n - 1));
    e.headless = true; e.autopilot = true; e.resize(760);
    let falls = 0; let t = 0;
    while (!e.goalHit && t < 400) { e.step(1 / 60); t += 1 / 60; for (const ev of e.drain()) if (ev.type === 'fall') falls++; }
    res.push(`${t.toFixed(1)}s/${falls}f`);
  }
  console.log('level', n, 'goal', goals[n - 1], res.join('  '));
}
// free play: how high in 120 s
for (let s = 1; s <= 4; s++) {
  const e = new Engine(5000 + s, { kind: 'free' });
  e.headless = true; e.autopilot = true; e.resize(760);
  let falls = 0;
  for (let t = 0; t < 180; t += 1 / 60) { e.step(1 / 60); for (const ev of e.drain()) if (ev.type === 'fall') falls++; }
  console.log('free 180s best', e.best, 'falls', falls);
}
