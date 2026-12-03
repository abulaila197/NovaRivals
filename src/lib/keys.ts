/**
 * Store and ad keys. Empty = not made yet (Yazan makes the AdMob app and the RevenueCat project at store setup).
 * - AdMob: real rewarded units ("Game reward", Yazan 2026-12-03); dev builds still play Google's test ad.
 * - RevenueCat: public SDK keys of the Nova Rivals project (Yazan 2026-12-03).
 * The AdMob APP ids live in app.json (react-native-google-mobile-ads plugin).
 */
export const AD_UNITS = { android: 'ca-app-pub-3390074715930067/8362911916', ios: 'ca-app-pub-3390074715930067/8171340222' };
export const RC_KEYS = { android: 'goog_rYikgPDUamOnNGiBZGGdAxHTMZi', ios: 'appl_OnhqKVRJSknuLHjeumOVVXJqGHS' };
/** RevenueCat entitlement that the Unlimited Sparks subscription grants */
export const UNLIMITED_ENTITLEMENT = 'unlimited';
