import type { ImageSource } from 'expo-image';

export type CharId =
  | 'bibo' | 'cortex' | 'pixel' | 'bloop' | 'nimbus' | 'bulwark' | 'kit'
  | 'sprocket' | 'sovereign' | 'argo' | 'ember' | 'vex' | 'linky' | 'zenith' | 'halo';

export type Unlock = { kind: 'start' } | { kind: 'mission'; steps: number } | { kind: 'paid'; price: string };

export type CharDef = {
  id: CharId;
  name: { en: string; ar: string };
  full: ImageSource;
  stamp: ImageSource;
  /** greyed copy for locked characters (native has no cross-platform grayscale filter) */
  grey: ImageSource;
  /** size of the full picture (px) */
  w: number;
  h: number;
  /** head and feet lines in the full picture (px), so every character stands the same height */
  head: number;
  feet: number;
  /** per-character height tweak agreed with Yazan (cast sheet) */
  mult: number;
  unlock: Unlock;
  /** power rank, 1 to 5 (Yazan 2026-11-27) */
  stars: 1 | 2 | 3 | 4 | 5;
};

// Order = by power stars, weakest first (Yazan 2026-11-27). Unlock missions and prices are placeholders until they are agreed.
export const CHARACTERS: CharDef[] = [
  { id: 'bibo', stars: 1, w: 594, h: 764, name: { en: 'Bibo', ar: 'بيبو' }, full: require('../../../assets/characters/full/bibo.webp'), stamp: require('../../../assets/characters/stamps/bibo.webp'), grey: require('../../../assets/characters/stamps-grey/bibo.webp'), head: 130, feet: 759, mult: 1, unlock: { kind: 'start' } },
  { id: 'linky', stars: 1, w: 415, h: 599, name: { en: 'Linky', ar: 'لينكي' }, full: require('../../../assets/characters/full/linky.webp'), stamp: require('../../../assets/characters/stamps/linky.webp'), grey: require('../../../assets/characters/stamps-grey/linky.webp'), head: 55, feet: 618, mult: 1, unlock: { kind: 'mission', steps: 8 } },
  { id: 'bloop', stars: 1, w: 416, h: 531, name: { en: 'Bloop', ar: 'بلوب' }, full: require('../../../assets/characters/full/bloop.webp'), stamp: require('../../../assets/characters/stamps/bloop.webp'), grey: require('../../../assets/characters/stamps-grey/bloop.webp'), head: 46, feet: 527, mult: 1, unlock: { kind: 'mission', steps: 5 } },
  { id: 'pixel', stars: 2, w: 393, h: 595, name: { en: 'Pixel', ar: 'بيكسل' }, full: require('../../../assets/characters/full/pixel.webp'), stamp: require('../../../assets/characters/stamps/pixel.webp'), grey: require('../../../assets/characters/stamps-grey/pixel.webp'), head: 45, feet: 606, mult: 1, unlock: { kind: 'mission', steps: 5 } },
  { id: 'sprocket', stars: 2, w: 576, h: 634, name: { en: 'Sprocket', ar: 'سبروكيت' }, full: require('../../../assets/characters/full/sprocket.webp'), stamp: require('../../../assets/characters/stamps/sprocket.webp'), grey: require('../../../assets/characters/stamps-grey/sprocket.webp'), head: 90, feet: 650, mult: 0.9, unlock: { kind: 'mission', steps: 7 } },
  { id: 'kit', stars: 2, w: 476, h: 595, name: { en: 'Kit', ar: 'كيت' }, full: require('../../../assets/characters/full/kit.webp'), stamp: require('../../../assets/characters/stamps/kit.webp'), grey: require('../../../assets/characters/stamps-grey/kit.webp'), head: 37, feet: 593, mult: 0.9, unlock: { kind: 'mission', steps: 6 } },
  { id: 'bulwark', stars: 3, w: 503, h: 568, name: { en: 'Bulwark', ar: 'بولوارك' }, full: require('../../../assets/characters/full/bulwark.webp'), stamp: require('../../../assets/characters/stamps/bulwark.webp'), grey: require('../../../assets/characters/stamps-grey/bulwark.webp'), head: 68, feet: 593, mult: 1.1, unlock: { kind: 'mission', steps: 6 } },
  { id: 'vex', stars: 3, w: 424, h: 656, name: { en: 'Vex', ar: 'فيكس' }, full: require('../../../assets/characters/full/vex.webp'), stamp: require('../../../assets/characters/stamps/vex.webp'), grey: require('../../../assets/characters/stamps-grey/vex.webp'), head: 14, feet: 676, mult: 1.1, unlock: { kind: 'mission', steps: 8 } },
  { id: 'nimbus', stars: 3, w: 488, h: 616, name: { en: 'Nimbus', ar: 'نيمبس' }, full: require('../../../assets/characters/full/nimbus.webp'), stamp: require('../../../assets/characters/stamps/nimbus.webp'), grey: require('../../../assets/characters/stamps-grey/nimbus.webp'), head: 74, feet: 677, mult: 1, unlock: { kind: 'mission', steps: 6 } },
  { id: 'ember', stars: 4, w: 468, h: 772, name: { en: 'Ember', ar: 'إمبر' }, full: require('../../../assets/characters/full/ember.webp'), stamp: require('../../../assets/characters/stamps/ember.webp'), grey: require('../../../assets/characters/stamps-grey/ember.webp'), head: 40, feet: 793, mult: 1.15, unlock: { kind: 'mission', steps: 8 } },
  { id: 'cortex', stars: 4, w: 482, h: 661, name: { en: 'Cortex', ar: 'كورتكس' }, full: require('../../../assets/characters/full/cortex.webp'), stamp: require('../../../assets/characters/stamps/cortex.webp'), grey: require('../../../assets/characters/stamps-grey/cortex.webp'), head: 13, feet: 658, mult: 1, unlock: { kind: 'mission', steps: 5 } },
  { id: 'zenith', stars: 4, w: 639, h: 705, name: { en: 'Zenith', ar: 'زينيث' }, full: require('../../../assets/characters/full/zenith.webp'), stamp: require('../../../assets/characters/stamps/zenith.webp'), grey: require('../../../assets/characters/stamps-grey/zenith.webp'), head: 20, feet: 705, mult: 1, unlock: { kind: 'mission', steps: 8 } },
  { id: 'argo', stars: 5, w: 531, h: 681, name: { en: 'Argo', ar: 'آرغو' }, full: require('../../../assets/characters/full/argo.webp'), stamp: require('../../../assets/characters/stamps/argo.webp'), grey: require('../../../assets/characters/stamps-grey/argo.webp'), head: 12, feet: 676, mult: 1, unlock: { kind: 'mission', steps: 7 } },
  { id: 'sovereign', stars: 5, w: 534, h: 756, name: { en: 'Sovereign', ar: 'سوفرين' }, full: require('../../../assets/characters/full/sovereign.webp'), stamp: require('../../../assets/characters/stamps/sovereign.webp'), grey: require('../../../assets/characters/stamps-grey/sovereign.webp'), head: 129, feet: 762, mult: 1, unlock: { kind: 'paid', price: '5 $' } },
  { id: 'halo', stars: 5, w: 666, h: 835, name: { en: 'Halo', ar: 'هالو' }, full: require('../../../assets/characters/full/halo.webp'), stamp: require('../../../assets/characters/stamps/halo.webp'), grey: require('../../../assets/characters/stamps-grey/halo.webp'), head: 100, feet: 835, mult: 1.12, unlock: { kind: 'paid', price: '5 $' } },
];

export const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c])) as Record<CharId, CharDef>;

/**
 * Skins and weapons per character live in looks.ts (generated by tools/make_looks.py): Classic + 4 skin scenes, 3 weapons,
 * each with its unlock (missions; 7 paid skins at 2 $) and bonus. Colours were dropped (Yazan 2026-11-27).
 */

/**
 * Economy (Yazan 2026-11-27). Sparks recharge 1 per N minutes, set by the character shown on home: 15/13/11/9/7 min for
 * 1-5 stars, 5 min for the paid characters (Sovereign, Halo; 5 $ each). Unlimited Sparks subscription: 3 $ a month.
 * Special effects, their motion and durations come after the first game.
 */
export const RECHARGE_MIN: Record<number, number> = { 1: 15, 2: 13, 3: 11, 4: 9, 5: 7 };
export const PAID_RECHARGE_MIN = 5;
export const SPARKS_SUB_PRICE = '3 $';
export function rechargeMinutes(id: CharId) {
  const c = CHAR_BY_ID[id];
  return c.unlock.kind === 'paid' ? PAID_RECHARGE_MIN : RECHARGE_MIN[c.stars];
}

/** Random names for the dice button. */
export const RANDOM_NAMES = {
  en: ['Zizo', 'Captain Crumb', 'Sir Bolt', 'Noodle', 'Turbo Toast', 'Major Pickle', 'Waffle', 'Dr. Sprinkles', 'Boom Bean', 'Rocket Rex'],
  ar: ['زيزو', 'كابتن فتفوتة', 'سير برق', 'شعرية', 'توربو', 'ميجور مخلل', 'وافل', 'دكتور سكر', 'بوم', 'ريكس الصاروخ'],
};
