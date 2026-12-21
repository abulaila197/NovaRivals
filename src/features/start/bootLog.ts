/**
 * Start-up timeline (Yazan 2026-12-22: the logo intro lagged at UI 10 fps although its own drawing is tiny, so
 * something else was still running). Each start piece marks when it ends, in ms from the moment the app's code began;
 * the frame meter's START button shares these marks with the frames of every quarter second (admin/FpsMeter).
 * Costs nothing: a few numbers in a list.
 */
export const BOOT_T0 = Date.now();
export const bootMarks: { ms: number; name: string }[] = [];
export function bootMark(name: string) {
  bootMarks.push({ ms: Date.now() - BOOT_T0, name });
}
/** marks a promise's end (and whether it failed), passes it through */
export function bootTrack<T>(name: string, p: Promise<T>): Promise<T> {
  p.then(() => bootMark(name), () => bootMark(`${name} (failed)`));
  return p;
}
