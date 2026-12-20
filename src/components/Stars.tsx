import { Image } from 'expo-image';
import { useI18n } from '@/i18n';

/**
 * Power stars (filled up to `n` of 5). Dec 20 (Characters page: 5 vector stars per character = 75 native drawing
 * views, each built and drawn on its own): the row is now ONE ready-made picture per star count, same shapes and
 * colours (assets/images/ui/stars-N.png, made from the old star path), so a row costs one image view.
 */
const ROWS = [
  require('../../assets/images/ui/stars-0.png'),
  require('../../assets/images/ui/stars-1.png'),
  require('../../assets/images/ui/stars-2.png'),
  require('../../assets/images/ui/stars-3.png'),
  require('../../assets/images/ui/stars-4.png'),
  require('../../assets/images/ui/stars-5.png'),
];
// the picture: 5 stars of 96 px with 9 px gaps (516 x 96)
const RATIO = 516 / 96;

export function Stars({ n, size, k }: { n: number; size: number; k: number }) {
  const h = size * k;
  // in Arabic the stars fill from the right, like the bars (the phone no longer flips anything by itself)
  const { isRTL } = useI18n();
  return <Image source={ROWS[Math.max(0, Math.min(5, Math.round(n)))]} style={{ width: h * RATIO, height: h, transform: isRTL ? [{ scaleX: -1 }] : undefined }} contentFit="contain" transition={0} accessibilityLabel={`${n} / 5`} />;
}
