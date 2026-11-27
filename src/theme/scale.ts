import { useWindowDimensions } from 'react-native';

// Everything is designed on a 390 x 844 phone frame.
export const DESIGN_W = 390;
export const DESIGN_H = 844;
// Tablets and wide screens get a centred column; the backdrop stays full-bleed.
const MAX_COL_W = 520;

export type Frame = {
  /** scale factor from design px to real px */
  k: number;
  /** real width/height of the screen */
  W: number;
  H: number;
  /** width of the centred content column */
  colW: number;
  /** left offset of the column */
  colX: number;
  /** extra vertical space (real px) compared with the design ratio */
  spareH: number;
  s: (n: number) => number;
};

export function useFrame(): Frame {
  const { width: W, height: H } = useWindowDimensions();
  const colW = Math.min(W, MAX_COL_W);
  const k = Math.min(colW / DESIGN_W, H / DESIGN_H);
  const spareH = Math.max(0, H - DESIGN_H * k);
  return { k, W, H, colW, colX: (W - colW) / 2, spareH, s: (n: number) => Math.round(n * k * 10) / 10 };
}
