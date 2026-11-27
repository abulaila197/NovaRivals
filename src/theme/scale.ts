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
