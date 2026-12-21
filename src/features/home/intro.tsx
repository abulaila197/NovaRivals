import { useFrameSlot } from '@/features/engine/liveLoop';
import { frameBegin, frameEnd, saveLayerIn } from '@/features/engine/draw';
import { splashUp } from '@/features/start/boot';
import { bootMark } from '@/features/start/bootLog';
import { scheduleOnRN } from 'react-native-worklets';
/**
 * Home intro A, "Saber clash" (approved by Yazan 2026-11-27; preview newapp/motion/intro-preview-AB.html).
 * After the NOVA splash: two sabers slash an X, the logo slams in where they cross, the world shakes, dust and
 * little stars burst, a shine runs over the logo, then the logo glides to its home spot and the home screen builds in.
 * All times are in ms from the intro start.
 */
import { BlendMode, BlurStyle, Canvas, ClipOp, PaintStyle, Picture, Skia, TileMode, useImage, vec, type SkImage, type SkPath, type SkPicture } from '@shopify/react-native-skia';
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
  type SharedValue,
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
/** the logo light's clock (the shine progress) lasts this long */
const SHINE_DUR = 1100;
/** the intro's last drawn moment (ms): the logo light ends (the stars end earlier) */
const FX_END = Math.max(T.stars + 5 * 40 + 800, T.shine + SHINE_DUR);

/**
 * The logo light (Yazan 2026-12-20: a sweep kept inside the logo + 2 thin gold rings behind it). Dec 22 (Yazan: the
 * logo effect lagged): drawn inside this one intro canvas instead of its own canvas + 2 animated ring views, so the
 * phone blends one drawing surface, not three. Times are parts of the shine clock (0..1, 1.1 s).
 */
const SWEEP = 0.64; // the sweep runs in the first 64% of the clock (0.7 s)
const RING = 0.64; // each ring's life
const RING2 = 0.15; // the second ring starts this much later
const LOGO_SHADOW = require('../../../assets/images/logo-shadow.webp');
const LOGO_PLAIN = require('../../../assets/images/logo.webp');
/** where the logo sits and how Home moves it (HomeScreen's logo style, repeated here so the light follows it exactly) */
export type LogoPlace = {
  cx: number; cy: number; w: number; h: number; dy: number; s0: number;
  slam: SharedValue<number>; glide: SharedValue<number>; shine: SharedValue<number>;
};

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
export function IntroFx({ k, cx, cy, run, logo }: { k: number; cx: number; cy: number; run: boolean; logo: LogoPlace }) {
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
    const ringPaint = Skia.Paint();
    ringPaint.setAntiAlias(true);
    ringPaint.setStyle(PaintStyle.Stroke);
    ringPaint.setColor(Skia.Color('#F6BE50'));
    const plain = Skia.Paint();
    const cut = Skia.Paint();
    cut.setBlendMode(BlendMode.DstOut);
    const lit = Skia.Paint();
    lit.setBlendMode(BlendMode.SrcIn);
    const sweepColors = ['rgba(255,251,235,0)', 'rgba(255,251,235,0.7)', 'rgba(255,251,235,0)'].map((c) => Skia.Color(c));
    return { ringPaint, plain, cut, lit, sweepColors, paint: (() => { const q = Skia.Paint(); q.setAntiAlias(true); return q; })(), white: Skia.Color('#FFFFFF'), circle: Skia.Path.Make(), blade, rr: Skia.RRectXY(blade, 7 * k, 7 * k), glowRR: Skia.RRectXY(Skia.XYWHRect(-316 * k, -13 * k, 632 * k, 26 * k), 13 * k, 13 * k), sabers, flash, star, glow, dust: Skia.Color('#F3DFC0'), dustShade: Skia.Color('rgba(180,130,80,0.18)'), starColor: Skia.Color('#5A3420') };
  }, [k]);
  const empty = useMemo(() => { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); return r.finishRecordingAsPicture(); }, []);
  const pic = useSharedValue<SkPicture>(empty);
  // the two logo pictures (with its baked shadow, as Home shows it; plain, for the light inside its shape)
  const imgShadow = useImage(LOGO_SHADOW);
  const imgPlain = useImage(LOGO_PLAIN);
  const imgs = useSharedValue<{ shadow: SkImage; plain: SkImage } | null>(null);
  useEffect(() => { if (imgShadow && imgPlain) imgs.value = { shadow: imgShadow, plain: imgPlain }; }, [imgShadow, imgPlain]); // eslint-disable-line react-hooks/exhaustive-deps
  // the sweep band's gradient, made once around 0 along the logo's diagonal (the frame slides it)
  useEffect(() => {
    const { w, h } = logo;
    const L = w + h * 0.55;
    const ux = w / L, uy = (h * 0.55) / L;
    const band = 0.06 * L;
    kit.lit.setShader(Skia.Shader.MakeLinearGradient(vec(-band * ux, -band * uy), vec(band * ux, band * uy), kit.sweepColors, null, TileMode.Clamp));
  }, [kit, logo.w, logo.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const clock = useSharedValue(-1);
  const slot = useFrameSlot('intro');
  const easeOut = useMemo(() => Easing.bezierFn(0.2, 0.8, 0.2, 1), []);
  useEffect(() => { if (run) clock.value = 0; }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  // Dec 20 (Yazan: the intro lagged on the first start): the effect is mounted under the splash, and its first frames
  // draw every part (glowing blades, flash, dust, stars, logo light), so the phone prepares their drawing before the
  // intro, not during it. Dec 22: drawn in their real places, hidden by the NOVA splash on top. They used to be clipped
  // to a 2 px corner, and Skia skips anything outside the clip, so nothing was really prepared (a profile showed the
  // drawing programs still being built during the intro). Paint, colour and circle shape are made once.
  const warm = useSharedValue(0);
  useFrameCallback((fi) => {
    'worklet';
    let t: number;
    // the warm-up waits for the logo pictures, so its last frame also prepares the logo light (rings + sweep)
    const warming = clock.value < 0 && warm.value < 4 && imgs.value !== null && splashUp.value === 1;
    if (clock.value < 0 && warm.value === 4) { warm.value = 5; pic.value = empty; return; } // warm-up done: clear it
    if (clock.value < 0 && !warming) return;
    let shineP = -1;
    if (warming) { t = [300, 800, 1000, T.shine + 300][warm.value]; if (warm.value === 3) shineP = 0.3; warm.value += 1; }
    else {
      if (clock.value < 0 || clock.value > FX_END + 50) return;
      // the intro's first picture: the NOVA splash leaves in this same frame (no blank frame between them)
      if (clock.value === 0) { splashUp.value = 0; scheduleOnRN(bootMark, 'intro first frame'); }
      if (clock.value <= FX_END && clock.value + (fi.timeSincePreviousFrame ?? 16) > FX_END) scheduleOnRN(bootMark, 'intro effects end');
      clock.value += fi.timeSincePreviousFrame ?? 16;
      t = clock.value;
    }
    // progress 0..1 of a part that starts at `at` and lasts `dur`
    const prog = (at: number, dur: number, ease: boolean) => { const x = Math.max(0, Math.min(1, (t - at) / dur)); return ease ? easeOut(x) : x; };
    const c = frameBegin(slot);
    const p = kit.paint;
    p.setShader(null); p.setMaskFilter(null); p.setAlphaf(1);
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
    // the logo light, in the logo's own box, moved and scaled exactly like Home's logo
    const sp = shineP >= 0 ? shineP : logo.shine.value;
    const im = imgs.value;
    if (im && sp > 0 && sp < 1) {
      const { w, h } = logo;
      c.save();
      c.translate(-cx, -cy); // back to screen space (the part above drew around the saber cross)
      const sv = shineP >= 0 ? 1 : logo.slam.value;
      const gl = shineP >= 0 ? 0 : logo.glide.value;
      const sc = lerpTo(sv, [0, 0.42, 0.7, 1], [2.3, 0.9, 1.05, 1]) * (logo.s0 + (1 - logo.s0) * gl);
      c.translate(logo.cx, logo.cy + logo.dy * (1 - gl));
      c.scale(sc, sc);
      c.translate(-w / 2, -h / 2);
      // two rings spread from behind the logo: drawn, then cut away where the logo is (so they stay behind it)
      saveLayerIn(c, kit.plain, -w, -h, w * 3, h * 3);
      const D = w * 1.08;
      for (let i = 0; i < 2; i++) {
        const q = (sp - (i === 0 ? 0 : RING2)) / RING;
        if (q <= 0 || q >= 1) continue;
        const e = 1 - (1 - q) * (1 - q) * (1 - q);
        const bw = (i === 0 ? 2.5 : 1.8) * k;
        const r = (D / 2) * (0.556 + 0.444 * e);
        kit.ringPaint.setStrokeWidth(bw * (0.556 + 0.444 * e));
        kit.ringPaint.setAlphaf(0.92 * Math.pow(1 - q, 1.5));
        c.drawCircle(w / 2, h / 2, r - (bw * (0.556 + 0.444 * e)) / 2, kit.ringPaint);
      }
      c.drawImageRect(im.shadow, { x: 0, y: 0, width: im.shadow.width(), height: im.shadow.height() }, { x: 0, y: 0, width: w, height: h }, kit.cut);
      c.restore();
      // the sweep: a soft band along the diagonal, drawn only where the logo is
      if (sp < SWEEP) {
        const pad = w * (74 / 837);
        const L = w + h * 0.55;
        const ux = w / L, uy = (h * 0.55) / L;
        const at = (-0.15 + 1.3 * (sp / SWEEP)) * L;
        saveLayerIn(c, kit.plain, 0, 0, w, h);
        const iw = im.plain.width(), ih = im.plain.height();
        const bs = Math.min((w - pad * 2) / iw, (h - pad * 2) / ih);
        const dw = iw * bs, dh = ih * bs;
        c.drawImageRect(im.plain, { x: 0, y: 0, width: iw, height: ih }, { x: (w - dw) / 2, y: (h - dh) / 2, width: dw, height: dh }, kit.plain);
        // the band's gradient is made once around 0 (sweepShader) and slid along the diagonal by moving the canvas
        const ox = at * ux, oy = at * uy;
        c.translate(ox, oy);
        c.drawRect({ x: -ox, y: -oy, width: w, height: h }, kit.lit);
        c.restore();
      }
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
