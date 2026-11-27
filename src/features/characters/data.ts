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
  { id: 'bibo', stars: 1, w: 594, h: 764, name: { en: 'Bibo', ar: 'بيبو' }, full: require('../../../assets/characters/full/bibo.webp'), stamp: require('../../../assets/characters/stamps/bibo.png'), grey: require('../../../assets/characters/stamps-grey/bibo.png'), head: 130, feet: 759, mult: 1, unlock: { kind: 'start' } },
  { id: 'linky', stars: 1, w: 415, h: 599, name: { en: 'Linky', ar: 'لينكي' }, full: require('../../../assets/characters/full/linky.webp'), stamp: require('../../../assets/characters/stamps/linky.png'), grey: require('../../../assets/characters/stamps-grey/linky.png'), head: 55, feet: 618, mult: 1, unlock: { kind: 'mission', steps: 8 } },
  { id: 'bloop', stars: 1, w: 416, h: 531, name: { en: 'Bloop', ar: 'بلوب' }, full: require('../../../assets/characters/full/bloop.webp'), stamp: require('../../../assets/characters/stamps/bloop.png'), grey: require('../../../assets/characters/stamps-grey/bloop.png'), head: 46, feet: 527, mult: 1, unlock: { kind: 'mission', steps: 5 } },
  { id: 'pixel', stars: 2, w: 393, h: 595, name: { en: 'Pixel', ar: 'بيكسل' }, full: require('../../../assets/characters/full/pixel.webp'), stamp: require('../../../assets/characters/stamps/pixel.png'), grey: require('../../../assets/characters/stamps-grey/pixel.png'), head: 45, feet: 606, mult: 1, unlock: { kind: 'mission', steps: 5 } },
  { id: 'sprocket', stars: 2, w: 576, h: 634, name: { en: 'Sprocket', ar: 'سبروكيت' }, full: require('../../../assets/characters/full/sprocket.webp'), stamp: require('../../../assets/characters/stamps/sprocket.png'), grey: require('../../../assets/characters/stamps-grey/sprocket.png'), head: 90, feet: 650, mult: 0.9, unlock: { kind: 'mission', steps: 7 } },
  { id: 'kit', stars: 2, w: 476, h: 595, name: { en: 'Kit', ar: 'كيت' }, full: require('../../../assets/characters/full/kit.webp'), stamp: require('../../../assets/characters/stamps/kit.png'), grey: require('../../../assets/characters/stamps-grey/kit.png'), head: 37, feet: 593, mult: 0.9, unlock: { kind: 'mission', steps: 6 } },
  { id: 'bulwark', stars: 3, w: 503, h: 568, name: { en: 'Bulwark', ar: 'بولوارك' }, full: require('../../../assets/characters/full/bulwark.webp'), stamp: require('../../../assets/characters/stamps/bulwark.png'), grey: require('../../../assets/characters/stamps-grey/bulwark.png'), head: 68, feet: 593, mult: 1.1, unlock: { kind: 'mission', steps: 6 } },
  { id: 'vex', stars: 3, w: 424, h: 656, name: { en: 'Vex', ar: 'فيكس' }, full: require('../../../assets/characters/full/vex.webp'), stamp: require('../../../assets/characters/stamps/vex.png'), grey: require('../../../assets/characters/stamps-grey/vex.png'), head: 14, feet: 676, mult: 1.1, unlock: { kind: 'mission', steps: 8 } },
  { id: 'nimbus', stars: 3, w: 488, h: 616, name: { en: 'Nimbus', ar: 'نيمبس' }, full: require('../../../assets/characters/full/nimbus.webp'), stamp: require('../../../assets/characters/stamps/nimbus.png'), grey: require('../../../assets/characters/stamps-grey/nimbus.png'), head: 74, feet: 677, mult: 1, unlock: { kind: 'mission', steps: 6 } },
  { id: 'ember', stars: 4, w: 468, h: 772, name: { en: 'Ember', ar: 'إمبر' }, full: require('../../../assets/characters/full/ember.webp'), stamp: require('../../../assets/characters/stamps/ember.png'), grey: require('../../../assets/characters/stamps-grey/ember.png'), head: 40, feet: 793, mult: 1.15, unlock: { kind: 'mission', steps: 8 } },
  { id: 'cortex', stars: 4, w: 482, h: 661, name: { en: 'Cortex', ar: 'كورتكس' }, full: require('../../../assets/characters/full/cortex.webp'), stamp: require('../../../assets/characters/stamps/cortex.png'), grey: require('../../../assets/characters/stamps-grey/cortex.png'), head: 13, feet: 658, mult: 1, unlock: { kind: 'mission', steps: 5 } },
  { id: 'zenith', stars: 4, w: 639, h: 705, name: { en: 'Zenith', ar: 'زينيث' }, full: require('../../../assets/characters/full/zenith.webp'), stamp: require('../../../assets/characters/stamps/zenith.png'), grey: require('../../../assets/characters/stamps-grey/zenith.png'), head: 20, feet: 705, mult: 1, unlock: { kind: 'mission', steps: 8 } },
  { id: 'argo', stars: 5, w: 531, h: 681, name: { en: 'Argo', ar: 'آرغو' }, full: require('../../../assets/characters/full/argo.webp'), stamp: require('../../../assets/characters/stamps/argo.png'), grey: require('../../../assets/characters/stamps-grey/argo.png'), head: 12, feet: 676, mult: 1, unlock: { kind: 'mission', steps: 7 } },
  { id: 'sovereign', stars: 5, w: 534, h: 756, name: { en: 'Sovereign', ar: 'سوفرين' }, full: require('../../../assets/characters/full/sovereign.webp'), stamp: require('../../../assets/characters/stamps/sovereign.png'), grey: require('../../../assets/characters/stamps-grey/sovereign.png'), head: 129, feet: 762, mult: 1, unlock: { kind: 'paid', price: '2.99 $' } },
  { id: 'halo', stars: 5, w: 666, h: 835, name: { en: 'Halo', ar: 'هالو' }, full: require('../../../assets/characters/full/halo.webp'), stamp: require('../../../assets/characters/stamps/halo.png'), grey: require('../../../assets/characters/stamps-grey/halo.png'), head: 100, feet: 835, mult: 1.12, unlock: { kind: 'paid', price: '2.99 $' } },
];

export const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c])) as Record<CharId, CharDef>;

/** 3 weapons per character, each its own (Yazan 2026-11-27); which are paid is decided after the art.
 * Placeholder look items until the Flow art arrives. `price` = real money, `mission` = earned. */
export type LookItem = { id: string; label: { en: string; ar: string }; unlock: 'free' | 'mission' | 'paid'; price?: string };

export const SKINS: LookItem[] = [
  { id: 'classic', label: { en: 'Classic', ar: 'كلاسيك' }, unlock: 'free' },
  { id: 'skin2', label: { en: 'Skin 2', ar: 'زي 2' }, unlock: 'mission' },
  { id: 'skin3', label: { en: 'Skin 3', ar: 'زي 3' }, unlock: 'paid', price: '1.99 $' },
  { id: 'skin4', label: { en: 'Skin 4', ar: 'زي 4' }, unlock: 'paid', price: '1.99 $' },
];

export const WEAPONS: LookItem[] = [
  { id: 'w1', label: { en: 'Starter', ar: 'البداية' }, unlock: 'free' },
  { id: 'w2', label: { en: 'Weapon 2', ar: 'سلاح 2' }, unlock: 'mission' },
  { id: 'w3', label: { en: 'Weapon 3', ar: 'سلاح 3' }, unlock: 'mission' },
];

/**
 * Colour choices (Yazan 2026-11-27): one row for the outfit (main colour area of the equipped skin) and one for the
 * equipped weapon. Index 0 = the art's own colours. Outfit recolouring needs the colour masks made from the Flow art.
 */
export const COLOURS = ['original', '#F2908F', '#F6D470', '#95CC80', '#7FC3E8', '#B9A0E8'] as const;

/** Random names for the dice button. */
export const RANDOM_NAMES = {
  en: ['Zizo', 'Captain Crumb', 'Sir Bolt', 'Noodle', 'Turbo Toast', 'Major Pickle', 'Waffle', 'Dr. Sprinkles', 'Boom Bean', 'Rocket Rex'],
  ar: ['زيزو', 'كابتن فتفوتة', 'سير برق', 'شعرية', 'توربو', 'ميجور مخلل', 'وافل', 'دكتور سكر', 'بوم', 'ريكس الصاروخ'],
};
