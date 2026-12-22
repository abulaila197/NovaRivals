/**
 * Start-up timeline (Yazan 2026-12-22: the logo intro lagged at UI 10 fps although its own drawing is tiny, so
 * something else was still running). Each start piece marks when it ends, in ms from the moment the app's code began;
 * the frame meter's START button shares these marks with the frames of every quarter second (admin/FpsMeter).
 * Costs nothing: a few numbers in a list.
 */
export const BOOT_T0 = Date.now();
export const bootMarks: { ms: number; name: string }[] = [];
const markSubs = new Set<() => void>();
export function bootMark(name: string) {
  if (bootMarks.length < 300) bootMarks.push({ ms: Date.now() - BOOT_T0, name }); // later marks (ads reloading) are not needed
  markSubs.forEach((f) => f());
}
/** what the phone did before the app's code began (start/nativeStart), ms relative to BOOT_T0 (negative = before) */
export const nativeMarks: { ms: number; name: string }[] = [];
/** called after every new mark (the start-up loading bar follows them) */
export function onBootMark(f: () => void) { markSubs.add(f); return () => { markSubs.delete(f); }; }
/** marks a promise's end (and whether it failed), passes it through */
export function bootTrack<T>(name: string, p: Promise<T>): Promise<T> {
  p.then(() => bootMark(name), () => bootMark(`${name} (failed)`));
  return p;
}
