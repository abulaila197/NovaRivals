import { createContext, useContext } from 'react';
import { makeMutable, type SharedValue } from 'react-native-reanimated';

/**
 * 1 while the game is built under this page (the page hides it), 0 once the page leaves. A game canvas reads it on the
 * UI thread: while it is 1, it also draws one sample of every kind of thing it can show (lib: warm samples in
 * sky/jet/slash Canvas, rival effects), so the graphics chip prepares them all here instead of the first time each
 * appears in play. Outside a loading page it is always 0.
 */
const NEVER = makeMutable(0);
export const CoverWarm = createContext<SharedValue<number>>(NEVER);
export const useCoverWarm = () => useContext(CoverWarm);
