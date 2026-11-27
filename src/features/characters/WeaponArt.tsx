import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from '@/theme/colors';

/** Placeholder weapon shapes until each character's own Flow weapons arrive. */
export function WeaponArt({ id, size, tint }: { id: string; size: number; tint?: string }) {
  const s = C.brownMid;
  const f = (own: string) => tint ?? own;
  return (
    <Svg width={size} height={size * (52 / 56)} viewBox="0 0 56 52">
      {id === 'w1' ? (
        <>
          <Path d="M44 8 22 30l4 4L48 12l2-8z" fill={f('#F6D470')} stroke={s} strokeWidth={2.5} strokeLinejoin="round" />
          <Path d="M18 30l8 8M16 40l6-6" stroke={s} strokeWidth={3.5} strokeLinecap="round" />
        </>
      ) : id === 'w2' ? (
        <>
          <Rect x={12} y={20} width={32} height={12} rx={4} fill={f('#95CC80')} stroke={s} strokeWidth={2.5} />
          <Path d="M20 32l-3 12h7l3-12" fill="#76B761" stroke={s} strokeWidth={2.5} strokeLinejoin="round" />
          <Circle cx={48} cy={26} r={3} fill="#F7C948" />
        </>
      ) : id === 'w3' ? (
        <>
          <Rect x={14} y={10} width={28} height={14} rx={4} fill={f('#F7B26D')} stroke={s} strokeWidth={2.5} />
          <Path d="M28 24v24" stroke={s} strokeWidth={4} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Path d="M28 4l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill={f('#B9A0E8')} stroke={s} strokeWidth={2.5} strokeLinejoin="round" />
          <Path d="M28 35v14" stroke={s} strokeWidth={4} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}
