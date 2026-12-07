import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/**
 * The one clock rival effects and cut-ins play on (Yazan 2026-12-07: cut-ins and effects must always play whole).
 * The screen that runs a game gives it: `hold` stops every effect and cut-in where it is (pause, a sheet, the app in
 * the background) and they go on from there; `done` is called by the effect itself when its last frame has been drawn,
 * so the board unlocks exactly when the picture is gone, never on a separate timer.
 */
export type FxClock = { hold: SharedValue<boolean> | null; done: (at: number) => void };
export const FxClockContext = createContext<FxClock>({ hold: null, done: () => {} });
export const useFxClock = () => useContext(FxClockContext);
