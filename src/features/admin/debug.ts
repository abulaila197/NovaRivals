import { scheduleOnUI } from 'react-native-worklets';

/**
 * Drop finder (Yazan Dec 20: frames still drop after the smoothness update). Three Admin switches that each take one
 * suspect out of play while the frame meter records, so a recording with the switch on and one with it off show which
 * one the drops come from:
 * - noDraw: the games keep running (rules, sounds, score) but the screen keeps its last picture (no drawing, no GPU work)
 * - noHud: score numbers and pop-up words stop updating (no screen updates from the app thread)
 * - noSound: the sound output is stopped and no sound is asked for
 * They are for this session only (never saved), so a phone can't be left with them on after a restart.
 */
/** opaque (test): Sky Tower and Jet Hop draw on a solid screen (Android SurfaceView), from the next game opened */
export type DebugFlags = { noDraw?: boolean; noHud?: boolean; noSound?: boolean; opaque?: boolean };
let flags: DebugFlags = {};
const subs = new Set<(f: DebugFlags) => void>();

export const debugFlags = () => flags;
export function onDebugFlags(f: (x: DebugFlags) => void) { subs.add(f); return () => { subs.delete(f); }; }
export function setDebugFlags(patch: DebugFlags) {
  flags = { ...flags, ...patch };
  const ui = { noDraw: !!flags.noDraw };
  scheduleOnUI((v: { noDraw: boolean }) => {
    'worklet';
    (globalThis as unknown as { __nrDbg?: { noDraw: boolean } }).__nrDbg = v;
  }, ui);
  subs.forEach((f) => f(flags));
}
/** which switches are on, for the frame report */
export function debugNote() {
  const on: string[] = [];
  if (flags.noDraw) on.push('drawing off');
  if (flags.noHud) on.push('score and words off');
  if (flags.noSound) on.push('sounds off');
  if (flags.opaque) on.push('solid game screen');
  return on.length ? on.join(', ') : 'none';
}
