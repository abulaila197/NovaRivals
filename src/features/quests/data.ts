import { CHARACTERS, CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import { GAME_IDS, type GameId } from '@/features/games/ids';
import { TIERS, type Tier } from '@/features/modes/tiers';

/**
 * Missions (Yazan 2026-12-03).
 * - Characters unlock ONE AT A TIME, weakest first, each through a chain of steps (1★ 5, 2★ 6, 3★ 7, 4★ 8, Argo 10).
 *   Chain tasks are MIXED across all 8 games and modes, and graded: every chain starts easier than it ends, and each
 *   character's chain starts harder than the one before.
 * - Skins (non-paid, in order) and weapons (in order) of an owned character unlock by missions that count ONLY while
 *   that character is the player's main. Skins lean on play and attack, weapons on defence (winning while hit).
 * - 3 daily quests, 5 Sparks each.
 * - Any running mission can be changed for another of the same difficulty by watching an ad (progress starts over).
 * Everything is counted on the phone from game events (see store.tsx), only from the moment the mission starts.
 */

/** What the games report. `char` is the player's main character at that moment (added by track()). */
export type QEvent =
  | { t: 'free'; game: GameId; xp?: number }
  | { t: 'match'; game: GameId; mode: 'league' | 'tournament'; tier: Tier; win: boolean; hits: number; sweep: boolean; clean: boolean }
  | { t: 'cast'; game: GameId }
  | { t: 'league'; game: GameId; tier: Tier; place: number }
  | { t: 'tour'; game: GameId; tier: Tier; result: 'champion' | 'final' | 'out' }
  | { t: 'coop'; game: GameId; clear: boolean }
  | { t: 'photo' }
  | { t: 'piece' }
  | { t: 'box' }
  | { t: 'helper' }
  // friends (Yazan 2026-12-06): counted from what the player does (an invite or a challenge shared, a friend's challenge beaten)
  | { t: 'invite' }
  | { t: 'chSend' }
  | { t: 'chWin' };
export type Tracked = QEvent & { char: CharId };

export type Kind =
  | 'free' | 'variety' | 'win' | 'sweep' | 'clean' | 'hitWin' | 'hitWin2' | 'streak' | 'cast'
  | 'leagueTop3' | 'leagueWin' | 'tourFinal' | 'tourWin' | 'coop' | 'photo' | 'pieces' | 'box' | 'helper'
  | 'invite' | 'chSend' | 'chWin'
  // missions about where you are, not what you do from now on (Yazan 2026-12-13): they check your current value, so a
  // player already past it can claim at once. level = player level, chars = characters owned, photos = finished photos.
  | 'level' | 'chars' | 'photos';
export const STATE_KINDS: Kind[] = ['level', 'chars', 'photos'];
/** the current values the state missions check */
export type StateNow = { level: number; chars: number; photos: number };
/** a state mission brought up to the current value (the same object when nothing changed) */
export function stateStep(m: Mission, now: StateNow): Mission {
  if (!STATE_KINDS.includes(m.kind) || m.have >= m.n) return m;
  const v = Math.min(m.n, now[m.kind as keyof StateNow]);
  return v === m.have ? m : { ...m, have: v };
}

/** One running mission. `have` counts up to `n`; `seen` = games already counted (variety); `run` = current win run (streak). */
export type Mission = { kind: Kind; n: number; game?: GameId; tier?: Tier; band: number; have: number; seen?: GameId[]; seed: number };

const tierAtLeast = (t: Tier, min?: Tier) => !min || TIERS.indexOf(t) >= TIERS.indexOf(min);
const inGame = (g: GameId, m: Mission) => !m.game || m.game === g;

/**
 * How much one event moves a mission (0 = nothing). Returns the new mission (or the same object when untouched).
 * A streak breaks on a lost match.
 */
export function step(m: Mission, e: QEvent): Mission {
  if (m.have >= m.n) return m;
  const add = (x = 1) => ({ ...m, have: Math.min(m.n, m.have + x) });
  switch (m.kind) {
    case 'free': return e.t === 'free' && inGame(e.game, m) ? add() : m;
    case 'variety': {
      if (e.t !== 'free' || m.seen?.includes(e.game)) return m;
      const seen = [...(m.seen ?? []), e.game];
      return { ...m, seen, have: Math.min(m.n, seen.length) };
    }
    case 'win': return e.t === 'match' && e.win && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'sweep': return e.t === 'match' && e.win && e.sweep && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'clean': return e.t === 'match' && e.win && e.clean && inGame(e.game, m) ? add() : m;
    case 'hitWin': return e.t === 'match' && e.win && e.hits >= 1 && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'hitWin2': return e.t === 'match' && e.win && e.hits >= 2 && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'streak':
      if (e.t !== 'match') return m;
      return e.win ? add() : { ...m, have: 0 };
    case 'cast': return e.t === 'cast' && inGame(e.game, m) ? add() : m;
    case 'leagueTop3': return e.t === 'league' && e.place <= 2 && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'leagueWin': return e.t === 'league' && e.place === 0 && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'tourFinal': return e.t === 'tour' && e.result !== 'out' && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'tourWin': return e.t === 'tour' && e.result === 'champion' && inGame(e.game, m) && tierAtLeast(e.tier, m.tier) ? add() : m;
    case 'coop': return e.t === 'coop' && e.clear && inGame(e.game, m) ? add() : m;
    case 'photo': return e.t === 'photo' ? add() : m;
    case 'pieces': return e.t === 'piece' ? add() : m;
    case 'box': return e.t === 'box' ? add() : m;
    case 'helper': return e.t === 'helper' ? add() : m;
    case 'invite': return e.t === 'invite' ? add() : m;
    case 'chSend': return e.t === 'chSend' ? add() : m;
    case 'chWin': return e.t === 'chWin' ? add() : m;
    case 'level': case 'chars': case 'photos': return m;
  }
}

// ---------- templates ----------
/** g = this task is set in one game; c = its count grows with the chain (later characters ask for more) */
type Tpl = { kind: Kind; n: number; g?: boolean; tier?: Tier; c?: boolean };

/**
 * Six difficulty bands. 1-2 need no rival mode (they open after 5 Free play levels), 3-4 are Bronze-level rival play,
 * 5 asks for Silver and harder feats, 6 is Gold.
 */
export const BANDS: Record<number, Tpl[]> = {
  1: [
    { kind: 'free', n: 3, g: true },
    { kind: 'free', n: 5, c: true },
    { kind: 'helper', n: 2 },
    { kind: 'pieces', n: 4, c: true },
    { kind: 'variety', n: 2 },
  ],
  2: [
    { kind: 'free', n: 6, g: true, c: true },
    { kind: 'variety', n: 3 },
    { kind: 'win', n: 1, g: true },
    { kind: 'cast', n: 3, c: true },
    { kind: 'box', n: 1 },
    { kind: 'helper', n: 3 },
    { kind: 'invite', n: 1 },
    { kind: 'level', n: 5 },
  ],
  3: [
    { kind: 'win', n: 3, g: true, c: true },
    { kind: 'leagueTop3', n: 1, g: true },
    { kind: 'tourFinal', n: 1, g: true },
    { kind: 'coop', n: 1, g: true },
    { kind: 'photo', n: 1 },
    { kind: 'cast', n: 5, g: true, c: true },
    { kind: 'free', n: 10, g: true, c: true },
    { kind: 'variety', n: 5 },
    { kind: 'chSend', n: 2 },
    { kind: 'level', n: 10 },
    { kind: 'chars', n: 3 },
  ],
  4: [
    { kind: 'leagueWin', n: 1, g: true },
    { kind: 'tourWin', n: 1, g: true },
    { kind: 'sweep', n: 2, c: true },
    { kind: 'hitWin', n: 3, c: true },
    { kind: 'win', n: 6, c: true },
    { kind: 'coop', n: 2, c: true },
    { kind: 'box', n: 2 },
    { kind: 'chWin', n: 1 },
    { kind: 'level', n: 15 },
    { kind: 'photos', n: 2 },
  ],
  5: [
    { kind: 'win', n: 4, tier: 'silver', c: true },
    { kind: 'leagueTop3', n: 1, tier: 'silver' },
    { kind: 'tourFinal', n: 1, tier: 'silver' },
    { kind: 'clean', n: 2, c: true },
    { kind: 'streak', n: 3 },
    { kind: 'photo', n: 3 },
    { kind: 'hitWin2', n: 2 },
    { kind: 'variety', n: 8 },
    { kind: 'leagueWin', n: 1, tier: 'silver' },
    { kind: 'level', n: 25 },
    { kind: 'chars', n: 8 },
  ],
  6: [
    { kind: 'leagueWin', n: 1, tier: 'gold' },
    { kind: 'tourWin', n: 1, tier: 'gold' },
    { kind: 'win', n: 6, tier: 'gold', c: true },
    { kind: 'streak', n: 5 },
    { kind: 'sweep', n: 3, tier: 'silver' },
    { kind: 'hitWin2', n: 3, tier: 'silver' },
    { kind: 'clean', n: 3, tier: 'gold' },
    { kind: 'hitWin', n: 5, tier: 'gold' },
    { kind: 'coop', n: 4, c: true },
    { kind: 'level', n: 35 },
    { kind: 'photos', n: 6 },
  ],
};

/** Skin missions: play and attack. Weapon missions: defence (winning while hit, clean play, runs of wins). */
const SKIN_KINDS: Kind[] = ['free', 'variety', 'win', 'sweep', 'cast', 'leagueTop3', 'leagueWin', 'tourFinal', 'tourWin', 'coop', 'photo', 'box', 'invite', 'chSend', 'chWin'];
const DEFENCE: Kind[] = ['hitWin', 'hitWin2', 'clean', 'streak'];
/** the last weapon of a 4-5★ character may also ask for a Gold title */
const weaponKinds = (band: number): Kind[] => (band >= 6 ? [...DEFENCE, 'tourWin', 'leagueWin'] : DEFENCE);
/** extra defence tasks so every weapon band has enough to pick from */
const WEAPON_EXTRA: Record<number, Tpl[]> = {
  3: [{ kind: 'hitWin', n: 2 }, { kind: 'clean', n: 1 }, { kind: 'hitWin', n: 2, g: true }],
  4: [{ kind: 'hitWin2', n: 1 }, { kind: 'streak', n: 2 }, { kind: 'clean', n: 2 }],
  6: [{ kind: 'hitWin2', n: 3, tier: 'silver' }, { kind: 'clean', n: 3, tier: 'silver' }],
};

/** the characters that unlock by missions, weakest first (the Characters grid order) */
export const CHAIN: CharId[] = CHARACTERS.filter((c) => c.unlock.kind === 'mission').map((c) => c.id);
/**
 * Bands of each character's chain steps: graded inside the chain and from one character to the next.
 * Linky (first) is all easy; Argo (last, the only free 5★) ends on Gold.
 */
export const CHAIN_BANDS: Partial<Record<CharId, number[]>> = {
  linky: [1, 1, 1, 2, 2],
  bloop: [1, 1, 2, 2, 3],
  pixel: [1, 2, 2, 2, 3, 3],
  sprocket: [2, 2, 2, 3, 3, 3],
  kit: [2, 2, 3, 3, 3, 4],
  bulwark: [2, 3, 3, 3, 4, 4, 4],
  vex: [3, 3, 3, 4, 4, 4, 5],
  nimbus: [3, 3, 4, 4, 4, 5, 5],
  ember: [3, 4, 4, 4, 5, 5, 5, 5],
  cortex: [4, 4, 4, 5, 5, 5, 5, 6],
  zenith: [4, 4, 5, 5, 5, 6, 6, 6],
  argo: [4, 5, 5, 5, 5, 6, 6, 6, 6, 6],
};
export const chainSteps = (id: CharId) => CHAIN_BANDS[id]?.length ?? 0;

/** a character's skins and weapons that missions unlock, in order (paid skins are bought in the Shop) */
export const missionSkins = (id: CharId) => LOOKS[id].skins.filter((l) => l.unlock === 'mission').map((l) => l.id);
export const missionWeapons = (id: CharId) => LOOKS[id].weapons.filter((l) => l.unlock === 'mission').map((l) => l.id);

/** skin i / weapon i bands: stronger characters ask for a bit more */
export function lookBand(id: CharId, kind: 'skin' | 'weapon', i: number) {
  const s = CHAR_BY_ID[id].stars;
  const up = s >= 4 ? 1 : 0;
  if (kind === 'skin') return Math.min(6, [2, 3, 4, 5][i] + up);
  return Math.min(6, [3, 4, 5][i] + up);
}

// ---------- picking ----------
/** small seeded random (mulberry32) so a mission is the same every time it is rebuilt from its seed */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * Builds a mission of `band`. avoid = kinds used recently (no task twice in a row, few repeats in a chain);
 * avoidGame = the game of the last task, so the games keep changing; grow = how far along the whole journey this is
 * (0..1), which grows the counts of growing tasks by up to 50 %.
 */
export function makeMission(opts: { band: number; seed: number; pool?: Tpl[]; kinds?: Kind[]; avoid?: Kind[]; avoidGame?: GameId; grow?: number; noRivals?: boolean }): Mission {
  const r = rng(opts.seed);
  let pool = (opts.pool ?? BANDS[opts.band]).filter((x) => !opts.kinds || opts.kinds.includes(x.kind));
  if (opts.noRivals) pool = pool.filter((x) => !RIVAL_KINDS.includes(x.kind));
  const fresh = pool.filter((x) => !opts.avoid?.includes(x.kind));
  const from = fresh.length ? fresh : pool;
  const tpl = from[Math.floor(r() * from.length)] ?? BANDS[1][0];
  let game: GameId | undefined;
  if (tpl.g) {
    const games = GAME_IDS.filter((g) => g !== opts.avoidGame);
    game = games[Math.floor(r() * games.length)];
  }
  const n = tpl.c ? Math.max(tpl.n, Math.round(tpl.n * (1 + 0.5 * (opts.grow ?? 0)))) : tpl.n;
  return { kind: tpl.kind, n, game, tier: tpl.tier, band: opts.band, have: 0, seed: opts.seed, ...(tpl.kind === 'variety' ? { seen: [] } : {}) };
}
export const RIVAL_KINDS: Kind[] = ['win', 'sweep', 'clean', 'hitWin', 'hitWin2', 'streak', 'cast', 'leagueTop3', 'leagueWin', 'tourFinal', 'tourWin', 'coop'];

/** A character chain's step. Steps never repeat the kind or game of the step before, and a kind shows at most twice. */
export function chainMission(id: CharId, stepIdx: number, used: Kind[], lastGame: GameId | undefined, reroll = 0): Mission {
  const bands = CHAIN_BANDS[id] ?? [1];
  const band = bands[Math.min(stepIdx, bands.length - 1)];
  const grow = CHAIN.indexOf(id) / Math.max(1, CHAIN.length - 1);
  const seed = hash(`chain:${id}:${stepIdx}:${reroll}`);
  // every chain's 3rd step is "reach player level N" (later characters ask for a higher level); a swap gives a normal task
  if (stepIdx === 2 && reroll === 0) return { kind: 'level', n: 4 + CHAIN.indexOf(id) * 3, band, have: 0, seed };
  // friends early (Yazan 2026-12-20): the first two chains' 2nd step is "share a challenge" (Linky) and "invite a
  // friend" (Bloop), so new players meet both on their first day; a swap gives a normal task
  if (stepIdx === 1 && reroll === 0 && id === CHAIN[0]) return { kind: 'chSend', n: 1, band, have: 0, seed };
  if (stepIdx === 1 && reroll === 0 && id === CHAIN[1]) return { kind: 'invite', n: 1, band, have: 0, seed };
  // no task kind twice in one chain; if the band has nothing new left, only never the same as the step before
  const fresh = BANDS[band].some((x) => !used.includes(x.kind));
  return makeMission({ band, seed, avoid: fresh ? used : used.slice(-1), avoidGame: lastGame, grow });
}

export function lookMission(id: CharId, kind: 'skin' | 'weapon', i: number, prevKind: Kind | undefined, reroll = 0): Mission {
  const band = lookBand(id, kind, i);
  const pool = kind === 'skin' ? BANDS[band] : [...BANDS[band], ...(WEAPON_EXTRA[band] ?? [])];
  const grow = (CHAR_BY_ID[id].stars - 1) / 4;
  return makeMission({ band, seed: hash(`${kind}:${id}:${i}:${reroll}`), pool, kinds: kind === 'skin' ? SKIN_KINDS : weaponKinds(band), avoid: prevKind ? [prevKind] : [], grow });
}

/** Daily quests: small (5 Sparks each, Yazan 2026-12-03), easy -> a little harder. No rival tasks before the rival modes open. */
export const DAILY_SPARKS = 5;
const DAILY_POOLS: Tpl[][] = [
  [{ kind: 'free', n: 3 }, { kind: 'helper', n: 1 }, { kind: 'pieces', n: 3 }, { kind: 'variety', n: 2 }, { kind: 'invite', n: 1 }],
  [{ kind: 'free', n: 4, g: true }, { kind: 'variety', n: 3 }, { kind: 'win', n: 1 }, { kind: 'cast', n: 2 }, { kind: 'helper', n: 2 }, { kind: 'chSend', n: 1 }],
  [{ kind: 'win', n: 2 }, { kind: 'win', n: 1, g: true }, { kind: 'coop', n: 1 }, { kind: 'cast', n: 4 }, { kind: 'free', n: 8 }, { kind: 'pieces', n: 8 }, { kind: 'chWin', n: 1 }],
];
export function dailyMission(day: string, slot: number, modesOpen: boolean, avoid: Kind[], reroll = 0): Mission {
  return makeMission({ band: slot + 1, pool: DAILY_POOLS[slot], seed: hash(`daily:${day}:${slot}:${reroll}`), avoid, noRivals: !modesOpen });
}
