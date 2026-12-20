import { I18nManager, Platform } from 'react-native';

/**
 * The phone must never lay the app out right to left by itself (Dec 20 plan, root 1). The app does all of its
 * Arabic mirroring on its own, from the language picked in the app (i18n isRTL). Since the Arabic launcher name
 * (locales/ar.json, 1.0.2) an Arabic iPhone, and an Arabic Android phone, flipped every screen natively on top of
 * that: taps landed on the mirrored tile, bars filled the wrong way, the logo shine split.
 *
 * keepPhoneLtr() tells React Native never to flip again (saved by the phone, so it holds from the next start), and
 * LTR is put on every root view (the app root and each Modal), so this start is laid out left to right as well.
 * From 1.0.4 the expo-localization plugin (supportsRTL false) sets the same thing in the native project.
 */
export function keepPhoneLtr() {
  if (Platform.OS === 'web') return;
  try {
    I18nManager.allowRTL(false);
    I18nManager.forceRTL(false);
    I18nManager.swapLeftAndRightInRTL(false);
  } catch {
    // an old native side without one of these: the LTR root style still holds
  }
}

/** Style for every root view: children are laid out left to right whatever the phone's own direction is. */
export const LTR = { direction: 'ltr' } as const;

/** true when this start still came up flipped by the phone (before keepPhoneLtr took effect); for the tap log */
export const phoneWasRtl = Platform.OS !== 'web' && I18nManager.isRTL;
