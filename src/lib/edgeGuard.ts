import type { LayoutChangeEvent, View } from 'react-native';
import type { RefObject } from 'react';

/** Web and iPhone: nothing to guard (the iPhone back swipe is off on game screens, see app/_layout). */
export function useEdgeGuard(): { ref: RefObject<View | null> | undefined; onLayout: ((e: LayoutChangeEvent) => void) | undefined } {
  return { ref: undefined, onLayout: undefined };
}
