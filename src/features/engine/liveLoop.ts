import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useFrameCallback } from 'react-native-reanimated';
import type { FrameInfo } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { frameFree, frameSlot } from './draw';

/** true while the app is in front (not in the background, not behind a call screen) */
export function useAppActive() {
  const [on, setOn] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setOn(s === 'active'));
    return () => sub.remove();
  }, []);
  return on;
}

/**
 * A game's frame loop on the UI thread that runs only while its screen is the one in front and the app is in the
 * foreground (Dec 20, challenges lagged more: every challenge link opened a new game over the old one, and each
 * covered game kept stepping and drawing every frame, 2 to 4 games at once). The last picture stays on screen while
 * it is stopped, and the loop picks up again with the next frame when the screen comes back.
 */
export function useLiveFrames(onFrame: (fi: FrameInfo) => void) {
  const focused = useIsFocused();
  const app = useAppActive();
  const fc = useFrameCallback(onFrame, false);
  const on = focused && app;
  useEffect(() => { fc.setActive(on); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  // stop on unmount too (the registry drops it; this keeps isActive honest)
  useEffect(() => () => fc.setActive(false), []); // eslint-disable-line react-hooks/exhaustive-deps
  return on;
}

/** a canvas's own frame recorder (engine/draw frameBegin/frameEnd), freed when the canvas goes */
export function useFrameSlot(name: string) {
  const key = useMemo(() => frameSlot(name), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { scheduleOnUI(frameFree, key); }, [key]);
  return key;
}
