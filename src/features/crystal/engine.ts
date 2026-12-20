import type { CharId } from '@/features/characters/data';
import { EASE, type Shard, type Track } from '@/features/engine/track';
import { Board, GEM_HEX, T, type Ev, type Piece, type Result, type Sp } from './rules';

/**
 * Crystal Rush's motion engine. The rules resolve an action at once into timed events (rules.ts Ev); this plays them:
 * every piece and every effect is an "actor" in a fixed pool (no views mount while you play) moved by small timed
 * segments, plus a particle pool for shards. The screen reads one snapshot of numbers per frame (Board.tsx).
 * Time is the engine's own clock: it stops when the game pauses, so pausing freezes every motion mid-way.
 */
export const NPIECE = 170;
export const NFX = 80;
export const NPART = 150;

/** n: a countdown meteor's number (drawn on its badge) */
export type Look = { spr: string; face?: CharId; glow?: boolean; n?: number; w: number; h: number } | null;
/** which ice frame shows for `left` layers (3 = not hit yet: frame 0, the clean one) */
export const iceFrame = (left: number) => {
  'worklet';
  return Math.min(2, Math.max(0, 3 - left));
};
type V = { x: number; y: number; sx: number; sy: number; a: number; r: number };
type Ease = (u: number) => number;
const lin: Ease = (u) => u;
const outQ: Ease = (u) => 1 - (1 - u) * (1 - u);
const inQ: Ease = (u) => u * u;
const inOut: Ease = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
const outBack: Ease = (u) => { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
type Seg = { t0: number; t1: number; to: Partial<V>; from?: Partial<V>; ease: Ease; poly?: [number, number][]; arc?: number; got?: V };
const EASE_ID = new Map<Ease, number>([[lin, EASE.lin], [outQ, EASE.outQ], [inQ, EASE.inQ], [inOut, EASE.inOut], [outBack, EASE.outBack]]);

/** what the UI thread is told (Board.tsx plays it on its own clock) */
export type UiMsg =
  | { k: 'reset' }
  | { k: 'size'; S: number }
  | { k: 'tracks'; g: 'p' | 'f'; items: [number, Track][] }
  | { k: 'shards'; items: Shard[] }
  | { k: 'shake'; t: number; amp: number; dur: number }
  | { k: 'float'; t0: number; t1: number }
  | { k: 'layers'; ice: number[]; crate: number[]; goo: boolean[] };

class Actor {
  v: V = { x: 0, y: 0, sx: 1, sy: 1, a: 1, r: 0 };
  segs: Seg[] = [];
  look: Look = null;
  live = false;
  showAt = 0;
  killAt = Infinity;
  pid = -1;
  looks: { t: number; look: Look }[] = [];
  reset() { this.v = { x: 0, y: 0, sx: 1, sy: 1, a: 1, r: 0 }; this.segs = []; this.look = null; this.live = false; this.showAt = 0; this.killAt = Infinity; this.pid = -1; this.looks = []; }
  /** what was last sent to the UI thread (a change in any of these sends the track again) */
  sent: unknown[] = [];
  private sig(): unknown[] { return [this.live, this.segs.length, this.segs[this.segs.length - 1], this.looks.length, this.looks[this.looks.length - 1], this.look, this.killAt, this.showAt, this.v.x, this.v.y, this.v.sx, this.v.a]; }
  changed() { const g = this.sig(); return g.some((x, i) => x !== this.sent[i]); }
  /** the whole track from now on, for the UI thread (finished parts are folded in first) */
  track(now: number): Track {
    if (this.live) this.at(now);
    this.sent = this.sig();
    return {
      live: this.live && this.killAt > now,
      showAt: this.showAt,
      killAt: this.killAt === Infinity ? 1e9 : this.killAt,
      v: { ...this.v },
      segs: this.segs.map((q) => ({ t0: q.t0, t1: q.t1, to: { ...q.to }, from: q.from ? { ...q.from } : undefined, e: EASE_ID.get(q.ease) ?? 0, poly: q.poly, arc: q.arc, got: q.got ? { ...q.got } : undefined })),
      look: this.look ? { ...this.look } : null,
      looks: this.looks.map((l) => ({ t: l.t, look: l.look ? { ...l.look } : null })),
    };
  }
  /** values now (segments in time order; a finished one sets the base) */
  at(now: number): V {
    while (this.segs.length && this.segs[0].t1 <= now) {
      const s = this.segs.shift()!;
      if (s.poly) { const p = s.poly[s.poly.length - 1]; this.v.x = p[0]; this.v.y = p[1]; }
      Object.assign(this.v, s.to);
    }
    const out = { ...this.v };
    for (const s of this.segs) {
      if (now < s.t0) break;
      if (!s.got) s.got = { ...this.v };
      const u = s.ease(Math.min(1, Math.max(0, (now - s.t0) / Math.max(1e-4, s.t1 - s.t0))));
      const from = { ...s.got, ...s.from };
      for (const k of Object.keys(s.to) as (keyof V)[]) out[k] = from[k] + (s.to[k]! - from[k]) * u;
      if (s.poly) {
        const [x, y] = along(s.poly, u);
        out.x = x;
        out.y = y - (s.arc ? Math.sin(Math.PI * u) * s.arc : 0);
      }
      // later segments only start after this one in practice
      break;
    }
    return out;
  }
}
function along(poly: [number, number][], u: number): [number, number] {
  if (poly.length === 1) return poly[0];
  let total = 0;
  const L: number[] = [];
  for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); L.push(d); total += d; }
  let want = u * total;
  for (let i = 0; i < L.length; i++) {
    if (want <= L[i] || i === L.length - 1) {
      const f = L[i] ? Math.min(1, want / L[i]) : 1;
      return [poly[i][0] + (poly[i + 1][0] - poly[i][0]) * f, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * f];
    }
    want -= L[i];
  }
  return poly[poly.length - 1];
}

/** what the engine tells the screen as time passes */
export type Out =
  | { type: 'sound'; name: string }
  | { type: 'goal'; gi: number; left: number }
  | { type: 'meter'; n: number }
  | { type: 'cheer'; n: number }
  | { type: 'pod'; char?: CharId }
  | { type: 'floor' };

export class Engine {
  board: Board;
  S = 40;
  now = 0;
  busyUntil = 0;
  pieces: Actor[] = Array.from({ length: NPIECE }, () => new Actor());
  fx: Actor[] = Array.from({ length: NFX }, () => new Actor());
  byId = new Map<number, Actor>();
  /** ice / crate layers as shown (they change when their event's time comes) */
  ice: number[];
  crate: number[];
  goo: boolean[];
  dirty = true;
  /** bumped whenever the plan may have changed (a move, the board placed again, a timed step ran) */
  rev = 0;
  /** messages for the UI thread, taken by uiSync() */
  ui: UiMsg[] = [{ k: 'reset' }];
  /** the time a visual step belongs to (vis()), so shards and shakes start exactly on time */
  private curT: number | null = null;
  private sentLayers: { ice: number[]; crate: number[]; goo: boolean[] } | null = null;
  private out: Out[] = [];
  private pend: { t: number; fn: () => void }[] = [];
  /** where each goal's icon sits (board coordinates), for the flyers */
  goalPos: (gi: number) => [number, number] = () => [0, -60];

  constructor(board: Board, S: number) {
    this.board = board;
    this.S = S;
    this.ice = board.cells.map((c) => c.ice);
    this.crate = board.cells.map((c) => c.crate);
    this.goo = board.cells.map((c) => c.goo);
    this.placeAll();
  }

  /** every piece at rest in its cell (start, or after the board was replaced) */
  placeAll() {
    for (const a of this.pieces) a.reset();
    this.byId.clear();
    this.board.cells.forEach((c, i) => { if (c.p) { const a = this.alloc(c.p, c.ice); const [x, y] = this.xy(i); a.v.x = x; a.v.y = y; } });
    this.ice = this.board.cells.map((c) => c.ice);
    this.crate = this.board.cells.map((c) => c.crate);
    this.goo = this.board.cells.map((c) => c.goo);
    this.dirty = true;
    this.rev++;
  }
  resize(S: number) {
    if (S === this.S) return;
    const k = S / this.S;
    this.S = S;
    for (const a of this.pieces) if (a.live) { a.v.x *= k; a.v.y *= k; a.look = a.look ? { ...a.look, w: S, h: S } : null; }
    this.dirty = true;
    this.rev++;
    this.ui.push({ k: 'size', S });
  }
  xy(i: number): [number, number] { const [r, c] = this.board.rc(i); return [(c + 0.5) * this.S, (r + 0.5) * this.S]; }
  busy() { return this.now < this.busyUntil; }

  /** a piece's sprite; `ice` = layers left on a frozen crystal (it shows frosted, less each hit) */
  lookOf(p: Piece, ice = 0): Look {
    const S = this.S;
    if (p.kind === 'pod') return { spr: 'pod', face: p.char, w: S, h: S };
    if (p.kind === 'count') return { spr: 'count', n: p.n, w: S, h: S };
    if (p.sp === 'nova') return { spr: 'nova', w: S, h: S };
    if (ice > 0 && !p.sp) return { spr: `g${p.c}-f${iceFrame(ice)}`, w: S, h: S };
    return { spr: `g${p.c}${p.sp ? `-${p.sp}` : ''}`, glow: p.primed, w: S, h: S };
  }
  private alloc(p: Piece, ice = 0): Actor {
    let a = this.pieces.find((x) => !x.live);
    if (!a) { a = this.pieces[0]; this.byId.delete(a.pid); }
    a.reset();
    a.live = true;
    a.pid = p.id;
    a.look = this.lookOf(p, ice);
    this.byId.set(p.id, a);
    this.dirty = true;
    return a;
  }
  private fxActor(look: Look, t: number, v: Partial<V>, until: number): Actor {
    let a = this.fx.find((x) => !x.live);
    if (!a) { a = this.fx.reduce((m, x) => (x.killAt < m.killAt ? x : m), this.fx[0]); }
    a.reset();
    a.live = true;
    a.look = look;
    Object.assign(a.v, v);
    a.showAt = t;
    a.killAt = until;
    this.dirty = true;
    return a;
  }
  private at(t: number, fn: () => void) { this.pend.push({ t, fn }); }
  /** a visual step (shards, a shake) planned now for time t: the UI thread starts it exactly then */
  private vis(t: number, fn: () => void) { const o = this.curT; this.curT = t; fn(); this.curT = o; }
  private shakeAt(amp: number, dur: number) {
    const t = this.curT ?? this.now;
    this.ui.push({ k: 'shake', t, amp, dur });
  }
  /** what changed for the UI thread since the last call (only pieces whose plan changed are sent) */
  uiSync(): UiMsg[] {
    const p: [number, Track][] = [], f: [number, Track][] = [];
    this.pieces.forEach((a, i) => { if (a.changed()) p.push([i, a.track(this.now)]); });
    this.fx.forEach((a, i) => { if (a.changed()) f.push([i, a.track(this.now)]); });
    if (p.length) this.ui.push({ k: 'tracks', g: 'p', items: p });
    const L = this.sentLayers;
    if (!L || this.ice.some((x, i) => x !== L.ice[i]) || this.crate.some((x, i) => x !== L.crate[i]) || this.goo.some((x, i) => x !== L.goo[i])) {
      this.sentLayers = { ice: [...this.ice], crate: [...this.crate], goo: [...this.goo] };
      this.ui.push({ k: 'layers', ...this.sentLayers });
    }
    if (f.length) this.ui.push({ k: 'tracks', g: 'f', items: f });
    const m = this.ui;
    this.ui = [];
    return m;
  }
  private emit(o: Out) { this.out.push(o); }
  drain() { const o = this.out; this.out = []; return o; }

  /** plays an action's events from now; returns when it ends (engine time) */
  play(res: Result, delay = 0): number {
    const t0 = this.now + delay;
    const evs = [...res.events].sort((a, b) => a.t - b.t);
    for (const e of evs) this.event(e, t0 + e.t);
    this.rev++;
    const end = t0 + res.end;
    this.busyUntil = Math.max(this.busyUntil, end);
    return end;
  }

  private event(e: Ev, t: number) {
    const S = this.S;
    switch (e.type) {
      case 'swap': {
        const A = this.byId.get(e.ida), B = this.byId.get(e.idb);
        const pa = this.xy(e.a), pb = this.xy(e.b);
        if (A) { A.segs.push({ t0: t, t1: t + (e.back ? e.d / 2 : e.d), to: {}, poly: [pa, pb], ease: inOut }); if (e.back) A.segs.push({ t0: t + e.d / 2, t1: t + e.d, to: {}, poly: [pb, pa], ease: inOut }); }
        if (B) { B.segs.push({ t0: t, t1: t + (e.back ? e.d / 2 : e.d), to: {}, poly: [pb, pa], ease: inOut }); if (e.back) B.segs.push({ t0: t + e.d / 2, t1: t + e.d, to: {}, poly: [pa, pb], ease: inOut }); }
        break;
      }
      case 'gather': {
        const A = this.byId.get(e.id);
        if (!A) break;
        A.segs.push({ t0: t, t1: t + e.d, to: { sx: 0.55, sy: 0.55, a: 0.2 }, poly: [this.xy(e.from), this.xy(e.to)], ease: inQ });
        A.killAt = t + e.d;
        this.byId.delete(e.id);
        break;
      }
      case 'pop': {
        const A = this.byId.get(e.id);
        const [x, y] = this.xy(e.cell);
        // a plain crystal breaks into pieces of its own picture (Yazan 2026-12-08, look C)
        const breaks = !!A && !!A.look && /^g\d$/.test(A.look.spr);
        const spr = breaks && A && A.look ? A.look.spr : undefined;
        if (A) {
          if (breaks) {
            A.segs.push({ t0: t, t1: t + 0.06, to: { sx: 1.14, sy: 1.14 }, ease: outQ });
            A.segs.push({ t0: t + 0.06, t1: t + 0.07, to: { a: 0 }, ease: lin });
            A.killAt = t + 0.07;
          } else {
            A.segs.push({ t0: t, t1: t + 0.07, to: { sx: 1.22, sy: 1.22 }, ease: outQ });
            A.segs.push({ t0: t + 0.07, t1: t + T.pop, to: { sx: 0.1, sy: 0.1, a: 0 }, ease: inQ });
            A.killAt = t + T.pop;
          }
          this.byId.delete(e.id);
        }
        const col = e.c >= 0 ? GEM_HEX[e.c] : e.c === -3 ? '#C98B5A' : '#FFE27A';
        if (spr) this.vis(t + 0.06, () => this.breakApart(x, y, spr));
        else this.vis(t + 0.06, () => this.burst(x, y, col, e.sp ? 14 : 8, e.sp ? 1.2 : 0.9));
        if (e.big || e.sp) this.flash(x, y, t, 1.4);
        // a light twinkle where a matched crystal was (Yazan 2026-12-06: light motion on every match)
        else this.sparkle(x, y, t + 0.08, 0.75);
        break;
      }
      case 'morph': {
        const A = this.byId.get(e.id);
        if (!A) break;
        const look = this.lookOf({ id: e.id, kind: 'gem', c: e.c, sp: e.sp });
        A.looks.push({ t, look });
        A.segs.push({ t0: t, t1: t + 0.24, from: { sx: 1.35, sy: 1.35 }, to: { sx: 1, sy: 1 }, ease: outBack });
        const [x, y] = this.xy(e.cell);
        if (e.sp) this.flash(x, y, t, 1.2);
        break;
      }
      case 'rocket': {
        const [x, y] = this.xy(e.cell);
        const dist = (e.reach + 1.6) * S;
        const d = (e.reach + 1.6) * T.rocketCell;
        const dirs = e.dir === 'h' ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2];
        for (const r of dirs) {
          const a = this.fxActor({ spr: 'rocket', w: S * 1.7, h: S * 0.85 }, t, { x, y, r, sx: 0.6, sy: 0.6 }, t + d);
          a.segs.push({ t0: t, t1: t + d, to: { x: x + Math.cos(r) * dist, y: y + Math.sin(r) * dist, sx: 1, sy: 1 }, ease: lin });
          // a glowing streak left behind
          const tr = this.fxActor({ spr: 'trail', w: S * 2, h: S * 0.5 }, t, { x, y, r, sx: 0.05, a: 0.9 }, t + d + 0.25);
          tr.segs.push({ t0: t, t1: t + d, to: { x: x + Math.cos(r) * dist * 0.5, y: y + Math.sin(r) * dist * 0.5, sx: dist / (S * 2) }, ease: lin });
          tr.segs.push({ t0: t + d, t1: t + d + 0.25, to: { a: 0 }, ease: lin });
        }
        break;
      }
      case 'blast': {
        const [x, y] = this.xy(e.cell);
        const R = (2 * e.r + 1) * S;
        const ring = this.fxActor({ spr: 'ring', w: S * 2, h: S * 2 }, t, { x, y, sx: 0.2, sy: 0.2 }, t + 0.36);
        ring.segs.push({ t0: t, t1: t + 0.36, to: { sx: R / (S * 2), sy: R / (S * 2), a: 0 }, ease: outQ });
        this.flash(x, y, t, e.r * 1.6 + 1);
        this.vis(t, () => this.shakeAt(Math.min(S * 0.25, S * 0.06 * (1 + e.r)), 0.25));
        this.vis(t + 0.05, () => this.burst(x, y, e.c >= 0 ? GEM_HEX[e.c] : '#FFB13B', 10, 1.6));
        break;
      }
      case 'drone': {
        const a0 = this.xy(e.from), a1 = this.xy(e.to);
        const dr = this.fxActor({ spr: 'drone', w: S * 1.2, h: S * 1.2 }, t, { x: a0[0], y: a0[1], sx: 0.6, sy: 0.6 }, t + e.d + 0.05);
        dr.segs.push({ t0: t, t1: t + e.d, to: { sx: 1.1, sy: 1.1, r: Math.PI * 4 }, poly: [a0, a1], arc: S * 1.6, ease: inOut });
        if (e.carry) {
          const c = this.fxActor({ spr: `g${Math.max(0, e.c)}-${e.carry}`, w: S * 0.7, h: S * 0.7 }, t, { x: a0[0], y: a0[1] }, t + e.d);
          c.segs.push({ t0: t, t1: t + e.d, to: {}, poly: [a0, a1], arc: S * 1.6, ease: inOut });
        }
        break;
      }
      case 'bolt': {
        const a0 = this.xy(e.from), a1 = this.xy(e.to);
        const len = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
        if (len < 1) break;
        const ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
        const b = this.fxActor({ spr: e.c >= 0 ? `bolt${e.c}` : 'bolt', w: 256, h: 64 }, t, { x: (a0[0] + a1[0]) / 2, y: (a0[1] + a1[1]) / 2, r: ang, sx: len / 256, sy: (S * 0.7) / 64, a: 1 }, t + 0.3);
        b.segs.push({ t0: t + 0.12, t1: t + 0.3, to: { a: 0 }, ease: lin });
        break;
      }
      case 'ice': {
        const [x, y] = this.xy(e.cell);
        this.at(t, () => { this.ice[e.cell] = e.left; this.dirty = true; this.emit({ type: 'floor' }); });
        this.vis(t, () => this.burst(x, y, '#D8F2FF', 9, 1.1));
        // the old frame breaks off: it swells and fades as the next one shows under it
        const old = this.fxActor({ spr: `ice${iceFrame(e.left + 1)}`, w: S, h: S }, t, { x, y }, t + 0.28);
        old.segs.push({ t0: t, t1: t + 0.28, to: { sx: 1.3, sy: 1.3, a: 0 }, ease: outQ });
        this.flash(x, y, t, 0.9);
        // the crystal inside shows clearer (or free, with its own colour)
        const A = e.id !== undefined ? this.byId.get(e.id) : undefined;
        const col = A?.look ? /^g(\d)/.exec(A.look.spr)?.[1] : undefined;
        if (A && col !== undefined) {
          A.looks.push({ t, look: { spr: e.left > 0 ? `g${col}-f${iceFrame(e.left)}` : `g${col}`, w: S, h: S } });
          A.segs.push({ t0: t, t1: t + 0.18, from: { sx: 1.15, sy: 1.15 }, to: { sx: 1, sy: 1 }, ease: outBack });
        }
        if (!e.left) this.sparkle(x, y, t, 1.2);
        break;
      }
      case 'goo': {
        const [x, y] = this.xy(e.cell);
        if (!e.on) {
          this.at(t, () => { this.goo[e.cell] = false; this.dirty = true; });
          this.vis(t, () => this.burst(x, y, '#7BD84A', 10, 1.1));
          // the goo melts away
          const g = this.fxActor({ spr: 'goo', w: S, h: S }, t, { x, y }, t + 0.3);
          g.segs.push({ t0: t, t1: t + 0.3, to: { sx: 0.3, sy: 1.25, a: 0 }, ease: inQ });
          break;
        }
        // the goo swallows the crystal next to it: a blob grows over it
        const A = e.id !== undefined ? this.byId.get(e.id) : undefined;
        if (A) { A.segs.push({ t0: t + 0.15, t1: t + 0.3, to: { sx: 0.4, sy: 0.4, a: 0 }, ease: inQ }); A.killAt = t + 0.3; this.byId.delete(e.id!); }
        const blob = this.fxActor({ spr: 'goo-s', w: S, h: S }, t, { x, y, sx: 0.2, sy: 0.2 }, t + 0.32);
        blob.segs.push({ t0: t, t1: t + 0.3, to: { sx: 1.5, sy: 1.5 }, ease: outBack });
        this.at(t + 0.3, () => { this.goo[e.cell] = true; this.dirty = true; });
        break;
      }
      case 'count': {
        const A = this.byId.get(e.id);
        if (!A) break;
        A.looks.push({ t, look: { spr: 'count', n: e.n, w: S, h: S } });
        A.segs.push({ t0: t, t1: t + 0.22, from: { sx: 1.2, sy: 1.2 }, to: { sx: 1, sy: 1 }, ease: outBack });
        // close to 0: a red warning glow
        if (e.n <= 2) { const [x, y] = this.xy(e.cell); const w = this.fxActor({ spr: 'glow', w: S * 1.3, h: S * 1.3 }, t, { x, y, a: 0.9, sx: 0.7, sy: 0.7 }, t + 0.5); w.segs.push({ t0: t, t1: t + 0.5, to: { sx: 1.2, sy: 1.2, a: 0 }, ease: outQ }); }
        break;
      }
      case 'countBoom': {
        const [x, y] = this.xy(e.cell);
        this.flash(x, y, t, 3);
        this.ringAt(x, y, t, S * 3, 0.4);
        this.vis(t, () => { this.shakeAt(S * 0.22, 0.35); this.burst(x, y, '#FF6A3D', 16, 1.6); });
        break;
      }
      case 'crate': {
        const [x, y] = this.xy(e.cell);
        this.at(t, () => { this.crate[e.cell] = e.left; this.dirty = true; this.emit({ type: 'floor' }); });
        this.vis(t, () => { this.burst(x, y, '#B9773A', 10, 1.2); this.shakeAt(S * 0.05, 0.15); });
        break;
      }
      case 'fall': {
        let A = this.byId.get(e.id);
        const [r0, c0] = this.board.rc(e.path[0]);
        if (e.spawn) {
          A = this.alloc(e.spawn);
          A.v.x = (c0 + 0.5) * S;
          A.v.y = (e.startRow + 0.5) * S;
          // the spawn looks like what it is when it lands (a pod, a crystal)
        }
        if (!A) break;
        // a path that jumps (a wormhole: in one end, out the other) is played in parts: shrink in, grow out
        const parts: [number, number][][] = [[]];
        if (e.spawn) parts[0].push([(c0 + 0.5) * S, (e.startRow + 0.5) * S]);
        e.path.forEach((i, k) => {
          if (k > 0) {
            const [ra, ca] = this.board.rc(e.path[k - 1]), [rb, cb] = this.board.rc(i);
            if (Math.abs(ra - rb) > 1 || Math.abs(ca - cb) > 1) parts.push([]);
          }
          parts[parts.length - 1].push(this.xy(i));
        });
        void r0;
        if (parts.length === 1) {
          A.segs.push({ t0: t, t1: t + e.d, to: {}, poly: parts[0], ease: inQ });
        } else {
          const lens = parts.map((q) => Math.max(1, q.length - 1));
          const tot = lens.reduce((x, y) => x + y, 0) + 0.8 * (parts.length - 1);
          let tt = t;
          parts.forEach((q, k) => {
            const d = (e.d * lens[k]) / tot;
            const last = k === parts.length - 1;
            const first = k === 0;
            A!.segs.push({ t0: tt, t1: tt + d, from: first ? undefined : { sx: 0.2, sy: 0.2, a: 0.2 }, to: last ? { sx: 1, sy: 1, a: 1 } : { sx: 0.2, sy: 0.2, a: 0.2 }, poly: q.length > 1 ? q : [q[0], q[0]], ease: last ? outQ : inQ });
            if (!last) this.sparkle(q[q.length - 1][0], q[q.length - 1][1], tt + d, 1);
            tt += d + (last ? 0 : (e.d * 0.8) / tot);
          });
        }
        A.segs.push({ t0: t + e.d, t1: t + e.d + 0.1, from: { sx: 1.1, sy: 0.86 }, to: { sx: 1, sy: 1 }, ease: outQ });
        break;
      }
      case 'podOut': {
        const A = this.byId.get(e.id);
        const gi = this.board.goals.findIndex((g) => g.kind === 'pod');
        const to = gi >= 0 ? this.goalPos(gi) : [this.xy(e.cell)[0], -S];
        if (A) {
          // the pod leaves the board's (clipped) pieces and flies on as an effect, over everything
          A.segs.push({ t0: t, t1: t + 0.12, to: { sx: 1.3, sy: 1.3 }, ease: outQ });
          A.killAt = t + 0.12;
          this.byId.delete(e.id);
          const f = this.fxActor({ spr: 'pod', face: e.char, w: S, h: S }, t + 0.12, { x: this.xy(e.cell)[0], y: this.xy(e.cell)[1], sx: 1.3, sy: 1.3 }, t + T.goalFly + 0.1);
          f.segs.push({ t0: t + 0.12, t1: t + T.goalFly + 0.1, to: { sx: 0.55, sy: 0.55 }, poly: [this.xy(e.cell), to as [number, number]], arc: S * 1.2, ease: inOut });
        }
        const [x, y] = this.xy(e.cell);
        this.flash(x, y, t, 1.3);
        this.at(t, () => this.emit({ type: 'pod', char: e.char }));
        break;
      }
      case 'goal': {
        const to = this.goalPos(e.gi);
        const from = this.xy(e.from);
        if (e.kind !== 'pod') {
          const spr = e.kind === 'color' ? `g${e.c}` : e.kind === 'ice' ? 'ice0' : e.kind === 'goo' ? 'goo' : e.kind === 'count' ? 'count' : 'crate1';
          const fl = this.fxActor({ spr, w: S * 0.8, h: S * 0.8 }, t - T.goalFly, { x: from[0], y: from[1], sx: 0.9, sy: 0.9 }, t);
          fl.segs.push({ t0: t - T.goalFly, t1: t, to: { sx: 0.5, sy: 0.5 }, poly: [from, to], arc: S * 0.9, ease: inOut });
        }
        this.at(t, () => this.emit({ type: 'goal', gi: e.gi, left: e.left }));
        break;
      }
      case 'cheer': this.at(t, () => this.emit({ type: 'cheer', n: e.n })); break;
      case 'meter': this.at(t, () => this.emit({ type: 'meter', n: e.n })); break;
      case 'sound': this.at(t, () => this.emit({ type: 'sound', name: e.name })); break;
      case 'shuffle': {
        for (const m of e.moves) {
          const A = this.byId.get(m.id);
          if (!A) continue;
          A.segs.push({ t0: t, t1: t + e.d, to: { r: 0 }, from: { r: 0 }, poly: [this.xy(m.from), this.xy(m.to)], arc: S * 0.8, ease: inOut });
        }
        break;
      }
      case 'fx': this.named(e, t); break;
      default: break;
    }
  }

  /** the effects only one thing uses (helpers, powers, a few special moments) */
  private named(e: Extract<Ev, { type: 'fx' }>, t: number) {
    const S = this.S;
    const W = this.board.cols * S, H = this.board.rows * S;
    const d = e.d ?? 0.4;
    const c = e.cell !== undefined ? this.xy(e.cell) : [W / 2, H / 2];
    switch (e.name) {
      case 'hammer':
      case 'tool': {
        const k = e.name === 'hammer' ? 1.5 : 1;
        const h = this.fxActor({ spr: 'h:hammer', w: S * k, h: S * k }, t, { x: c[0] + S * 0.45, y: c[1] - S * 0.55, r: -1.1, a: 0 }, t + d + 0.15);
        h.segs.push({ t0: t, t1: t + d * 0.45, to: { a: 1, r: -1.4 }, ease: outQ });
        h.segs.push({ t0: t + d * 0.45, t1: t + d * 0.85, to: { r: 0.35 }, ease: inQ });
        h.segs.push({ t0: t + d, t1: t + d + 0.15, to: { a: 0 }, ease: lin });
        this.vis(t + d * 0.85, () => { this.shakeAt(S * 0.08, 0.15); this.burst(c[0], c[1], '#BFEFFF', 8, 1); });
        break;
      }
      case 'rocketIn': {
        const a = this.fxActor({ spr: 'rocket', w: S * 1.7, h: S * 0.85 }, t, { x: -S * 1.5, y: c[1], r: 0 }, t + d);
        a.segs.push({ t0: t, t1: t + d, to: { x: c[0] }, ease: inQ });
        break;
      }
      case 'primed': {
        const p = this.board.cells[e.cell!]?.p;
        const A = p ? this.byId.get(p.id) : undefined;
        if (A && A.look) A.looks.push({ t, look: { ...A.look, glow: true } });
        break;
      }
      case 'nova': this.flash(c[0], c[1], t, 3); this.ringAt(c[0], c[1], t, S * 4, 0.45); break;
      case 'supernova2': this.flash(W / 2, H / 2, t, 9); this.ringAt(W / 2, H / 2, t, W * 1.4, 0.8); this.vis(t, () => this.shakeAt(S * 0.3, 0.5)); break;
      case 'scan': {
        const y1 = c[1];
        const rowY = e.cells ? this.xy(e.cells[0])[1] : y1;
        const b = this.fxActor({ spr: 'scan', w: W, h: S * 0.9 }, t, { x: W / 2, y: -S * 0.5, a: 1 }, t + d);
        b.segs.push({ t0: t, t1: t + d - 0.3, to: { y: rowY }, ease: inOut });
        b.segs.push({ t0: t + d - 0.3, t1: t + d, to: { sy: 1.6, a: 0 }, ease: lin });
        break;
      }
      case 'zapStart': this.sparkle(c[0], c[1], t, 1.6); break;
      case 'bubble': {
        const b = this.fxActor({ spr: 'bubble', w: S * 0.9, h: S * 0.9 }, t, { x: c[0], y: H + S, sx: 0.6, sy: 0.6 }, t + d + 0.14);
        b.segs.push({ t0: t, t1: t + d, to: { y: c[1], sx: 1, sy: 1 }, ease: outQ });
        b.segs.push({ t0: t + d, t1: t + d + 0.14, to: { sx: 1.5, sy: 1.5, a: 0 }, ease: lin });
        this.vis(t + d, () => this.burst(c[0], c[1], '#BFE8FF', 6, 0.8));
        break;
      }
      case 'pixel': {
        const p = this.fxActor({ spr: 'pixels', w: S * 1.2, h: S * 1.2 }, t, { x: c[0], y: c[1], sx: 0.3, sy: 0.3 }, t + d);
        p.segs.push({ t0: t, t1: t + d * 0.5, to: { sx: 1.1, sy: 1.1 }, ease: outBack });
        p.segs.push({ t0: t + d * 0.5, t1: t + d, to: { a: 0 }, ease: lin });
        break;
      }
      case 'gear': {
        const g0 = this.fxActor({ spr: 'gear', w: S * 1.3, h: S * 1.3 }, t, { x: c[0], y: c[1], sx: 0.2, sy: 0.2 }, t + 0.3);
        g0.segs.push({ t0: t, t1: t + 0.25, to: { sx: 1, sy: 1, r: Math.PI }, ease: outBack });
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const dist = Math.max(W, H);
          const g = this.fxActor({ spr: 'gear', w: S * 0.95, h: S * 0.95 }, t + 0.25, { x: c[0], y: c[1] }, t + 0.25 + (dist / S) * 0.06);
          g.segs.push({ t0: t + 0.25, t1: t + 0.25 + (dist / S) * 0.06, to: { x: c[0] + dx * dist, y: c[1] + dy * dist, r: (dx + dy) * Math.PI * 6 }, ease: lin });
        }
        break;
      }
      case 'slam': {
        const cx = c[0] + S * 1.5, cy = c[1] + S * 1.5;
        const s = this.fxActor({ spr: 'shield', w: S * 3.4, h: S * 3.4 }, t, { x: cx, y: -S * 3, sx: 1.4, sy: 1.4, a: 1 }, t + d);
        s.segs.push({ t0: t, t1: t + 0.45, to: { y: cy, sx: 1, sy: 1 }, ease: inQ });
        s.segs.push({ t0: t + 0.45, t1: t + d, to: { a: 0, sx: 1.15, sy: 1.15 }, ease: lin });
        this.vis(t + 0.45, () => this.shakeAt(S * 0.3, 0.35));
        this.ringAt(cx, cy, t + 0.45, S * 5, 0.4);
        break;
      }
      case 'float': this.ui.push({ k: 'float', t0: t, t1: t + d + 0.55 }); break;
      case 'gust': {
        const cols = new Set((e.cells ?? []).map((i) => this.board.rc(i)[1]));
        let j = 0;
        for (const col of cols) for (let k = 0; k < 3; k++) {
          const x = (col + 0.5) * S + (k - 1) * S * 0.28;
          const w = this.fxActor({ spr: 'wind', w: S * 2.4, h: S * 0.7 }, t + j * 0.1 + k * 0.06, { x, y: -S * 1.5, r: Math.PI / 2, a: 0.95 }, t + d);
          w.segs.push({ t0: t + j * 0.1 + k * 0.06, t1: t + d, to: { y: H + S * 1.5 }, ease: inQ });
          j += 0;
        }
        break;
      }
      case 'claw': {
        const cells = e.cells ?? [];
        if (cells.length < 1) break;
        const a0 = this.xy(cells[0]), a1 = this.xy(cells[cells.length - 1]);
        const ext = S * 0.9;
        const ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]) || Math.PI / 4;
        const p0: [number, number] = [a0[0] - Math.cos(ang) * ext, a0[1] - Math.sin(ang) * ext];
        const p1: [number, number] = [a1[0] + Math.cos(ang) * ext, a1[1] + Math.sin(ang) * ext];
        const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        const cl = this.fxActor({ spr: 'claw', w: 256, h: 64 }, t, { x: p0[0], y: p0[1], r: ang, sx: 0.02, sy: (S * 0.75) / 64 }, t + d);
        cl.segs.push({ t0: t, t1: t + 0.2, to: { x: (p0[0] + p1[0]) / 2, y: (p0[1] + p1[1]) / 2, sx: len / 256 }, ease: outQ });
        cl.segs.push({ t0: t + 0.2, t1: t + d, to: { a: 0 }, ease: lin });
        break;
      }
      case 'mind': {
        const m = this.fxActor({ spr: 'mind', w: W * 0.8, h: W * 0.8 }, t, { x: W / 2, y: H / 2, sx: 0.3, sy: 0.3, a: 0.9 }, t + d);
        m.segs.push({ t0: t, t1: t + d, to: { sx: 1.2, sy: 1.2, a: 0 }, ease: outQ });
        break;
      }
      case 'mindPick': for (const i of e.cells ?? []) { const p = this.xy(i); this.sparkle(p[0], p[1], t, 1.3); } break;
      case 'disco': {
        const bx = W / 2, by = S * 0.9;
        const ball = this.fxActor({ spr: 'disco', w: S * 2.2, h: S * 2.2 }, t, { x: bx, y: -S * 2 }, t + d);
        ball.segs.push({ t0: t, t1: t + 0.4, to: { y: by }, ease: outBack });
        ball.segs.push({ t0: t + 0.4, t1: t + d - 0.2, to: { r: 0.25 }, ease: lin });
        ball.segs.push({ t0: t + d - 0.2, t1: t + d, to: { y: -S * 2 }, ease: inQ });
        (e.cells ?? []).forEach((i, j) => {
          const p = this.xy(i);
          const len = Math.hypot(p[0] - bx, p[1] - by);
          const ang = Math.atan2(p[1] - by, p[0] - bx);
          const tb = t + 0.45 + j * 0.12;
          const bm = this.fxActor({ spr: 'beam', w: 256, h: 64 }, tb, { x: (bx + p[0]) / 2, y: (by + p[1]) / 2, r: ang, sx: len / 256, sy: (S * 0.8) / 64, a: 0.9 }, tb + 0.35);
          bm.segs.push({ t0: tb + 0.15, t1: tb + 0.35, to: { a: 0 }, ease: lin });
        });
        break;
      }
      case 'freeze': {
        (e.cells ?? []).forEach((i, j) => {
          const p = this.xy(i);
          const f = this.fxActor({ spr: 'frost', w: S * 1.05, h: S * 1.05 }, t + j * 0.02, { x: p[0], y: p[1], sx: 0.1, sy: 0.1, a: 0.95 }, t + d);
          f.segs.push({ t0: t + j * 0.02, t1: t + j * 0.02 + 0.25, to: { sx: 1, sy: 1, r: 0.5 }, ease: outBack });
        });
        this.vis(t, () => this.burst(W / 2, H / 2, '#E6F8FF', 12, 2));
        break;
      }
      case 'crown': {
        const cr = this.fxActor({ spr: 'crown', w: S * 3, h: S * 3 }, t, { x: W / 2, y: -S * 2, a: 1 }, t + d + 0.4);
        cr.segs.push({ t0: t, t1: t + 0.4, to: { y: H / 2 }, ease: outBack });
        cr.segs.push({ t0: t + 0.4, t1: t + d + 0.4, to: { a: 0, sx: 1.4, sy: 1.4 }, ease: lin });
        this.ringAt(W / 2, H / 2, t + 0.4, W * 1.2, 0.5);
        this.flash(W / 2, H / 2, t + 0.4, 5);
        break;
      }
      case 'feather': {
        const dir = e.dir ?? 1;
        const f = this.fxActor({ spr: 'feather', w: S * 0.95, h: S * 0.95 }, t, { x: c[0] - dir * S * 1.6, y: -S * 1.2, r: -0.6 * dir }, t + d + 0.1);
        f.segs.push({ t0: t, t1: t + d, to: { x: c[0], y: c[1], r: 0.5 * dir }, ease: inOut, arc: -S * 0.4 });
        f.segs.push({ t0: t + d, t1: t + d + 0.1, to: { a: 0 }, ease: lin });
        break;
      }
      default: break;
    }
  }

  private flash(x: number, y: number, t: number, size: number) {
    const S = this.S;
    const f = this.fxActor({ spr: 'flash', w: S, h: S }, t, { x, y, sx: size * 0.4, sy: size * 0.4, a: 0.95 }, t + 0.28);
    f.segs.push({ t0: t, t1: t + 0.28, to: { sx: size, sy: size, a: 0 }, ease: outQ });
  }
  private ringAt(x: number, y: number, t: number, D: number, d: number) {
    const S = this.S;
    const r = this.fxActor({ spr: 'ring', w: S * 2, h: S * 2 }, t, { x, y, sx: 0.2, sy: 0.2 }, t + d);
    r.segs.push({ t0: t, t1: t + d, to: { sx: D / (S * 2), sy: D / (S * 2), a: 0 }, ease: outQ });
  }
  private sparkle(x: number, y: number, t: number, size: number) {
    const S = this.S;
    const s = this.fxActor({ spr: 'sparkle', w: S, h: S }, t, { x, y, sx: 0.2, sy: 0.2 }, t + 0.4);
    s.segs.push({ t0: t, t1: t + 0.15, to: { sx: size, sy: size, r: 0.6 }, ease: outQ });
    s.segs.push({ t0: t + 0.15, t1: t + 0.4, to: { a: 0, sx: size * 0.6, sy: size * 0.6 }, ease: lin });
  }
  /** a crystal's picture breaks into 4 jagged pieces that fly apart and fall, spinning, with two tiny glints */
  breakApart(x: number, y: number, spr: string) {
    const S = this.S;
    const t0 = this.curT ?? this.now;
    const out: Shard[] = [];
    const dirs = [[-0.35, -1], [1, -0.45], [0.4, 1], [-1, 0.35]];
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = dirs[k];
      const v = S * (0.9 + Math.random() * 0.5);
      out.push({ x, y, vx: dx * v, vy: dy * v * 0.7 - S * 1.6, s: S * 0.6, t0, life: 0.55 + Math.random() * 0.1, c: '#FFFFFF', f: 5, spr, pc: k, w: (k % 2 ? 1 : -1) * (90 + Math.random() * 120), g: 0.8 });
    }
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + 0.4;
      out.push({ x: x + Math.cos(a) * S * 0.3, y: y + Math.sin(a) * S * 0.3, vx: Math.cos(a) * S * 0.6, vy: Math.sin(a) * S * 0.6 - S * 0.6, s: S * 0.16, t0: t0 + 0.03 * k, life: 0.36, c: '#FFFFFF', f: 3, g: 0 });
    }
    this.ui.push({ k: 'shards', items: out });
  }
  /** shards flying out of a pop (specials, crates, ice, goo...) */
  burst(x: number, y: number, col: string, n: number, power: number) {
    const S = this.S;
    const t0 = this.curT ?? this.now;
    const out: Shard[] = [];
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = S * (2.5 + Math.random() * 4) * power;
      out.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - S * 2, s: S * (0.08 + Math.random() * 0.1), t0, life: 0.35 + Math.random() * 0.25, c: Math.random() < 0.3 ? '#FFFFFF' : col });
    }
    this.ui.push({ k: 'shards', items: out });
  }

  // ---------- time ----------
  step(dt: number, exact = false) {
    if (dt <= 0) return;
    // the screen's own clock (UI thread) sets the time exactly; bots and tests step in small steps
    if (!exact) dt = Math.min(dt, 0.05);
    this.now += dt;
    // timed callbacks (in order)
    if (this.pend.length) {
      this.pend.sort((a, b) => a.t - b.t);
      while (this.pend.length && this.pend[0].t <= this.now) { this.pend.shift()!.fn(); this.rev++; }
    }
    // look changes, kills
    for (const a of this.pieces) {
      if (!a.live) continue;
      while (a.looks.length && a.looks[0].t <= this.now) { a.look = a.looks.shift()!.look; this.dirty = true; }
      if (a.killAt <= this.now) { a.live = false; a.look = null; this.dirty = true; }
    }
    for (const a of this.fx) if (a.live && a.killAt <= this.now) { a.live = false; a.look = null; this.dirty = true; }
  }

  /** which piece is in a cell (for the screen's taps) */
  pieceAt(i: number) { return this.board.cells[i]?.p ?? null; }
  /** a special just made (the tutorial points at it) */
  static isSpecial(sp: Sp) { return !!sp; }
}
