/**
 * Store and ad keys. Empty = not made yet (Yazan makes the AdMob app and the RevenueCat project at store setup).
 * - AdMob: until the real rewarded unit ids are here, Google's TEST rewarded ad plays (never real ads).
 * - RevenueCat: until the public SDK keys are here, purchases are off and the Shop says so.
 * The AdMob APP ids live in app.json (react-native-google-mobile-ads plugin); they are Google's test app ids for now.
 */
export const AD_UNITS = { android: '', ios: '' };
export const RC_KEYS = { android: '', ios: '' };
/** RevenueCat entitlement that the Unlimited Sparks subscription grants */
export const UNLIMITED_ENTITLEMENT = 'unlimited';
