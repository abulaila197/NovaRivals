import { Canvas, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useFrameSlot } from '@/features/engine/liveLoop';
import { cc, frameBegin, frameEnd } from '@/features/engine/draw';
import { useCallback, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { makeMutable, measure, useAnimatedRef, useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Animated from 'react-native-reanimated';

/**
 * One sparkle layer for the whole app (Yazan 2026-12-07: smooth games). A celebration (a stamp popping in, a row
 * filling) asks for a burst at a place on the screen; this one Skia canvas over everything draws it on the UI thread,
 * so nothing is mounted for it and the game never waits. Bursts are asked for from the UI thread (`sparkle`), with a
 * place measured there too, so the app thread does no work at all.
 */
type Burst = { x: number; y: number; size: number; sparks: number; ring: boolean; flash: boolean; t0: number };
const bursts = makeMutable<Burst[]>([]);
const SPARK_MS = 600;
/** web: the prop alone does not reach the canvas element */
const NONE = { pointerEvents: 'none' } as const;
const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, pointerEvents: 'none' } as const;

/** a burst centred at screen point (x, y) for a thing `size` across (UI thread) */
export function sparkle(x: number, y: number, size: number, o: { sparks?: number; ring?: boolean; flash?: boolean } = {}) {
  'worklet';
  bursts.modify((b) => {
    'worklet';
    b.push({ x, y, size, sparks: o.sparks ?? 6, ring: !!o.ring, flash: o.flash ?? true, t0: -1 });
    if (b.length > 24) b.shift();
    return b;
  });
}

export function SparkleLayer() {
  const ref = useAnimatedRef<Animated.View>();
  const empty = useMemo(() => { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); return r.finishRecordingAsPicture(); }, []);
  const pic = useSharedValue<SkPicture>(empty);
  const idle = useSharedValue(true);
  const slot = useFrameSlot('sparkles');
  const star = useMemo(() => Skia.Path.MakeFromSVGString('M0 -10 Q0 0 10 0 Q0 0 0 10 Q0 0 -10 0 Q0 0 0 -10Z')!, []);
  const onFrame = useCallback((fi: { timestamp: number }) => {
    'worklet';
    const list = bursts.value;
    if (!list.length) {
      if (!idle.value) { idle.value = true; pic.value = empty; }
      return;
    }
    idle.value = false;
    const now = fi.timestamp;
    const me = measure(ref);
    const ox = me ? me.pageX : 0, oy = me ? me.pageY : 0;
    const c = frameBegin(slot);
    const p = Skia.Paint();
    p.setAntiAlias(true);
    const st = Skia.Paint();
    st.setAntiAlias(true);
    st.setStyle(1);
    let live = 0;
    for (const b of list) {
      if (b.t0 < 0) b.t0 = now;
      const e = (now - b.t0) / SPARK_MS;
      if (e >= 1) continue;
      live++;
      const u = 1 - (1 - e) * (1 - e) * (1 - e);
      const x = b.x - ox, y = b.y - oy, s = b.size;
      if (b.flash) {
        p.setColor(cc('#FFFFFF'));
        p.setAlphaf((1 - u) * 0.7);
        c.drawCircle(x, y, s * 0.55 * (0.6 + 0.6 * u), p);
      }
      if (b.ring) {
        const g = Skia.Paint();
        g.setAntiAlias(true);
        g.setStyle(1);
        g.setStrokeWidth(Math.max(2, s * 0.08));
        g.setColor(cc('#F5C542'));
        g.setAlphaf(1 - u);
        g.setMaskFilter(Skia.MaskFilter.MakeBlur(0, s * 0.12, true));
        c.drawCircle(x, y, s * 0.56, g);
        g.setMaskFilter(null);
        c.drawCircle(x, y, s * 0.56, g);
      }
      const z = ((s * 0.24) / 20) * (1 - 0.7 * u);
      for (let i = 0; i < b.sparks; i++) {
        const a = (i * Math.PI * 2) / b.sparks + 0.3;
        const d = s * (0.45 + 0.45 * u);
        c.save();
        c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d);
        c.scale(z, z);
        p.setColor(cc('#FFFFFF'));
        p.setAlphaf(1 - u);
        c.drawPath(star, p);
        st.setStrokeWidth(1.2);
        st.setColor(cc('#F5C542'));
        st.setAlphaf(0.9 * (1 - u));
        c.drawPath(star, st);
        c.restore();
      }
    }
    pic.value = frameEnd(slot);
    if (!live) bursts.value = [];
  }, [empty]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrameCallback(onFrame);
  // Dec 20 drop finder: a full-screen canvas is a layer the phone blends on every frame, even when it shows nothing.
  // While no burst is up the layer is fully transparent, and the phone skips it altogether
  const shown = useAnimatedStyle(() => ({ opacity: idle.value ? 0 : 1 }));
  return (
    <Animated.View ref={ref} pointerEvents="none" style={[StyleSheet.absoluteFill, NONE, shown]}>
      <Canvas pointerEvents="none" style={FILL}>
        <Picture picture={pic} />
      </Canvas>
    </Animated.View>
  );
}
