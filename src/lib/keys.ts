/**
 * Store and ad keys.
 * - Unity LevelPlay (Yazan 2026-12-08): app keys + the rewarded ad unit of each app ("Rewarded", no capping;
 *   the app caps ads itself). Test ads: switch on test mode for the app in the LevelPlay dashboard.
 * - RevenueCat: public SDK keys of the Nova Rivals project (Yazan 2026-12-03).
 * The AdMob app ids in app.json only serve Google's consent form now (no AdMob ads).
 */
export const LEVELPLAY = {
  android: '2a587bac5',
  ios: '2a587f44d',
  rewardedAndroid: 'teb2zp878lnyc0vr',
  rewardedIos: '1gxti403ui0v0751',
};
export const RC_KEYS = { android: 'goog_rYikgPDUamOnNGiBZGGdAxHTMZi', ios: 'appl_OnhqKVRJSknuLHjeumOVVXJqGHS' };
/** RevenueCat entitlement that the Unlimited Sparks subscription grants */
export const UNLIMITED_ENTITLEMENT = 'unlimited';
/**
 * Crash reports (Sentry, free plan, Yazan 2026-12-13): the project's DSN. Empty = reports off. It is a public key
 * (it can only send reports), so it is fine in the app.
 */
export const SENTRY_DSN = 'https://7acd854910261972663e3b75ee1594bd@o4512594081218560.ingest.de.sentry.io/4512594094784592';
