import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { adminFlags, onAdminFlags } from '@/features/admin/gate';
import { usePlayer } from '@/features/characters/store';
import { billingLive, buy as storeBuy, initBilling, loadPrices, restore as storeRestore, type BuyResult, type Owned } from '@/lib/billing';
import { ONE_TIME_IDS, PRODUCT_BY_ID, SUB_PRODUCT, type Product } from './products';

/**
 * What the player bought, as the store last said (saved on the phone so it works offline), the store's prices, and
 * buying/restoring. Bought characters and skins are handed to the player store (unlockChar / unlockLook) so the
 * rest of the app treats them like anything won by missions.
 */
type Ctx = {
  owned: Owned;
  /** Unlimited Sparks is active */
  unlimited: boolean;
  /** price text for a product: the store's (local currency) or the fallback */
  price: (p: Product) => string;
  has: (p: Product) => boolean;
  buy: (p: Product) => Promise<BuyResult>;
  /** null = the store could not be reached */
  restore: () => Promise<Owned | null>;
  live: boolean;
};
const C = createContext<Ctx | null>(null);
const KEY = 'nr.shop.v1';
const NONE: Owned = { ids: [], unlimited: false };

export function ShopProvider({ children }: { children: ReactNode }) {
  const [owned, setOwned] = useState<Owned>(NONE);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const { ready, player, unlockChar, unlockLook } = usePlayer();
  const got = useRef(false);
  // admin test switch: shows the Unlimited Sparks view on this phone without a purchase (nothing is bought)
  const [adminUnlimited, setAdminUnlimited] = useState(!!adminFlags().unlimited);
  useEffect(() => onAdminFlags((f) => setAdminUnlimited(!!f.unlimited)), []);
  const take = useCallback((o: Owned) => {
    got.current = true;
    setOwned(o);
    AsyncStorage.setItem(KEY, JSON.stringify(o)).catch(() => {});
  }, []);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => { if (v && !got.current) setOwned({ ...NONE, ...(JSON.parse(v) as Owned) }); })
      .catch(() => {})
      .finally(() => { initBilling(take); loadPrices(ONE_TIME_IDS, [SUB_PRODUCT.id]).then(setPrices); });
  }, [take]);
  // bought characters and skins become the player's (both calls do nothing when already owned)
  useEffect(() => {
    if (!ready) return;
    for (const id of owned.ids) {
      const p = PRODUCT_BY_ID[id];
      if (p?.kind === 'char') unlockChar(p.char);
      else if (p?.kind === 'skin') unlockLook(p.char, p.look);
    }
  }, [owned, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const price = useCallback((p: Product) => prices[p.id] ?? p.fallback, [prices]);
  // owned = bought, or already the player's any other way (admin page, a restored save), so the Shop never offers
  // what the player already has (Yazan 2026-12-06)
  const has = useCallback((p: Product) => {
    if (p.kind === 'sub') return owned.unlimited || adminUnlimited;
    if (owned.ids.includes(p.id)) return true;
    if (p.kind === 'char') return player.owned.includes(p.char);
    return !!player.chars[p.char]?.looks?.includes(p.look);
  }, [owned, adminUnlimited, player]);
  const buy = useCallback((p: Product) => storeBuy(p.id, p.kind === 'sub'), []);
  const restore = useCallback(async () => { const o = await storeRestore(); if (o) take(o); return o; }, [take]);
  const value = useMemo(() => ({ owned, unlimited: owned.unlimited || adminUnlimited, price, has, buy, restore, live: billingLive }), [owned, adminUnlimited, price, has, buy, restore]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useShop() {
  const v = useContext(C);
  if (!v) throw new Error('useShop outside ShopProvider');
  return v;
}
