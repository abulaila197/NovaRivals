import type { CharId } from '@/features/characters/data';
import { HERO_K } from './tune';

/**
 * Where each character's feet are in its jump pose, in world units from the middle of the picture, facing right
 * (the lowest 6 % of the picture, measured from assets/characters/jump by tools/sky-tower/feet.py). A bounce counts
 * only when these feet are over the plank (Yazan 2026-12-02: feet must really touch the wood). Measured at a
 * 70-unit-tall character; feetOf scales them to HERO_H.
 */
const FEET70: Record<CharId, [number, number]> = {
  argo: [-14.8, 6.8],
  bibo: [-16.0, 4.2],
  bloop: [-16.9, 9.8],
  bulwark: [-20.9, 6.2],
  cortex: [-15.9, 11.2],
  ember: [-18.4, 8.1],
  halo: [-3.0, 18.5],
  kit: [-11.1, 18.1],
  linky: [-1.7, 5.0],
  nimbus: [-11.8, 6.8],
  pixel: [-13.3, 17.8],
  sovereign: [-12.2, 13.4],
  sprocket: [-4.7, 13.7],
  vex: [-2.5, 2.3],
  zenith: [-13.3, 9.8],
};

/** this character's feet at the current character size */
export const feetOf = (c: CharId): [number, number] => [FEET70[c][0] * HERO_K, FEET70[c][1] * HERO_K];
