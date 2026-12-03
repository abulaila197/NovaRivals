import { isGameId, type GameId } from '@/features/games/ids';

/**
 * Challenge links (Yazan 2026-12-03). A shared link points at the Nova Rivals web page (web/c/), which opens the app
 * (novarivals://c?...) when it is installed and the store when it is not, so it is tappable in every chat app.
 * SITE is the Cloudflare Pages address of the web/ folder.
 */
export const SITE = 'https://novarivals.pages.dev';

/** a board challenge (same board, beat my time) or a run challenge (same run seed, beat my score) */
export type Challenge = { g: GameId; name: string } & ({ l: number; t: number } | { s: number; p: number });

const clean = (name: string) => name.replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 20).trim() || 'Nova';

export function challengeQuery(c: Challenge) {
  const q = new URLSearchParams({ g: c.g, n: clean(c.name) });
  if ('l' in c) { q.set('l', String(c.l)); q.set('t', String(Math.round(c.t * 10) / 10)); }
  else { q.set('s', String(c.s >>> 0)); q.set('p', String(Math.round(c.p))); }
  return q.toString();
}
export const challengeUrl = (c: Challenge) => `${SITE}/c/?${challengeQuery(c)}`;

/** reads a challenge from the link's params; null = not a valid challenge */
export function parseChallenge(p: Record<string, string | string[] | undefined>): Challenge | null {
  const one = (k: string) => { const v = p[k]; return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined; };
  const g = one('g');
  if (!isGameId(g)) return null;
  const name = clean(one('n') ?? '');
  const num = (k: string) => { const v = Number(one(k)); return Number.isFinite(v) && v >= 0 ? v : null; };
  const l = num('l'), t = num('t'), s = num('s'), pt = num('p');
  if (l !== null && t !== null && l < 100000 && t > 0 && t < 36000) return { g, name, l: Math.floor(l), t };
  if (s !== null && pt !== null && pt < 1e7) return { g, name, s: Math.floor(s) >>> 0, p: Math.floor(pt) };
  return null;
}

/** 83.4 -> "1:23" */
export function clockText(secs: number) {
  const s = Math.max(0, Math.round(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
