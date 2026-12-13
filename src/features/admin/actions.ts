import AsyncStorage from '@react-native-async-storage/async-storage';
import { ALL_PHOTOS, pieceCount } from '@/features/albums/data';
import type { AlbumsSave } from '@/features/albums/store';
import { CHARACTERS, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import type { CharState, Player } from '@/features/characters/store';
import { ALL_HELPERS, SPARKS_MAX, type Wallet } from '@/features/game/wallet';
import { GAME_IDS, type GameId } from '@/features/games/ids';
import type { ModesState } from '@/features/modes/store';
import type { QuestSave } from '@/features/quests/store';
import { reloadApp } from '@/lib/updates';

/**
 * Admin changes write the phone's save directly, then the app restarts so every screen reads the new save.
 * Keys and shapes are the stores' own (characters/store, game/wallet, modes/store, games/progress, quests/store,
 * albums/store).
 */
async function read<T>(key: string, fallback: T): Promise<T> {
  try { const v = await AsyncStorage.getItem(key); return v ? { ...fallback, ...(JSON.parse(v) as T) } : fallback; } catch { return fallback; }
}
const write = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v));

const BLANK: CharState = { skin: 'classic', weapon: 'none', score: 0 };
const allLooks = (id: CharId) => [...(LOOKS[id]?.skins ?? []), ...(LOOKS[id]?.weapons ?? [])].filter((l) => l.unlock !== 'free').map((l) => l.id);

export const readPlayer = () => read<Player>('nr.player.v1', { owned: [], progress: {}, chars: {} });

/** owned + every skin and weapon, or back to the start (Bibo only, no looks) */
export async function setCharacters(on: boolean) {
  const p = await readPlayer();
  const chars: Player['chars'] = {};
  for (const c of CHARACTERS) {
    const cur = { ...BLANK, ...p.chars[c.id] };
    chars[c.id] = on ? { ...cur, looks: allLooks(c.id) } : { ...cur, skin: 'classic', weapon: 'none', looks: [] };
  }
  const owned: CharId[] = on ? CHARACTERS.map((c) => c.id) : ['bibo'];
  const main = owned.includes(p.main as CharId) ? p.main : 'bibo';
  await write('nr.player.v1', { ...p, firstGame: true, main, owned, chars });
}
export async function toggleCharacter(id: CharId) {
  const p = await readPlayer();
  const has = p.owned.includes(id);
  if (has && id === 'bibo') return;
  const owned = has ? p.owned.filter((x) => x !== id) : [...p.owned, id];
  const cur = { ...BLANK, ...p.chars[id] };
  const chars = { ...p.chars, [id]: has ? { ...cur, looks: [] } : { ...cur, looks: allLooks(id) } };
  await write('nr.player.v1', { ...p, firstGame: true, owned, chars, main: has && p.main === id ? 'bibo' : p.main });
}

export async function setSparks(n: number) {
  const w = await read<Partial<Wallet>>('nr.wallet.v1', {});
  await write('nr.wallet.v1', { ...w, sparks: n, refillAt: n >= SPARKS_MAX ? undefined : Date.now() });
}
export async function addHelpers(n: number) {
  const w = await read<Partial<Wallet>>('nr.wallet.v1', {});
  const helpers = { ...(w.helpers ?? {}) } as Record<string, number>;
  for (const h of ALL_HELPERS) helpers[h] = (helpers[h] ?? 0) + n;
  await write('nr.wallet.v1', { ...w, helpers });
}

const PROGRESS_KEYS: Record<GameId, string> = { 'moon-camp': 'nr.moon.v1', 'star-links': 'nr.star.v1', 'fuel-up': 'nr.fuel.v1', 'meteor-slash': 'nr.slash.v1', 'crystal-rush': 'nr.crystal.v1', 'sky-tower': 'nr.sky.v1', 'power-grid': 'nr.grid.v1', 'crew-route': 'nr.route.v1', 'jet-hop': 'nr.jet.v1' };
export async function readLevel(game: GameId) {
  const s = await read<{ level?: number }>(PROGRESS_KEYS[game], {});
  return s.level ?? 0;
}
/** level is 0-based in the save; shown 1-based */
export async function setLevel(game: GameId, level: number) {
  const s = await read<Record<string, unknown>>(PROGRESS_KEYS[game], {});
  await write(PROGRESS_KEYS[game], { rank: 48210, score: 0, ...s, level: Math.max(0, level), taught: true });
}

/** tiers open in League and Tournament: 1 = Bronze only .. 6 = all; for every game */
export async function setTiers(open: number) {
  const s = await read<Partial<Record<GameId, ModesState>>>('nr.modes.v3', {});
  const next: Partial<Record<GameId, ModesState>> = {};
  for (const g of GAME_IDS) {
    const cur = s[g] ?? { firsts: {}, open: { league: 1, tournament: 1 }, leagues: {}, tours: {}, coopBoard: [] };
    next[g] = { ...cur, firsts: open > 1 ? { league: true, tournament: true, coop: true } : cur.firsts, open: { league: open, tournament: open } };
  }
  await write('nr.modes.v3', next);
}

/** the running character mission, every skin/weapon mission and today's missions: done (ready to claim) */
export async function finishMissions() {
  const q = await read<Partial<QuestSave>>('nr.quests.v1', {});
  const fill = <M extends { have: number; n: number } | null | undefined>(m: M): M => (m ? { ...m, have: m.n } : m);
  const chain = q.chain ? { ...q.chain, m: fill(q.chain.m) } : q.chain;
  const looks = Object.fromEntries(Object.entries(q.looks ?? {}).map(([c, v]) => [c, v ? { skin: { ...v.skin, m: fill(v.skin.m) }, weapon: { ...v.weapon, m: fill(v.weapon.m) } } : v]));
  const daily = q.daily ? { ...q.daily, list: q.daily.list.map((d) => ({ ...d, m: fill(d.m) })) } : q.daily;
  await write('nr.quests.v1', { ...q, chain, looks, daily });
}

/** n more pieces for the photos in album order (the next missing pieces) */
export async function addPieces(n: number) {
  const s = await read<AlbumsSave>('nr.albums.v1', { got: {}, placed: {}, done: [] });
  const got = { ...s.got };
  let left = n;
  for (const p of ALL_PHOTOS) {
    if (left <= 0) break;
    const have = new Set(got[p.id] ?? []);
    for (let i = 0; i < pieceCount(p) && left > 0; i++) if (!have.has(i)) { have.add(i); left--; }
    got[p.id] = [...have];
  }
  await write('nr.albums.v1', { ...s, got });
}

export const removeKeys = (keys: string[]) => AsyncStorage.multiRemove(keys);
/** every saved thing of the game (language, sound settings and the admin switch stay) */
export async function resetAll() {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('nr.') && !k.startsWith('nr.admin') && k !== 'nr.lang' && k !== 'nr.prefs.v1'));
}

export { reloadApp };
