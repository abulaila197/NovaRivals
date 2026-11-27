import { createContext, useContext } from 'react';

/** True once the NOVA splash has started fading out: the home intro may begin. */
export const BootDone = createContext(false);
export const useBootDone = () => useContext(BootDone);
