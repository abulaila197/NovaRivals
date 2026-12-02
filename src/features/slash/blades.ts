import type { CharId } from '@/features/characters/data';
import { CHAR_BY_ID } from '@/features/characters/data';

/**
 * Each character's blade in Meteor Slash (Yazan 2026-12-02: built from the character's own colours, design and rival
 * effect, cooler with more stars; approved preview newapp/previews/blades-v2, builder tools/meteor-slash/blades.html).
 * The ribbon is drawn as layers along the swipe (widest first); bits fly off the swipe and out of every cut; 2+ stars
 * get a tip sparkle, 4+ stars a cut flash ring, 5 stars a white burst too (both baked into the cut sprite).
 *
 * Widths are in preview units (a meteor is 34 there): the field scales them to the screen.
 */
export type BladeLayer = { w: number; c: string; o?: number; off?: number };
export type Blade = { id: CharId; stars: number; base: number; layers: BladeLayer[]; glow: string; bits: number; burst: number; tip: boolean; cut: boolean };

const L = (w: number, c: string, o?: number, off?: number): BladeLayer => ({ w, c, o, off });

/** ribbon layers per character (the in-app version of each blade's drawing) */
const LAYERS: Record<CharId, BladeLayer[]> = {
  bibo: [L(1.5, '#3FD6C0', 0.35), L(1, '#FFFFFF'), L(0.35, '#7FEADB')],
  linky: [L(1.5, '#F26B3A', 0.35), L(1, '#F26B3A'), L(0.62, '#2FB8B0', 0.5), L(0.35, '#FFE8C8')],
  bloop: [L(1.5, '#3DBFB0', 0.35), L(1.1, '#E8B830'), L(1, '#3DBFB0'), L(0.6, '#8FE3D8')],
  pixel: [L(1.5, '#7E4BC4', 0.3), L(1.15, '#7E4BC4'), L(0.75, '#9BD15A'), L(0.35, '#D9F0B0')],
  sprocket: [L(1.5, '#F28C28', 0.35), L(1.1, '#F28C28'), L(0.85, '#7CC49A'), L(0.35, '#F3E6C4')],
  kit: [L(1.5, '#F2892E', 0.35), L(1.1, '#F2892E'), L(0.55, '#FFD23F'), L(0.16, '#2B2B2B')],
  bulwark: [L(1.75, '#F5C518', 0.3), L(1.35, '#2E343A'), L(1.2, '#8A939C'), L(0.55, '#F5C518'), L(0.2, '#1E1E1E')],
  vex: [L(1.5, '#9B6BE0', 0.35), L(1.12, '#3B2A6B'), L(1, '#B9A3E8'), L(0.38, '#FFFFFF')],
  nimbus: [L(1.5, '#5CC8F0', 0.35), L(1.14, '#2E5E8C'), L(1, '#FFFFFF'), L(0.3, '#8FDDF7')],
  // three claw ribbons: black armour with a molten orange line inside
  ember: [-10, 0, 10].flatMap((o) => [L(0.95, '#FF8A1F', 0.4, o), L(0.72, '#1C1A1E', 1, o), L(0.34, '#FF8A1F', 1, o), L(0.12, '#FFE3B8', 1, o)]),
  // after-images and the magenta scarf behind a steel katana edge
  cortex: [L(0.9, '#D63F8C', 0.3, 12), L(0.9, '#9AA3B5', 0.3, -12), L(0.55, '#B8306F', 1, 9), L(1.2, '#FF5FA8', 0.35), L(1.02, '#4A5160'), L(0.8, '#DDE3EE'), L(0.22, '#FFFFFF')],
  zenith: [L(1.5, '#4FE0F0', 0.3), L(1.12, '#E8B84A'), L(1, '#1E2A55'), L(0.45, '#3A2F7A', 0.8), L(0.22, '#BFF7FF')],
  argo: [L(1.76, '#3FD8F0', 0.35), L(1.23, '#0F1E33'), L(1.1, '#2F6FA0'), L(0.62, '#7FE6F7', 0.7), L(0.3, '#FFFFFF')],
  sovereign: [L(1.85, '#15131A', 0.3, 6), L(1.65, '#F2C230', 0.35), L(1.27, '#F2C230'), L(0.99, '#15131A'), L(0.35, '#E8344A'), L(0.11, '#FFC2C8')],
  halo: [L(1.87, '#E8C060', 0.45), L(1.41, '#E8C060'), L(1.23, '#C8283C'), L(0.9, '#FFF8F0'), L(0.24, '#FFE9A8')],
};
const GLOW: Record<CharId, string> = {
  bibo: '#3FD6C0', linky: '#F26B3A', bloop: '#3DBFB0', pixel: '#7E4BC4', sprocket: '#F28C28', kit: '#F2892E', bulwark: '#F5C518', vex: '#9B6BE0', nimbus: '#5CC8F0',
  ember: '#FF8A1F', cortex: '#D63F8C', zenith: '#4FE0F0', argo: '#3FD8F0', sovereign: '#F2C230', halo: '#E8C060',
};
/** echo ribbons for 4+ stars, in the blade's glow colour */
const echo = (c: string) => [L(0.7, c, 0.3, 8), L(0.7, c, 0.3, -8)];
/** bits along a 260-unit swipe and out of each cut, by stars */
const POWER: Record<number, { bits: number; burst: number }> = { 1: { bits: 5, burst: 4 }, 2: { bits: 9, burst: 6 }, 3: { bits: 14, burst: 8 }, 4: { bits: 20, burst: 12 }, 5: { bits: 30, burst: 18 } };
const NO_CUT: CharId[] = ['pixel', 'sprocket', 'kit'];
const NO_TIP: CharId[] = ['bibo', 'linky', 'bloop'];

export function bladeOf(id: CharId): Blade {
  const st = CHAR_BY_ID[id].stars;
  const layers = LAYERS[id];
  return {
    id, stars: st, glow: GLOW[id],
    // preview: ribbon width 7 + 1.1 per star (Bulwark's and the 5 stars' heavier blades are in their layer widths)
    base: 7 + st * 1.1,
    layers: st >= 4 ? [...echo(GLOW[id]), ...layers] : layers,
    bits: POWER[st].bits, burst: POWER[st].burst, tip: !NO_TIP.includes(id), cut: !NO_CUT.includes(id),
  };
}

/** the blade sprites (tools/meteor-slash/blades.js) */
export const BLADE_ART: Record<string, number> = {
  'bit-argo-0': require('../../../assets/images/slash/blade/bit-argo-0.webp'),
  'bit-argo-1': require('../../../assets/images/slash/blade/bit-argo-1.webp'),
  'bit-argo-2': require('../../../assets/images/slash/blade/bit-argo-2.webp'),
  'bit-bibo-0': require('../../../assets/images/slash/blade/bit-bibo-0.webp'),
  'bit-bibo-1': require('../../../assets/images/slash/blade/bit-bibo-1.webp'),
  'bit-bibo-2': require('../../../assets/images/slash/blade/bit-bibo-2.webp'),
  'bit-bloop-0': require('../../../assets/images/slash/blade/bit-bloop-0.webp'),
  'bit-bloop-1': require('../../../assets/images/slash/blade/bit-bloop-1.webp'),
  'bit-bloop-2': require('../../../assets/images/slash/blade/bit-bloop-2.webp'),
  'bit-bulwark-0': require('../../../assets/images/slash/blade/bit-bulwark-0.webp'),
  'bit-bulwark-1': require('../../../assets/images/slash/blade/bit-bulwark-1.webp'),
  'bit-bulwark-2': require('../../../assets/images/slash/blade/bit-bulwark-2.webp'),
  'bit-cortex-0': require('../../../assets/images/slash/blade/bit-cortex-0.webp'),
  'bit-cortex-1': require('../../../assets/images/slash/blade/bit-cortex-1.webp'),
  'bit-cortex-2': require('../../../assets/images/slash/blade/bit-cortex-2.webp'),
  'bit-ember-0': require('../../../assets/images/slash/blade/bit-ember-0.webp'),
  'bit-ember-1': require('../../../assets/images/slash/blade/bit-ember-1.webp'),
  'bit-ember-2': require('../../../assets/images/slash/blade/bit-ember-2.webp'),
  'bit-halo-0': require('../../../assets/images/slash/blade/bit-halo-0.webp'),
  'bit-halo-1': require('../../../assets/images/slash/blade/bit-halo-1.webp'),
  'bit-halo-2': require('../../../assets/images/slash/blade/bit-halo-2.webp'),
  'bit-kit-0': require('../../../assets/images/slash/blade/bit-kit-0.webp'),
  'bit-kit-1': require('../../../assets/images/slash/blade/bit-kit-1.webp'),
  'bit-kit-2': require('../../../assets/images/slash/blade/bit-kit-2.webp'),
  'bit-linky-0': require('../../../assets/images/slash/blade/bit-linky-0.webp'),
  'bit-linky-1': require('../../../assets/images/slash/blade/bit-linky-1.webp'),
  'bit-linky-2': require('../../../assets/images/slash/blade/bit-linky-2.webp'),
  'bit-nimbus-0': require('../../../assets/images/slash/blade/bit-nimbus-0.webp'),
  'bit-nimbus-1': require('../../../assets/images/slash/blade/bit-nimbus-1.webp'),
  'bit-nimbus-2': require('../../../assets/images/slash/blade/bit-nimbus-2.webp'),
  'bit-pixel-0': require('../../../assets/images/slash/blade/bit-pixel-0.webp'),
  'bit-pixel-1': require('../../../assets/images/slash/blade/bit-pixel-1.webp'),
  'bit-pixel-2': require('../../../assets/images/slash/blade/bit-pixel-2.webp'),
  'bit-sovereign-0': require('../../../assets/images/slash/blade/bit-sovereign-0.webp'),
  'bit-sovereign-1': require('../../../assets/images/slash/blade/bit-sovereign-1.webp'),
  'bit-sovereign-2': require('../../../assets/images/slash/blade/bit-sovereign-2.webp'),
  'bit-sprocket-0': require('../../../assets/images/slash/blade/bit-sprocket-0.webp'),
  'bit-sprocket-1': require('../../../assets/images/slash/blade/bit-sprocket-1.webp'),
  'bit-sprocket-2': require('../../../assets/images/slash/blade/bit-sprocket-2.webp'),
  'bit-vex-0': require('../../../assets/images/slash/blade/bit-vex-0.webp'),
  'bit-vex-1': require('../../../assets/images/slash/blade/bit-vex-1.webp'),
  'bit-vex-2': require('../../../assets/images/slash/blade/bit-vex-2.webp'),
  'bit-zenith-0': require('../../../assets/images/slash/blade/bit-zenith-0.webp'),
  'bit-zenith-1': require('../../../assets/images/slash/blade/bit-zenith-1.webp'),
  'bit-zenith-2': require('../../../assets/images/slash/blade/bit-zenith-2.webp'),
  'cut-argo': require('../../../assets/images/slash/blade/cut-argo.webp'),
  'cut-bibo': require('../../../assets/images/slash/blade/cut-bibo.webp'),
  'cut-bloop': require('../../../assets/images/slash/blade/cut-bloop.webp'),
  'cut-bulwark': require('../../../assets/images/slash/blade/cut-bulwark.webp'),
  'cut-cortex': require('../../../assets/images/slash/blade/cut-cortex.webp'),
  'cut-ember': require('../../../assets/images/slash/blade/cut-ember.webp'),
  'cut-halo': require('../../../assets/images/slash/blade/cut-halo.webp'),
  'cut-linky': require('../../../assets/images/slash/blade/cut-linky.webp'),
  'cut-nimbus': require('../../../assets/images/slash/blade/cut-nimbus.webp'),
  'cut-sovereign': require('../../../assets/images/slash/blade/cut-sovereign.webp'),
  'cut-vex': require('../../../assets/images/slash/blade/cut-vex.webp'),
  'cut-zenith': require('../../../assets/images/slash/blade/cut-zenith.webp'),
  'tip-argo': require('../../../assets/images/slash/blade/tip-argo.webp'),
  'tip-bulwark': require('../../../assets/images/slash/blade/tip-bulwark.webp'),
  'tip-cortex': require('../../../assets/images/slash/blade/tip-cortex.webp'),
  'tip-ember': require('../../../assets/images/slash/blade/tip-ember.webp'),
  'tip-halo': require('../../../assets/images/slash/blade/tip-halo.webp'),
  'tip-kit': require('../../../assets/images/slash/blade/tip-kit.webp'),
  'tip-nimbus': require('../../../assets/images/slash/blade/tip-nimbus.webp'),
  'tip-pixel': require('../../../assets/images/slash/blade/tip-pixel.webp'),
  'tip-sovereign': require('../../../assets/images/slash/blade/tip-sovereign.webp'),
  'tip-sprocket': require('../../../assets/images/slash/blade/tip-sprocket.webp'),
  'tip-vex': require('../../../assets/images/slash/blade/tip-vex.webp'),
  'tip-zenith': require('../../../assets/images/slash/blade/tip-zenith.webp'),
};
