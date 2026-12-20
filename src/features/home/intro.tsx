import { useFrameSlot } from '@/features/engine/liveLoop';
import { frameBegin, frameEnd } from '@/features/engine/draw';
/**
 * Home intro A, "Saber clash" (approved by Yazan 2026-11-27; preview newapp/motion/intro-preview-AB.html).
 * After the NOVA splash: two sabers slash an X, the logo slams in where they cross, the world shakes, dust and
 * little stars burst, a shine runs over the logo, then the logo glides to its home spot and the home screen builds in.
 * All times are in ms from the intro start.
 */
import { BlurStyle, Canvas, ClipOp, Picture, Skia, TileMode, vec, type SkPath, type SkPicture } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  Easing,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withTiming,
  type EasingFunction,
  type EasingFunctionFactory,
} from 'react-native-reanimated';

export const T = {
  saberA: 0,
  saberB: 140,
  saberDur: 620,
  hit: 480,
  slam: 520, // logo slam starts (hit + 40)
  slamDur: 520,
  shake: 740,
  dust: 730,
  stars: 780,
  shine: 1240,
  glide: 1830,
  glideDur: 620,
  ui: 2090,
} as const;

export const EASE = {
  out: Easing.bezier(0.2, 0.8, 0.2, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  back: Easing.bezier(0.34, 1.56, 0.64, 1),
  slam: Easing.bezier(0.5, 0, 0.4, 1),
};

/** A 0 -> 1 progress that starts `delay` ms after `run` turns true (or sits at 1 when `skip`). */
export function useProgress(run: boolean, delay: number, duration: number, easing: EasingFunction | EasingFunctionFactory = EASE.out, skip = false) {
  const p = useSharedValue(skip ? 1 : 0);
  useEffect(() => {
    if (skip) p.value = 1;
    else if (run) p.value = withDelay(delay, withTiming(1, { duration, easing }));
  }, [run, skip, delay, duration, easing, p]);
  return p;
}

/** Respect the phone's reduce-motion setting: the intro is skipped and home shows at once. */
export function useReduceMotion() {
  const [rm, setRm] = useState<boolean | null>(null);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setRm).catch(() => setRm(false));
  }, []);
  return rm; // null while unknown
}

const STAR = 'M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z';

type PuffSpec = { r: number; x0: number; y0: number; x1: number; y1: number; x2: number; y2: number; dur: number };
const STARS: [number, number][] = [[-150, -120], [150, -110], [-165, 40], [165, 60], [-110, 150], [120, 160]];
const SABERS = [
  { rot: 45, at: T.saberA, glow: 'rgba(242,120,111,0.55)', colors: ['rgba(244,138,126,0)', '#F48A7E', '#FFE9E2', '#F48A7E', 'rgba(244,138,126,0)'] },
  { rot: -45, at: T.saberB, glow: 'rgba(246,198,74,0.55)', colors: ['rgba(246,198,74,0)', '#F6C64A', '#FFF6D8', '#F6C64A', 'rgba(246,198,74,0)'] },
];
/** the intro's last drawn moment (ms): the last star fades out */
const FX_END = T.stars + 5 * 40 + 800;

/** interpolate with the ends clamped (a worklet) */
function lerpTo(x: number, xs: number[], ys: number[]) {
  'worklet';
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  }
  return ys[ys.length - 1];
}

/**
 * Sabers, flash, dust and stars, centred on (cx, cy), drawn while the intro runs. Since 2026-12-13 (Yazan: the start
 * stuttered) it is one Skia picture made on the UI thread each frame from one clock, instead of 22 animated views and
 * SVGs that had to be built as the app opened. Same times, shapes and colours as before (T, EASE).
 */
export function IntroFx({ k, cx, cy, run }: { k: number; cx: number; cy: number; run: boolean }) {
  // fixed "random" dust so every start looks the same
  const puffs = useMemo<PuffSpec[]>(() => {
    const rnd = mulberry(7);
    return Array.from({ length: 12 }, (_, i) => {
      const ang = Math.PI * (0.05 + (0.9 * i) / 11);
      const dist = 120 + rnd() * 50;
      const x0 = Math.cos(ang) * 100;
      const y0 = Math.sin(ang) * 60 + 70;
      return { r: 10 + rnd() * 12, x0, y0, x1: x0 * 1.3, y1: y0 * 1.15, x2: Math.cos(ang) * dist * 1.4, y2: Math.sin(ang) * dist * 0.6 + 90, dur: 700 + rnd() * 200 };
    });
  }, []);
  // everything Skia needs, made once (the frame only moves and fades it)
  const kit = useMemo(() => {
    const blade = Skia.XYWHRect(-310 * k, -7 * k, 620 * k, 14 * k);
    const sabers = SABERS.map((sb) => ({
      ...sb,
      shader: Skia.Shader.MakeLinearGradient(vec(-310 * k, 0), vec(310 * k, 0), sb.colors.map((c) => Skia.Color(c)), [0, 0.3, 0.5, 0.7, 1], TileMode.Clamp),
      glowColor: Skia.Color(sb.glow),
    }));
    const flash = Skia.Shader.MakeRadialGradient(vec(0, 0), 150 * k, ['#FFFBEF', 'rgba(255,232,170,0.9)', 'rgba(255,214,140,0)'].map((c) => Skia.Color(c)), [0, 0.25, 0.65], TileMode.Clamp);
    const star = Skia.Path.MakeFromSVGString(STAR) as SkPath;
    const glow = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 9 * k, true);
    return { paint: (() => { const q = Skia.Paint(); q.setAntiAlias(true); return q; })(), white: Skia.Color('#FFFFFF'), circle: Skia.Path.Make(), blade, rr: Skia.RRectXY(blade, 7 * k, 7 * k), glowRR: Skia.RRectXY(Skia.XYWHRect(-316 * k, -13 * k, 632 * k, 26 * k), 13 * k, 13 * k), sabers, flash, star, glow, dust: Skia.Color('#F3DFC0'), dustShade: Skia.Color('rgba(180,130,80,0.18)'), starColor: Skia.Color('#5A3420') };
  }, [k]);
  const empty = useMemo(() => { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); return r.finishRecordingAsPicture(); }, []);
  const pic = useSharedValue<SkPicture>(empty);
  const clock = useSharedValue(-1);
  const slot = useFrameSlot('intro');
  const easeOut = useMemo(() => Easing.bezierFn(0.2, 0.8, 0.2, 1), []);
  useEffect(() => { if (run) clock.value = 0; }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  // Dec 20 (Yazan: the intro lagged on the first start): the effect is now mounted under the splash, and its first 3
  // frames draw every part (glowing blades, flash, dust, stars) into a 2 px corner, so the phone prepares their drawing
  // before the intro, not during it. Paint, colour and circle shape are made once (no new objects per frame).
  const warm = useSharedValue(0);
  useFrameCallback((fi) => {
    'worklet';
    let t: number;
    const warming = clock.value < 0 && warm.value < 3;
    if (warming) { t = [300, 800, 1000][warm.value]; warm.value += 1; }
    else {
      if (clock.value < 0 || clock.value > FX_END + 50) return;
      clock.value += fi.timeSincePreviousFrame ?? 16;
      t = clock.value;
    }
    // progress 0..1 of a part that starts at `at` and lasts `dur`
    const prog = (at: number, dur: number, ease: boolean) => { const x = Math.max(0, Math.min(1, (t - at) / dur)); return ease ? easeOut(x) : x; };
    const c = frameBegin(slot);
    const p = kit.paint;
    p.setShader(null); p.setMaskFilter(null); p.setAlphaf(1);
    if (warming) c.clipRect(Skia.XYWHRect(0, 0, 2, 2), ClipOp.Intersect, false);
    c.translate(cx, cy);
    // the two sabers slash in, glowing
    for (const sb of kit.sabers) {
      const v = prog(sb.at, T.saberDur, true);
      if (v <= 0 || v >= 1) continue;
      const a = lerpTo(v, [0, 0.55, 1], [0, 1, 1]);
      const op = lerpTo(v, [0, 0.8, 1], [1, 1, 0]);
      c.save();
      c.rotate(sb.rot, 0, 0);
      c.translate((a - 1) * 520 * k, 0);
      c.scale(lerpTo(v, [0, 0.55, 0.8, 1], [0.3, 1, 1, 1.1]), 1);
      p.setShader(null);
      p.setMaskFilter(kit.glow);
      p.setColor(sb.glowColor);
      p.setAlphaf(0.55 * op);
      c.drawRRect(kit.glowRR, p);
      p.setMaskFilter(null);
      p.setColor(kit.white);
      p.setAlphaf(op);
      p.setShader(sb.shader);
      c.drawRRect(kit.rr, p);
      c.restore();
    }
    p.setShader(null);
    p.setAlphaf(1);
    // the flash where they cross
    const fl = prog(T.hit, 520, false);
    if (fl > 0 && fl < 1) {
      c.save();
      c.scale(lerpTo(fl, [0, 0.25, 1], [0.2, 1, 2.6]), lerpTo(fl, [0, 0.25, 1], [0.2, 1, 2.6]));
      p.setShader(kit.flash);
      p.setAlphaf(lerpTo(fl, [0, 0.25, 1], [0, 1, 0]));
      c.drawCircle(0, 0, 150 * k, p);
      c.restore();
      p.setShader(null);
    }
    // dust puffs (a soft shade on their lower right, like the old inset shadow)
    for (const s of puffs) {
      const v = prog(T.dust, s.dur, true);
      if (v <= 0 || v >= 1) continue;
      const x = lerpTo(v, [0, 0.3, 1], [s.x0, s.x1, s.x2]) * k;
      const y = lerpTo(v, [0, 0.3, 1], [s.y0, s.y1, s.y2]) * k;
      const r = s.r * k * lerpTo(v, [0, 0.3, 1], [0.3, 1, 1.4]);
      const op = lerpTo(v, [0, 0.3, 1], [0, 1, 0]);
      p.setColor(kit.dust);
      p.setAlphaf(op);
      c.drawCircle(x, y, r, p);
      p.setColor(kit.dustShade);
      p.setAlphaf(0.18 * op);
      c.save();
      kit.circle.reset();
      kit.circle.addCircle(x, y, r);
      c.clipPath(kit.circle, ClipOp.Intersect, true);
      c.drawCircle(x + 3 * k, y + 4 * k, r, p);
      c.restore();
    }
    // little stars burst out
    for (let i = 0; i < STARS.length; i++) {
      const [sx, sy] = STARS[i];
      const v = prog(T.stars + i * 40, 800, true);
      if (v <= 0 || v >= 1) continue;
      const d = 22 * k;
      const sc = lerpTo(v, [0, 0.45, 1], [0, 1.1, 0.4]);
      c.save();
      c.translate(lerpTo(v, [0, 0.45, 1], [sx * 0.5, sx, sx * 1.15]) * k, lerpTo(v, [0, 0.45, 1], [sy * 0.5, sy, sy * 1.15]) * k);
      c.rotate(lerpTo(v, [0, 0.45, 1], [0, 90, 160]), 0, 0);
      c.scale((sc * d) / 24, (sc * d) / 24);
      c.translate(-12, -12);
      p.setColor(kit.starColor);
      p.setAlphaf(lerpTo(v, [0, 0.45, 1], [0, 1, 0]));
      c.drawPath(kit.star, p);
      c.restore();
    }
    pic.value = frameEnd(slot);
  });
  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 15 }}>
      <Picture picture={pic} />
    </Canvas>
  );
}


function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
