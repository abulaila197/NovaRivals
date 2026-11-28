import { useWindowDimensions } from 'react-native';

// Everything is designed on a 390 x 844 phone frame.
export const DESIGN_W = 390;
export const DESIGN_H = 844;

export type Frame = {
  /** scale factor from design px to real px */
  k: number;
  /** real width/height of the screen */
  W: number;
  H: number;
  /** width the layout spreads over (the whole screen; tablets spread to the real edges) */
  colW: number;
  /** left offset of that area */
  colX: number;
  /** extra vertical space (real px) compared with the design ratio */
  spareH: number;
  s: (n: number) => number;
};

export function useFrame(): Frame {
  const { width: W, height: H } = useWindowDimensions();
  // Sizes follow the tighter side, so a tablet grows by its height; placement uses the full width.
  const k = Math.min(W / DESIGN_W, H / DESIGN_H);
  const spareH = Math.max(0, H - DESIGN_H * k);
  return { k, W, H, colW: W, colX: 0, spareH, s: (n: number) => Math.round(n * k * 10) / 10 };
}

/** Screens at least this wide are tablets: lists and cards spread to the real edges (Yazan 2026-11-27: no narrow
 * centred column with blank sides). */
export const WIDE_W = 600;
/** Side margin on tablets, the same as the home screen's. */
export const sideX = (k: number, W: number) => Math.max(14 * k, W * 0.035);
/** Width of a list of rows (tiers, league table): full width on tablets, the design width on phones. */
export const listWidth = (k: number, W: number) => (W >= WIDE_W ? W - 2 * sideX(k, W) : Math.min(W - 32 * k, 520));
/** Game cards on a mode page: one column on phones, two side by side on tablets. */
export function cardGrid(k: number, W: number) {
  const gap = 18 * k;
  if (W < WIDE_W) return { cols: 1, cardW: Math.min(W - 36 * k, 520), gap };
  return { cols: 2, cardW: (listWidth(k, W) - gap) / 2, gap };
}
/** Scale inside a game card: the card is drawn like the 354-wide phone card, at whatever width it gets. */
export const cardScale = (k: number, W: number) => cardGrid(k, W).cardW / 354;
