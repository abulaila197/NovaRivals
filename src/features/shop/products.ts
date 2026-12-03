import { CHARACTERS, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';

/**
 * Everything sold for real money (Yazan 2026-11-27 / 2026-12-03): the paid skins (2 $ each), Sovereign and Halo
 * (5 $ each, bought once) and Unlimited Sparks (3 $ a month). The ids are the ones to create in Google Play / App
 * Store Connect and in RevenueCat. Prices on screen come from the store (the player's own currency); `fallback` is
 * shown only until the store answers.
 */
export type Product =
  | { id: string; kind: 'char'; char: CharId; fallback: string }
  | { id: string; kind: 'skin'; char: CharId; look: string; fallback: string }
  | { id: string; kind: 'sub'; fallback: string };

export const UNLIMITED_ID = 'nr_unlimited_monthly';
export const charProductId = (c: CharId) => `nr_char_${c}`;
export const skinProductId = (c: CharId, look: string) => `nr_skin_${c}_${look}`;

export const CHAR_PRODUCTS: Product[] = CHARACTERS.filter((c) => c.unlock.kind === 'paid').map((c) => ({ id: charProductId(c.id), kind: 'char', char: c.id, fallback: '$4.99' }));
export const SKIN_PRODUCTS: Product[] = CHARACTERS.flatMap((c) =>
  (LOOKS[c.id]?.skins ?? []).filter((l) => l.unlock === 'paid').map((l): Product => ({ id: skinProductId(c.id, l.id), kind: 'skin', char: c.id, look: l.id, fallback: '$1.99' })),
);
export const SUB_PRODUCT: Product = { id: UNLIMITED_ID, kind: 'sub', fallback: '$2.99' };
export const ONE_TIME_IDS = [...CHAR_PRODUCTS, ...SKIN_PRODUCTS].map((p) => p.id);
export const PRODUCT_BY_ID: Record<string, Product> = Object.fromEntries([...CHAR_PRODUCTS, ...SKIN_PRODUCTS, SUB_PRODUCT].map((p) => [p.id, p]));
