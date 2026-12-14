import { Image } from 'expo-image';
import type { NewThing } from '@/features/games/NewThing';
import { SPRITES } from './sprites';

/**
 * Meteor Slash's new-thing tips (games/NewThing.tsx): the first time each special flies in, the run pauses on its card.
 * (A twin looks like a rock until it splits, so it has none.)
 */
const pic = (spr: string) => (s: number) => <Image source={SPRITES[spr]} style={{ width: s, height: s }} contentFit="contain" transition={0} />;
export const SLASH_TIPS: Record<string, NewThing> = {
  gold: { title: 'msTipGold', line: 'msTipGoldLine', art: pic('gold') },
  iron: { title: 'msTipIron', line: 'msTipIronLine', art: pic('iron-0') },
  ice: { title: 'msTipIce', line: 'msTipIceLine', art: pic('ice') },
  fire: { title: 'msTipFire', line: 'msTipFireLine', art: pic('fire') },
  swarm: { title: 'msTipSwarm', line: 'msTipSwarmLine', art: pic('swarm') },
  heart: { title: 'msTipHeart', line: 'msTipHeartLine', art: pic('heart') },
  frenzy: { title: 'msTipFrenzy', line: 'msTipFrenzyLine', art: pic('frenzy') },
  mine: { title: 'msTipMine', line: 'msTipMineLine', art: pic('mine') },
  core: { title: 'msTipCore', line: 'msTipCoreLine', art: pic('core') },
};
/** every meteor kind comes in any run (Yazan 2026-12-14): never a line in a game. How to play teaches most of them in
 * its lessons and shows the rest (SLASH_HOWTO) as pop-ups at its end */
export const SLASH_REGULAR = Object.keys(SLASH_TIPS);
export const SLASH_HOWTO = ['swarm', 'heart', 'frenzy'] as const;
