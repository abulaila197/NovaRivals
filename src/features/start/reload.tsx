import { createContext, useContext } from 'react';

/** Restarts the app from the NOVA splash (used after a language change). Provided by the root layout. */
export const Reload = createContext<() => void>(() => {});
export const useReload = () => useContext(Reload);
