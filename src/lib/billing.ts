import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Purchases on the web build (testing only): no store there, so a "purchase" is granted at once and kept in this
 * browser. The phone version is billing.native.ts (RevenueCat).
 */
export type Owned = { ids: string[]; unlimited: boolean };
export type BuyResult = 'ok' | 'cancel' | 'error' | 'off';
const KEY = 'nr.shopdev.v1';
let listener: ((o: Owned) => void) | null = null;

async function read(): Promise<Owned> {
  try { const v = await AsyncStorage.getItem(KEY); return v ? (JSON.parse(v) as Owned) : { ids: [], unlimited: false }; } catch { return { ids: [], unlimited: false }; }
}

export const billingLive = true;
export async function initBilling(onChange: (o: Owned) => void): Promise<void> {
  listener = onChange;
  onChange(await read());
}
export async function loadPrices(_oneTime: string[], _subs: string[]): Promise<Record<string, string>> {
  return {};
}
export async function buy(id: string, isSub: boolean): Promise<BuyResult> {
  const o = await read();
  const next: Owned = isSub ? { ...o, unlimited: true } : { ...o, ids: o.ids.includes(id) ? o.ids : [...o.ids, id] };
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  listener?.(next);
  return 'ok';
}
export async function restore(): Promise<Owned | null> {
  const o = await read();
  listener?.(o);
  return o;
}
