import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { GAME_LIST } from '@/features/games/registry';
import { LOADING_PICTURES } from '@/features/loading/ModeLoading';

/**
 * While the NOVA splash is up, the pictures the first taps need are read and kept in memory (Yazan 2026-12-13: pages
 * stuttered as they opened while their pictures were read for the first time): every game card (scene + little board)
 * and the 4 loading pages with their titles in the app's language. Nothing waits for it; a picture that fails is
 * simply read when it shows, as before.
 */
export function preloadPictures(lang: 'en' | 'ar') {
  const mods: number[] = [...GAME_LIST.flatMap((g) => [g.cardBg, g.cardArt]), ...LOADING_PICTURES(lang)];
  const uris = mods.map((m) => { try { return Asset.fromModule(m).uri; } catch { return null; } }).filter((u): u is string => !!u);
  Image.prefetch(uris, 'memory-disk').catch(() => {});
}
