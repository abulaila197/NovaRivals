/** Web and iOS: the browser / iPhone keep their own pacing (see frameRate.native.ts). */
export const supportedRates = (): number[] => [];
export function holdGameRate(): () => void { return () => {}; }
