import { Platform } from 'react-native';
import mobileAds, { AdEventType, AdsConsent, AdsConsentPrivacyOptionsRequirementStatus, MaxAdContentRating, RewardedAd, RewardedAdEventType, TestIds } from 'react-native-google-mobile-ads';
import { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { AD_UNITS } from './keys';

/**
 * AdMob rewarded ads (Yazan 2026-12-03: only ads the player chooses to watch, no interstitials).
 * Google's consent form (UMP) is gathered first; ads are only requested once consent allows it.
 * On iPhone, Apple's "Allow tracking?" prompt follows, once, before the SDK starts (App Privacy says ads track).
 */

/** iPhone only: ask Apple's tracking question once; any answer is fine, ads still play without tracking */
async function askTracking(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const now = await getTrackingPermissionsAsync();
    if (now.status === 'undetermined' && now.canAskAgain) await requestTrackingPermissionsAsync();
  } catch {
    // older iOS without the prompt: nothing to ask
  }
}
const unit = () => {
  const real = Platform.OS === 'ios' ? AD_UNITS.ios : AD_UNITS.android;
  return __DEV__ || !real ? TestIds.REWARDED : real;
};

let ready: Promise<boolean> | null = null;
let privacyNeeded = false;

/** consent first, then the SDK; safe to call more than once */
export function initAds(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      try {
        const info = await AdsConsent.requestInfoUpdate();
        const after = info.canRequestAds ? info : await AdsConsent.loadAndShowConsentFormIfRequired();
        privacyNeeded = after.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
        if (!after.canRequestAds) return false;
      } catch {
        // no consent service (offline): ads are tried again on the next start
      }
      await askTracking();
      try {
        // the app is rated 13+ (Yazan 2026-12-03): keep ads to Teen content and below
        await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.T });
        await mobileAds().initialize();
        return true;
      } catch {
        return false;
      }
    })();
  }
  return ready.then(() => {});
}

/** plays one rewarded ad; 'earned' only when the player watched it to the end, 'none' when no ad could load */
export async function showRewarded(): Promise<'earned' | 'closed' | 'none'> {
  if (!ready) initAds();
  const ok = await ready;
  if (!ok) return 'none';
  return new Promise((resolve) => {
    const ad = RewardedAd.createForAdRequest(unit());
    let earned = false;
    let done = false;
    const offs: (() => void)[] = [];
    const finish = (r: 'earned' | 'closed' | 'none') => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      offs.forEach((f) => f());
      resolve(r);
    };
    // no ad within 15 s: give up rather than leave the player waiting
    const timer = setTimeout(() => finish('none'), 15000);
    offs.push(ad.addAdEventListener(RewardedAdEventType.LOADED, () => { clearTimeout(timer); ad.show().catch(() => finish('none')); }));
    offs.push(ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; }));
    offs.push(ad.addAdEventListener(AdEventType.CLOSED, () => finish(earned ? 'earned' : 'closed')));
    offs.push(ad.addAdEventListener(AdEventType.ERROR, () => finish(earned ? 'earned' : 'none')));
    ad.load();
  });
}

export function privacyChoicesNeeded(): boolean {
  return privacyNeeded;
}
export async function showPrivacyChoices(): Promise<void> {
  try { await AdsConsent.showPrivacyOptionsForm(); } catch { /* nothing to show */ }
}
