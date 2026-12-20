import { CORE_EVERY, CORE_FIRST, CORE_FIRST_MATCH, D_MATCH_CLIMB, dFree, dMatch, doubleMineChance, gravity, mineChance, RUN_S, RUSH_GAP, RUSH_S, SPECIALS, waveGap, WAVES, type Special, type WaveKind } from './tune';

/**
 * What flies on a Meteor Slash board, made from a seed (the game formula in tune.ts). The same seed always gives the
 * same meteors at the same times, so in a match you and the rival face exactly the same board, and the rival system
 * can work out an average player's time on it (profile.ts) before the round starts.
 */
export type Kind = 'rock' | 'twin' | 'gold' | 'iron' | 'ice' | 'fire' | 'swarm' | 'frenzy' | 'heart' | 'core' | 'mine' | 'mini';
/** One meteor: launch time (s), position and speed as shares of the field (x of its width, y of its height). */
export type Throw = { id: number; t: number; kind: Kind; col: number; x: number; y: number; vx: number; vy: number; g: number; spin: number; wave: number; waveKind: WaveKind | 'core' };

export function rng(seed: number) {
  'worklet';
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** match `secs`: a timed round (most points wins); without it the board is a race to a target (Co-op) */
export type ScriptMode = { kind: 'free' } | { kind: 'match'; n: number; secs?: number } | { kind: 'tutorial' };

export class Script {
  __workletClass = true;
  readonly list: Throw[] = [];
  private r: () => number;
  private cursor = 1.2;
  private wave = 0;
  private nextCore: number = CORE_FIRST;
  private last: Partial<Record<Special, number>> = {};
  /** the final rush starts here (game seconds): waves come quicker. Free play's heart comet moves it later. */
  rushFrom = Infinity;
  constructor(public seed: number, public mode: ScriptMode) {
    this.r = rng(seed);
    if (mode.kind === 'match') this.nextCore = CORE_FIRST_MATCH;
    if (mode.kind === 'free') this.rushFrom = RUN_S - RUSH_S;
    if (mode.kind === 'match' && mode.secs) this.rushFrom = mode.secs - RUSH_S;
  }
  /** a run or round with hearts (Free play, timed match rounds; Co-op has none): only then a heart comet */
  get hearts() { return this.mode.kind === 'free' || (this.mode.kind === 'match' && !!this.mode.secs); }
  /** difficulty at time t */
  D(t: number) {
    if (this.mode.kind === 'free') return dFree(t);
    if (this.mode.kind === 'match') return dMatch(this.mode.n) + D_MATCH_CLIMB * t;
    return 0;
  }
  /** makes waves until `t` seconds are covered */
  upTo(t: number) {
    while (this.cursor <= t) this.makeWave();
    return this.list;
  }

  private rand(a: number, b: number) { return a + (b - a) * this.r(); }
  private pick<T>(xs: T[]) { return xs[Math.floor(this.r() * xs.length)]; }
  private push(t: number, kind: Kind, x: number, y: number, vx: number, vy: number, g: number, waveKind: Throw['waveKind']) {
    this.list.push({ id: this.list.length, t, kind, col: Math.floor(this.r() * 6), x, y, vx, vy, g, spin: this.rand(-2.6, 2.6), wave: this.wave, waveKind });
  }
  /** from below: x at launch, the height of the top of its arc, and a sideways drift so it lands back on screen */
  private up(t: number, kind: Kind, x: number, peak: number, g: number, wk: Throw['waveKind'], drift?: number) {
    const y = 1.08;
    const vy = -Math.sqrt(2 * g * (y - peak));
    const T = (2 * -vy) / g;
    const dx = drift ?? (0.5 - x) * this.rand(0.2, 0.7);
    this.push(t, kind, x, y, dx / (T / 2), vy, g, wk);
  }
  /** from a side: the height it comes in at, how far it rises, and how far across it flies before it falls away */
  private side(t: number, kind: Kind, left: boolean, y: number, rise: number, across: number, g: number, wk: Throw['waveKind']) {
    const vy = -Math.sqrt(2 * g * rise);
    const T = (2 * -vy) / g;
    const vx = ((across + 0.1) / T) * (left ? 1 : -1);
    this.push(t, kind, left ? -0.1 : 1.1, y, vx, vy, g, wk);
  }
  /** falling in from the top */
  private down(t: number, kind: Kind, x: number, g: number, wk: Throw['waveKind'], vx = 0) {
    this.push(t, kind, x, -0.08, vx, this.rand(0.02, 0.12) * Math.sqrt(g), g, wk);
  }

  private makeWave() {
    const t0 = this.cursor;
    const D = this.D(t0);
    const g = gravity(D);
    const tut = this.mode.kind === 'tutorial';
    this.wave += 1;
    // Star Core bonus about every 45 s: a short calm, the core alone, then time for the hits
    if (!tut && t0 >= this.nextCore) {
      this.nextCore += CORE_EVERY;
      this.up(t0 + 0.8, 'core', 0.5, 0.36, g * 0.75, 'core', 0);
      this.cursor = t0 + 0.8 + 4.6;
      return;
    }
    const open = WAVES.filter((w) => D >= w.from);
    const total = open.reduce((a, w) => a + w.w(D), 0);
    let x = this.r() * total;
    let wk: WaveKind = 'single';
    for (const w of open) { x -= w.w(D); if (x < 0) { wk = w.kind; break; } }
    const first = this.list.length;
    let span = 0;
    const left = this.r() < 0.5;
    switch (wk) {
      case 'single':
        this.up(t0, 'rock', this.rand(0.2, 0.8), this.rand(0.22, 0.45), g, wk);
        break;
      case 'pair': {
        const a = this.rand(0.18, 0.42);
        this.up(t0, 'rock', a, this.rand(0.22, 0.42), g, wk);
        this.up(t0 + this.rand(0, 0.25), 'rock', 1 - a, this.rand(0.22, 0.42), g, wk);
        break;
      }
      case 'trio': {
        // three at about the same height at the same moment: one swipe gets all three
        const peak = this.rand(0.25, 0.4);
        [0.25, 0.5, 0.75].forEach((px) => this.up(t0 + this.rand(0, 0.08), 'rock', px + this.rand(-0.05, 0.05), peak + this.rand(-0.03, 0.03), g, wk, 0));
        break;
      }
      case 'side': {
        const n = 1 + Math.floor(this.r() * (D < 0.5 ? 2 : 3));
        for (let i = 0; i < n; i++) this.side(t0 + i * 0.28, 'rock', left, this.rand(0.45, 0.75), this.rand(0.25, 0.4), this.rand(0.7, 1.0), g, wk);
        span = n * 0.28;
        break;
      }
      case 'cross':
        for (let i = 0; i < 2; i++) {
          const y = this.rand(0.45, 0.72);
          const rise = this.rand(0.25, 0.38);
          this.side(t0 + i * 0.35, 'rock', true, y, rise, this.rand(0.75, 1.0), g, wk);
          this.side(t0 + i * 0.35 + 0.1, 'rock', false, y + this.rand(-0.05, 0.05), rise, this.rand(0.75, 1.0), g, wk);
        }
        span = 0.8;
        break;
      case 'rain': {
        const n = 4 + Math.floor(this.r() * (D < 0.7 ? 2 : 4));
        for (let i = 0; i < n; i++) this.down(t0 + i * 0.18, 'rock', this.rand(0.12, 0.88), g, wk, this.rand(-0.05, 0.05));
        span = n * 0.18;
        break;
      }
      case 'volley': {
        // a line of meteors that peaks together: one long swipe
        const n = 5 + Math.floor(this.r() * 3);
        const peak = this.rand(0.28, 0.42);
        for (let i = 0; i < n; i++) this.up(t0 + i * 0.03, 'rock', 0.12 + (0.76 * i) / (n - 1), peak, g, wk, 0);
        break;
      }
      case 'corners': {
        this.down(t0, 'rock', 0.05, g, wk, 0.22);
        this.down(t0 + 0.3, 'rock', 0.95, g, wk, -0.22);
        this.side(t0 + 0.6, 'rock', true, 0.95, this.rand(0.45, 0.6), 0.8, g, wk);
        this.side(t0 + 0.9, 'rock', false, 0.95, this.rand(0.45, 0.6), 0.8, g, wk);
        span = 0.9;
        break;
      }
      case 'minefield': {
        const n = 6 + Math.floor(this.r() * 2);
        for (let i = 0; i < n; i++) this.up(t0 + i * 0.12, i % 2 ? 'mine' : 'rock', 0.12 + (0.76 * i) / (n - 1), this.rand(0.28, 0.46), g, wk, this.rand(-0.04, 0.04));
        span = n * 0.12;
        break;
      }
    }
    // mines that come with the wave, the same way it comes
    if (wk !== 'minefield' && !tut) {
      const mines = this.r() < mineChance(D) ? (this.r() < doubleMineChance(D) ? 2 : 1) : 0;
      for (let i = 0; i < mines; i++) {
        const tm = t0 + this.rand(0, span + 0.3);
        if (wk === 'side' || wk === 'cross') this.side(tm, 'mine', wk === 'side' ? left : this.r() < 0.5, this.rand(0.5, 0.75), this.rand(0.25, 0.38), this.rand(0.6, 0.95), g, wk);
        else if (wk === 'rain' || (wk === 'corners' && i === 0)) this.down(tm, 'mine', this.rand(0.2, 0.8), g, wk);
        else this.up(tm, 'mine', this.rand(0.25, 0.75), this.rand(0.3, 0.5), g, wk);
      }
    }
    // one rock of the wave may become a special
    if (!tut) {
      const rocks = this.list.slice(first).filter((m) => m.kind === 'rock');
      for (const sp of ['heart', 'frenzy', 'swarm', 'fire', 'ice', 'iron', 'twin', 'gold'] as Special[]) {
        const def = SPECIALS[sp];
        if (!rocks.length || D < def.from || (def.hearts && !this.hearts)) continue;
        if (t0 - (this.last[sp] ?? -999) < def.cool) continue;
        if (this.r() >= def.p) continue;
        const m = this.pick(rocks);
        m.kind = sp;
        rocks.splice(rocks.indexOf(m), 1);
        this.last[sp] = t0;
        break;
      }
    }
    this.list.sort((a, b) => a.t - b.t || a.id - b.id);
    // the next wave is timed from this one's START (Yazan 2026-12-13: a steady flow, waves overlap in the air)
    this.cursor = t0 + Math.max(span * 0.5, waveGap(D) * this.rand(0.85, 1.15) * (t0 >= this.rushFrom ? RUSH_GAP : 1));
  }
}
