/**
 * The numbers Sky Tower's rules hand the Skia renderer each frame (Yazan 2026-12-07: smooth games): one flat list, so
 * one copy a frame crosses to the UI thread. Everything that moves comes with its speed, and the UI thread moves it on
 * by itself from the time the rules stood (`T0`) to its own clock, so a late app-thread frame never shows.
 */
/** pools (fixed: nothing is made while you climb) */
export const NPL = 30;
export const ND = 3;
export const NBO = 5;
export const NPA = 60;

/** header slots */
export const SK = {
  /** the UI clock time the rules' state is at */
  T0: 0,
  CAM: 1,
  /** the screen's own rise speed (units/s) */
  CAMV: 2,
  VH: 3,
  X: 4,
  Y: 5,
  VX: 6,
  VY: 7,
  /** gravity on the character (0 while its feet are on a plank or a lift carries it) */
  G: 8,
  SX: 9,
  SY: 10,
  FACE: 11,
  ROT: 12,
  BLINK: 13,
  DIZZY: 14,
  /** power: index + 1 while it plays, its progress 0..1 */
  PW: 15,
  PWQ: 16,
  JET: 17,
  SHIELD: 18,
  BOOTS: 19,
  /** run time (pictures that wobble or spin) */
  T: 20,
  /** the rising screen has started */
  DANGER: 21,
  /** the platform clock stands still (Argo's Time Freeze) */
  FROZEN: 22,
  N: 24,
} as const;

/** platforms: x, x speed, top y, w, alpha, drop (breaking), flags, look number */
export const PL = 8;
export const PL0 = SK.N;
/** platform flags */
export const F_TAPE = 1;
export const F_SPRING = 2;
export const F_LAND = 4;
export const F_VISOR = 8;
/** drones: x, y, alpha, x speed */
export const DR = 4;
export const DR0 = PL0 + NPL * PL;
/** bolts: x, y, on */
export const BO = 3;
export const BO0 = DR0 + ND * DR;
/** particles: x, y, vx, vy, r, age, life, colour */
export const PA = 8;
export const PA0 = BO0 + NBO * BO;
/** Free play's new things (Yazan 2026-12-13). Rings: x, y, alpha, burst (0..1 after you flew through) */
export const NRI = 4;
export const RI = 4;
export const RI0 = PA0 + NPA * PA;
/** laser gates: x0, x1, y, on (1 = burning, 0 = off), charge (0..1 in the last half second before it burns) */
export const NLA = 3;
export const LA = 5;
export const LA0 = RI0 + NRI * RI;
/** wind: band bottom y, band top y, dir (0 = none) */
export const WI = 3;
export const WI0 = LA0 + NLA * LA;
/** falling meteors: x, y, y speed, warning (0..1 while the mark shows, 0 once it falls), on */
export const NME = 3;
export const ME = 5;
export const ME0 = WI0 + WI;
export const PACK_N = ME0 + NME * ME;

/** particle colours (by number) */
/** particle colours (an index + STAR = the same colour drawn as a spinning star) */
export const STAR = 100;
export const PCOL = ['#FFFFFF', '#FFE45C', '#9B7BFF', '#BFE6FF', '#C98E57', '#FFC94A', '#7FB2FF', '#FF7AD9', '#FFD84D', '#FFD23F', '#FFB23E', '#9EE7FF', '#E8F6FF', '#FF7A2E', '#FFB13B'];

/** back to an empty frame, in place */
export function resetPack(a: number[]) {
  'worklet';
  a.fill(0);
  a[SK.X] = 195;
  a[SK.SX] = 1;
  a[SK.SY] = 1;
  a[SK.FACE] = 1;
  a[SK.VH] = 800;
}
export function emptyPack() {
  'worklet';
  const a = new Array(PACK_N).fill(0);
  resetPack(a);
  return a;
}
