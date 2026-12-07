import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { TextInput } from '@/components/AppText';
import { adminFlags, onAdminFlags } from './gate';

/**
 * Admin frame meter (Yazan 2026-12-07: see the smoothness yourself). UI = frames the screen really drew per second
 * (the games run there now), JS = the app thread, worst = the longest UI frame of the last second in ms
 * (16.7 = perfect at 60 Hz). Drawn on the UI thread, so the meter itself costs nothing to the app thread.
 */
const ATextInput = Animated.createAnimatedComponent(TextInput);

export function FpsMeter() {
  const [on, setOn] = useState(!!adminFlags().fps);
  useEffect(() => onAdminFlags((f) => setOn(!!f.fps)), []);
  return on ? <Meter /> : null;
}

function Meter() {
  const ui = useSharedValue({ n: 0, t0: 0, worst: 0, fps: 0, w: 0 });
  const js = useSharedValue(0);
  const text = useSharedValue('');
  useFrameCallback((f) => {
    const s = ui.value;
    const dt = f.timeSincePreviousFrame ?? 16;
    if (!s.t0) s.t0 = f.timestamp;
    s.n += 1;
    if (dt > s.worst) s.worst = dt;
    if (f.timestamp - s.t0 >= 1000) {
      s.fps = Math.round((s.n * 1000) / (f.timestamp - s.t0));
      s.w = Math.round(s.worst);
      s.n = 0; s.worst = 0; s.t0 = f.timestamp;
      text.value = `UI ${s.fps}  JS ${js.value}  worst ${s.w}ms`;
    }
  });
  useEffect(() => {
    let n = 0, t0 = performance.now(), raf = 0;
    const tick = () => {
      n += 1;
      const now = performance.now();
      if (now - t0 >= 1000) { js.value = Math.round((n * 1000) / (now - t0)); n = 0; t0 = now; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const props = useAnimatedProps(() => ({ text: text.value, defaultValue: text.value }) as never);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 36, left: 8, zIndex: 9999, elevation: 9999, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 6, paddingHorizontal: 6 }}>
      <ATextInput editable={false} animatedProps={props} style={{ color: '#7CFC00', fontSize: 11, fontFamily: 'monospace', padding: 2, minWidth: 170 }} />
    </View>
  );
}
