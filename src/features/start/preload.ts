import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { THUMBS } from '@/features/albums/thumbs';
import { GAME_LIST } from '@/features/games/registry';
import { LOADING_PICTURES } from '@/features/loading/ModeLoading';

/**
 * Pictures read ahead, in tiers (Dec 20 plan "Loading and preloading"; Yazan 2026-12-13: pages stuttered as they
 * opened while their pictures were read for the first time):
 *  1. start: the splash WAITS for Home and the intro (backdrop, logo + its shadow and golden glow, the 4 stamps), so
 *     the intro never reads a picture while it plays (capped at START_CAP_MS: a slow phone still starts);
 *  2. at the splash, not waited for: every game card (scene + little board) and the 4 loading pages in the app's
 *     language (the first taps need them);
 *  3. idle, a few seconds after Home is up: the small album tiles.
 * Each game's own drawing pictures are tier 3 of the plan: read by the game loading page (loading/GameLoad) and freed
 * after you leave the game (engine/images). A picture that fails is simply read when it shows, as before.
 */
const START = [
  require('../../../assets/images/backdrop.webp'),
  require('../../../assets/images/logo-shadow.webp'),
  require('../../../assets/images/logo.webp'),
  require('../../../assets/images/logo-glow.webp'),
  require('../../../assets/stamps/bibo-shadow.webp'),
  require('../../../assets/stamps/quests-shadow.webp'),
  require('../../../assets/stamps/shop-shadow.webp'),
  require('../../../assets/stamps/albums-shadow.webp'),
] as number[];
const START_CAP_MS = 1500;

const uris = (mods: number[]) => mods.map((m) => { try { return Asset.fromModule(m).uri; } catch { return null; } }).filter((u): u is string => !!u);

/** tier 1: resolves when Home's pictures are in memory (or after START_CAP_MS) */
export function preloadStart(): Promise<void> {
  const read = Image.prefetch(uris(START), 'memory-disk').then(() => {}, () => {});
  return Promise.race([read, new Promise<void>((r) => setTimeout(r, START_CAP_MS))]);
}

/** tier 2 at the splash: game cards + loading pages */
export function preloadPictures(lang: 'en' | 'ar') {
  const mods: number[] = [...GAME_LIST.flatMap((g) => [g.cardBg, g.cardArt]), ...LOADING_PICTURES(lang)];
  Image.prefetch(uris(mods), 'memory-disk').catch(() => {});
}

/** tier 2 when the app is quiet: the album tiles */
export function preloadIdle() {
  Image.prefetch(uris(Object.values(THUMBS).map((t) => t.thumb)), 'memory-disk').catch(() => {});
}
