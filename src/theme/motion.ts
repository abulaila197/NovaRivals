import { FadeIn, FadeOut } from 'react-native-reanimated';

/**
 * The app's one way to show and hide things (Yazan 2026-12-05): a short fade in place. No sliding, popping,
 * bouncing or up-and-down movement anywhere. Every `entering` / `exiting` in the app uses these two.
 */
export const appear = (delay = 0) => FadeIn.duration(180).delay(delay);
export const disappear = () => FadeOut.duration(150);
