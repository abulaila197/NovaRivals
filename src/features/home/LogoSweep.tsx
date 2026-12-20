import { Canvas, Group, Image as SkImg, LinearGradient, Rect, useImage, vec } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';

const LOGO_PLAIN = require('../../../assets/images/logo.webp');

/**
 * The intro's logo light (Yazan 2026-12-20, after the glow, stars, rings alone, wobble, confetti and edge light):
 * one soft highlight glides across the logo, kept INSIDE the logo's shape (drawn only where the logo is, so it can't
 * spill or split on any phone), while two thin gold rings spread out from behind it and fade.
 * `p` = the light's progress 0..1 (the intro's shine clock, 1.1 s). Everything is numbers from the logo's own box,
 * never left/right of the screen, so a flipped phone draws it the same.
 */
const SWEEP = 0.64; // the sweep runs in the first 64% of the clock (0.7 s)
const RING = 0.64; // each ring's life, in clock units
const RING2 = 0.15; // the second ring starts this much later

/** the two rings: behind the logo (put this before the logo picture) */
export function LogoRings({ p, w, h, k }: { p: SharedValue<number>; w: number; h: number; k: number }) {
  const D = w * 1.08;
  return (
    <>
      <Ring p={p} at={0} D={D} w={w} h={h} bw={2.5 * k} />
      <Ring p={p} at={RING2} D={D} w={w} h={h} bw={1.8 * k} />
    </>
  );
}
function Ring({ p, at, D, w, h, bw }: { p: SharedValue<number>; at: number; D: number; w: number; h: number; bw: number }) {
  const st = useAnimatedStyle(() => {
    const q = (p.value - at) / RING;
    if (q <= 0 || q >= 1 || p.value >= 1) return { opacity: 0 };
    const e = 1 - (1 - q) * (1 - q) * (1 - q);
    return { opacity: 0.92 * Math.pow(1 - q, 1.5), transform: [{ scale: 0.556 + 0.444 * e }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (w - D) / 2, top: (h - D) / 2, width: D, height: D, borderRadius: D / 2, borderWidth: bw, borderColor: '#F6BE50' }, st]} />
  );
}

/** the sweep: over the logo picture (put this after it), the same box as the logo with its baked shadow */
export function LogoSweep({ p, w, h }: { p: SharedValue<number>; w: number; h: number }) {
  const img = useImage(LOGO_PLAIN);
  const pad = w * (74 / 837);
  // along the diagonal (top-left to lower-right, a little steeper than 45°), a narrow soft band
  const L = w + h * 0.55;
  const ux = w / L, uy = (h * 0.55) / L;
  const band = 0.06 * L;
  const at = useDerivedValue(() => (-0.15 + 1.3 * Math.min(1, p.value / SWEEP)) * L);
  const start = useDerivedValue(() => vec((at.value - band) * ux, (at.value - band) * uy));
  const end = useDerivedValue(() => vec((at.value + band) * ux, (at.value + band) * uy));
  // Dec 20: the first frames after the picture loads (under the splash) draw the sweep almost invisibly, so the phone
  // prepares this blend before the intro instead of during it
  const warm = useSharedValue(1);
  useEffect(() => { if (!img) return; const id = setTimeout(() => { warm.value = 0; }, 250); return () => clearTimeout(id); }, [img]); // eslint-disable-line react-hooks/exhaustive-deps
  const op = useDerivedValue(() => (p.value > 0 && p.value < SWEEP ? 1 : warm.value ? 0.004 : 0));
  if (!img) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      <Canvas style={{ width: w, height: h }} pointerEvents="none">
        <Group layer opacity={op}>
          <SkImg image={img} x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} fit="contain" />
          <Rect x={0} y={0} width={w} height={h} blendMode="srcIn">
            <LinearGradient start={start} end={end} colors={['rgba(255,251,235,0)', 'rgba(255,251,235,0.7)', 'rgba(255,251,235,0)']} />
          </Rect>
        </Group>
      </Canvas>
    </View>
  );
}
