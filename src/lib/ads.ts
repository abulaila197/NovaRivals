/**
 * Rewarded ads on the web build (testing only): no ad SDK there, so a short pretend ad always pays out.
 * The phone version is ads.native.ts.
 */
export async function initAds(): Promise<void> {}
export async function adsReady(): Promise<void> {}

/** plays one rewarded ad; 'earned' only when the player watched it to the end */
export async function showRewarded(): Promise<'earned' | 'closed' | 'none'> {
  await new Promise((r) => setTimeout(r, 1800));
  return 'earned';
}

/** true when the player's region needs a "Privacy choices" button (EEA/UK consent) */
export function privacyChoicesNeeded(): boolean {
  return false;
}
export async function showPrivacyChoices(): Promise<void> {}

/** Web: no ads */
export function setNoAdsNextStart(): Promise<void> { return Promise.resolve(); }
