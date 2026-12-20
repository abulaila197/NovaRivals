/**
 * Tracks: a game piece's whole motion, planned once and played by the UI thread (Yazan 2026-12-07: smooth games).
 * The game's rules (JS) plan every move as timed segments the moment a move is made; the UI thread then plays them
 * frame by frame on its own clock, so nothing the app thread does (a score, a sound, a re-render) can drop a frame.
 *
 * A segment eases some values (x, y, scale x/y, alpha, rotation) from where the piece is when it starts, or from
 * `from`, to `to`; it may follow a path (`poly`, with an `arc` lift). Looks (pictures) change at set times.
 */
export type TV = { x: number; y: number; sx: number; sy: number; a: number; r: number };
export const EASE = { lin: 0, outQ: 1, inQ: 2, inOut: 3, outBack: 4 } as const;
export type TSeg = { t0: number; t1: number; to: Partial<TV>; from?: Partial<TV>; e: number; poly?: [number, number][]; arc?: number; got?: TV };
/** n: a countdown meteor's number */
export type TLook = { spr: string; face?: string; glow?: boolean; n?: number; w: number; h: number } | null;
export type Track = { live: boolean; showAt: number; killAt: number; v: TV; segs: TSeg[]; look: TLook; looks: { t: number; look: TLook }[] };

export const deadTrack = (): Track => ({ live: false, showAt: 0, killAt: 0, v: { x: 0, y: 0, sx: 1, sy: 1, a: 0, r: 0 }, segs: [], look: null, looks: [] });

export function ease(e: number, u: number) {
  'worklet';
  if (e === 1) return 1 - (1 - u) * (1 - u);
  if (e === 2) return u * u;
  if (e === 3) return u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
  if (e === 4) { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }
  return u;
}

function along(poly: [number, number][], u: number, out: number[]) {
  'worklet';
  if (poly.length === 1) { out[0] = poly[0][0]; out[1] = poly[0][1]; return; }
  let total = 0;
  for (let i = 1; i < poly.length; i++) total += Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
  let want = u * total;
  for (let i = 1; i < poly.length; i++) {
    const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
    if (want <= d || i === poly.length - 1) {
      const f = d ? Math.min(1, want / d) : 1;
      out[0] = poly[i - 1][0] + (poly[i][0] - poly[i - 1][0]) * f;
      out[1] = poly[i - 1][1] + (poly[i][1] - poly[i - 1][1]) * f;
      return;
    }
    want -= d;
  }
  out[0] = poly[poly.length - 1][0];
  out[1] = poly[poly.length - 1][1];
}

const KEYS = ['x', 'y', 'sx', 'sy', 'a', 'r'] as const;

/**
 * The values of a track at `now` (written into `out`). Finished segments and looks are folded into the track as time
 * passes, so a track only ever holds what is still to come. Returns false when the piece is not on screen.
 */
export function evalTrack(tr: Track, now: number, out: TV, pt: number[]): boolean {
  'worklet';
  if (!tr.live) return false;
  if (now >= tr.killAt) { tr.live = false; tr.look = null; return false; }
  while (tr.looks.length && tr.looks[0].t <= now) { tr.look = tr.looks[0].look; tr.looks.shift(); }
  while (tr.segs.length && tr.segs[0].t1 <= now) {
    const s = tr.segs[0];
    if (s.poly) { const p = s.poly[s.poly.length - 1]; tr.v.x = p[0]; tr.v.y = p[1]; }
    for (const k of KEYS) { const t = s.to[k]; if (t !== undefined) tr.v[k] = t; }
    tr.segs.shift();
  }
  if (now < tr.showAt || !tr.look) return false;
  out.x = tr.v.x; out.y = tr.v.y; out.sx = tr.v.sx; out.sy = tr.v.sy; out.a = tr.v.a; out.r = tr.v.r;
  if (tr.segs.length) {
    const s = tr.segs[0];
    if (now >= s.t0) {
      if (!s.got) s.got = { x: tr.v.x, y: tr.v.y, sx: tr.v.sx, sy: tr.v.sy, a: tr.v.a, r: tr.v.r };
      const u = ease(s.e, Math.min(1, Math.max(0, (now - s.t0) / Math.max(1e-4, s.t1 - s.t0))));
      for (const k of KEYS) {
        const t = s.to[k];
        if (t === undefined) continue;
        const f = s.from && s.from[k] !== undefined ? s.from[k]! : s.got[k];
        out[k] = f + (t - f) * u;
      }
      if (s.poly) {
        along(s.poly, u, pt);
        out.x = pt[0];
        out.y = pt[1] - (s.arc ? Math.sin(Math.PI * u) * s.arc : 0);
      }
    }
  }
  return true;
}

/** shards: they fly from a spawn time on a fixed throw (no frame-by-frame step needed) */
/** a flying bit: f = its form (0 diamond, 3 star glint, 5 a piece `pc` (0-3) of picture `spr` broken off), w = turn speed (deg/s), g = gravity share */
export type Shard = { x: number; y: number; vx: number; vy: number; s: number; t0: number; life: number; c: string; f?: number; w?: number; g?: number; spr?: string; pc?: number };
