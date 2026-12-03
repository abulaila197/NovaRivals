import { Platform } from 'react-native';
import Purchases, { PRODUCT_CATEGORY, type CustomerInfo } from 'react-native-purchases';
import { RC_KEYS, UNLIMITED_ENTITLEMENT } from './keys';

/**
 * Real-money purchases through RevenueCat (Google Play + App Store). The store is the truth for what the player
 * owns: every change (a buy, a restore, a renewal, a lapse) comes back as CustomerInfo and is handed to onChange.
 */
export type Owned = { ids: string[]; unlimited: boolean };
export type BuyResult = 'ok' | 'cancel' | 'error' | 'off';

const key = Platform.OS === 'ios' ? RC_KEYS.ios : RC_KEYS.android;
/** false until the RevenueCat keys are filled in (store setup) */
export const billingLive = !!key;
let started = false;

// Google Play subscription ids come back as "subscription:base-plan"; keep the subscription part
const base = (id: string) => id.split(':')[0];
const toOwned = (c: CustomerInfo): Owned => ({ ids: c.allPurchasedProductIdentifiers.map(base), unlimited: !!c.entitlements.active[UNLIMITED_ENTITLEMENT] });

export async function initBilling(onChange: (o: Owned) => void): Promise<void> {
  if (!billingLive || started) return;
  started = true;
  try {
    Purchases.configure({ apiKey: key });
    Purchases.addCustomerInfoUpdateListener((c) => onChange(toOwned(c)));
    onChange(toOwned(await Purchases.getCustomerInfo()));
  } catch {
    // offline: what the phone saved last time stays
  }
}

/** the store's own price text (in the player's currency) for each id it knows */
export async function loadPrices(oneTime: string[], subs: string[]): Promise<Record<string, string>> {
  if (!billingLive) return {};
  const out: Record<string, string> = {};
  try {
    const [a, b] = await Promise.all([
      Purchases.getProducts(oneTime, PRODUCT_CATEGORY.NON_SUBSCRIPTION),
      Purchases.getProducts(subs, PRODUCT_CATEGORY.SUBSCRIPTION),
    ]);
    for (const p of [...a, ...b]) out[base(p.identifier)] = p.priceString;
  } catch { /* offline */ }
  return out;
}

export async function buy(id: string, isSub: boolean): Promise<BuyResult> {
  if (!billingLive) return 'off';
  try {
    const list = await Purchases.getProducts([id], isSub ? PRODUCT_CATEGORY.SUBSCRIPTION : PRODUCT_CATEGORY.NON_SUBSCRIPTION);
    if (!list.length) return 'error';
    await Purchases.purchaseStoreProduct(list[0]);
    return 'ok';
  } catch (e) {
    return (e as { userCancelled?: boolean })?.userCancelled ? 'cancel' : 'error';
  }
}

/** asks the store again for everything bought on this account (new phone, reinstall) */
export async function restore(): Promise<Owned | null> {
  if (!billingLive) return null;
  try { return toOwned(await Purchases.restorePurchases()); } catch { return null; }
}
