import { Platform } from 'react-native';
import { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } from 'react-native-google-mobile-ads';
import { bootMark } from '@/features/start/bootLog';
import { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { LevelPlay, LevelPlayInitRequest, LevelPlayPrivacySettings, LevelPlayRewardedAd } from 'unity-levelplay-mediation';
import { LEVELPLAY } from './keys';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Admin: the next app start skips the ads (start-up test); cleared by that start */
const NO_ADS_NEXT = 'nr.admin.noAdsNext';
export function setNoAdsNextStart() { return AsyncStorage.setItem(NO_ADS_NEXT, '1').catch(() => {}); }

/**
 * Rewarded ads through Unity LevelPlay (Yazan 2026-12-08: AdMob never approved the account, AppLovin closed sign-ups).
 * Only ads the player chooses to watch, no interstitials (Yazan 2026-12-03).
 * Order at start: Google's consent form (UMP, EEA/UK only) -> its answer handed to LevelPlay -> Apple's
 * "Allow tracking?" prompt (iPhone, once) -> LevelPlay starts. The Google package now only supplies that consent form.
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

const app = () => (Platform.OS === 'ios' ? LEVELPLAY.ios : LEVELPLAY.android);

let privacyNeeded = false;

/** EEA/UK players: LevelPlay only personalises ads when the consent form said yes; elsewhere nothing to pass on */
async function passConsent(): Promise<void> {
  try {
    if (!(await AdsConsent.getGdprApplies())) return;
    const c = await AdsConsent.getUserChoices();
    await LevelPlayPrivacySettings.setGDPRConsent(c.storeAndAccessInformationOnDevice && c.selectPersonalisedAds);
  } catch {
    // no answer readable: treat as no consent
    try { await LevelPlayPrivacySettings.setGDPRConsent(false); } catch { /* SDK missing */ }
  }
}

let ready: Promise<boolean> | null = null;

/** consent first, then the SDK; safe to call more than once */
export function initAds(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      try {
        const info = await AdsConsent.requestInfoUpdate();
        const after = info.canRequestAds ? info : await AdsConsent.loadAndShowConsentFormIfRequired();
        privacyNeeded = after.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
      } catch {
        // no consent service (offline or no form set up): LevelPlay gets 'no consent' where it applies
      }
      bootMark('ads: consent checked');
      await passConsent();
      // the app is rated 13+ (Yazan 2026-12-03), not made for children
      try { await LevelPlayPrivacySettings.setCOPPA(false); } catch { /* ignore */ }
      await askTracking();
      return new Promise<boolean>((resolve) => {
        LevelPlay.init(LevelPlayInitRequest.builder(app()).build(), {
          onInitSuccess: () => { bootMark('ads: SDK started'); resolve(true); load(); },
          onInitFailed: () => { bootMark('ads: SDK start failed'); ready = null; resolve(false); },
        }).catch(() => { ready = null; resolve(false); });
      });
    })();
  }
  return ready.then(() => {});
}

/**
 * Dec 20 (Yazan's pick: the ads start under the splash): resolves once the SDK has started AND the first ad finished
 * loading (or either failed), so the heavy first load (the ad's web view) happens behind the still splash.
 */
export async function adsReady(): Promise<void> {
  // Admin test (Dec 22): one start with no ads at all, to compare start-up reports with and without them
  try {
    if ((await AsyncStorage.getItem(NO_ADS_NEXT)) === '1') {
      await AsyncStorage.removeItem(NO_ADS_NEXT);
      bootMark('ads: skipped this start (Admin test)');
      return;
    }
  } catch { /* storage error: start ads as usual */ }
  return initAds().then(() => ready!).then((ok) => (ok ? load().then((got) => bootMark(got ? 'ads: first ad loaded' : 'ads: no ad loaded')) : undefined)).catch(() => {});
}

/**
 * One rewarded ad object for the whole app, loaded ahead so the next tap plays at once.
 * LevelPlay keeps a loaded ad until it is shown; after each show the next one loads.
 */
let ad: LevelPlayRewardedAd | null = null;
type Waiter = (r: 'earned' | 'closed' | 'none') => void;
let state: { loaded: boolean; loading: boolean; onLoad: ((ok: boolean) => void)[]; showing: Waiter | null; earned: boolean } = {
  loaded: false, loading: false, onLoad: [], showing: null, earned: false,
};

function unit(): LevelPlayRewardedAd {
  if (ad) return ad;
  const id = Platform.OS === 'ios' ? LEVELPLAY.rewardedIos : LEVELPLAY.rewardedAndroid;
  ad = new LevelPlayRewardedAd(id);
  const loaded = (ok: boolean) => {
    state.loading = false;
    state.loaded = ok;
    const w = state.onLoad;
    state.onLoad = [];
    w.forEach((f) => f(ok));
  };
  const end = (r: 'earned' | 'closed' | 'none') => {
    const w = state.showing;
    state.showing = null;
    state.loaded = false;
    w?.(r);
    load(); // ready for the next tap
  };
  ad.setListener({
    // the start-up report names which network's ad came in (Dec 22: some networks keep preparing their ad after it loads)
    onAdLoaded: (info) => { bootMark(`ads: ad loaded from ${info?.adNetwork ?? '?'}${info?.instanceName ? ` (${info.instanceName})` : ''}`); loaded(true); },
    onAdLoadFailed: () => loaded(false),
    onAdDisplayed: () => {},
    onAdDisplayFailed: () => end('none'),
    onAdRewarded: () => { state.earned = true; },
    onAdClosed: () => end(state.earned ? 'earned' : 'closed'),
  });
  return ad;
}

function load(): Promise<boolean> {
  if (state.loaded) return Promise.resolve(true);
  return new Promise((resolve) => {
    state.onLoad.push(resolve);
    if (state.loading) return;
    state.loading = true;
    unit().loadAd().catch(() => {
      state.loading = false;
      const w = state.onLoad;
      state.onLoad = [];
      w.forEach((f) => f(false));
    });
  });
}

/** plays one rewarded ad; 'earned' only when the player watched it to the end, 'none' when no ad could load */
export async function showRewarded(): Promise<'earned' | 'closed' | 'none'> {
  if (!ready) initAds();
  const ok = await ready;
  if (!ok) return 'none';
  if (state.showing) return 'none';
  // no ad within 15 s: give up rather than leave the player waiting
  const got = await Promise.race([load(), new Promise<boolean>((r) => setTimeout(() => r(false), 15000))]);
  if (!got) return 'none';
  return new Promise((resolve) => {
    state.earned = false;
    state.showing = resolve;
    unit().showAd().catch(() => {
      if (state.showing === resolve) { state.showing = null; state.loaded = false; resolve('none'); load(); }
    });
  });
}

export function privacyChoicesNeeded(): boolean {
  return privacyNeeded;
}
export async function showPrivacyChoices(): Promise<void> {
  try {
    await AdsConsent.showPrivacyOptionsForm();
    await passConsent();
  } catch { /* nothing to show */ }
}
