import { Canvas, Picture, Skia, TextAlign, TextDirection, useTypeface, type SkPicture, type SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { useFrameSlot } from '@/features/engine/liveLoop';
import { frameBegin, frameEnd } from '@/features/engine/draw';
import { debugFlags } from '@/features/admin/debug';
import { useEffect, useMemo, useRef } from 'react';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { Lang } from '@/i18n/strings';

/**
 * The words that flash in the middle of play (Yazan 2026-12-14: "Sweet!", combo and floor lines, score pops), drawn by
 * the engine instead of as app views. Each line is laid out ONCE when it is said (font, Arabic joining, shadow) and kept
 * as a ready picture; a Skia layer that is always there draws the pictures on the UI thread, fading them in and out.
 * Nothing is built, measured or laid out on screen while the game runs, so a line coming or going costs no frame.
 *
 * One layer per screen: `const pops = usePops()`, `<PopLayer pops={pops} />` over the play space (it fills its parent),
 * then `pops.show(...)` from anywhere on the app thread.
 */
const N = 8;
const IN_MS = 180;
const OUT_MS = 150;
/** per slot: x (NaN = middle of the layer), y (centre), t0 (Date.now at start), ms (life; 0 = free) */
const M = 4;

export type PopLook = {
  /** font size, line height of the old text views is ignored: y is the line's centre */
  size: number;
  color: string;
  shadow: string;
  shadowY: number;
  blur: number;
  /** wider lines shrink to fit, down to 70% (like the old fit-to-width text) */
  maxW: number;
};

export type Pops = {
  show: (text: string, o: { x?: number; y: number; look: PopLook; ms: number; key?: string }) => void;
  clear: () => void;
  /** set by the layer */
  lang: { current: Lang };
  pics: SharedValue<(SkPicture | null)[]>;
  meta: SharedValue<number[]>;
  width: SharedValue<number>;
  /** the words of this frame, put together by the layer; a game drawing its own canvas draws this picture in it
   *  (PopLayer `embed`), so the words cost no extra screen layer (Dec 20 drop finder) */
  pic: SharedValue<SkPicture>;
  /** the layer's frame work, switched on while a line is up (set by the layer) */
  run: { current: ((on: boolean) => void) | null };
};

// the two title fonts, loaded once for the whole app (the first layer that mounts starts it)
let provider: SkTypefaceFontProvider | null = null;
const LILITA = require('../../../node_modules/@expo-google-fonts/lilita-one/400Regular/LilitaOne_400Regular.ttf');
const BALOO = require('../../../node_modules/@expo-google-fonts/baloo-bhaijaan-2/800ExtraBold/BalooBhaijaan2_800ExtraBold.ttf');

const BIG = 100000;
/** drop finder: pop-up lines that took long to build (the frame report lists them) */
export const popSlow: { at: number; ms: number; text: string }[] = [];
/**
 * Dec 20 (REC: "Floor 100" took 51 ms to build the first time, 13-21 ms later): the first line in a font pays for
 * setting up its letters. The words are now (1) warmed once when the fonts load, under the game loading page, with
 * every digit and letter the lines use in both fonts, and (2) each built line is kept, so a line seen before
 * ("Floor 200" again, "Perfect!") costs nothing.
 */
const kept = new Map<string, SkPicture>();
const WARM_EN = 'Floor 0123456789 Perfect! Great Combo x+ Nice Boost Shield Saved Wow Best ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz';
const WARM_AR = 'الدور ٠١٢٣٤٥٦٧٨٩ 0123456789 ممتاز رائع كومبو جميل أفضل ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
function warmFonts() {
  const look: PopLook = { size: 40, color: '#FFF3DE', shadow: 'rgba(58,30,16,0.85)', shadowY: 3, blur: 4, maxW: 300 };
  build(WARM_EN, look, false);
  build(WARM_AR, look, true);
}
function record(text: string, look: PopLook, ar: boolean): SkPicture | null {
  const key = `${ar ? 'a' : 'e'}|${text}|${look.size}|${look.color}|${look.shadow}|${look.shadowY}|${look.blur}|${look.maxW}`;
  const got = kept.get(key);
  if (got) return got;
  const pic = build(text, look, ar);
  if (pic) { if (kept.size >= 80) kept.delete(kept.keys().next().value as string); kept.set(key, pic); }
  return pic;
}
function build(text: string, look: PopLook, ar: boolean): SkPicture | null {
  if (!provider) return null;
  const para = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center, textDirection: ar ? TextDirection.RTL : TextDirection.LTR }, provider)
    .pushStyle({
      color: Skia.Color(look.color),
      fontFamilies: [ar ? 'Baloo' : 'Lilita'],
      fontSize: look.size,
      shadows: [{ color: Skia.Color(look.shadow), offset: { x: 0, y: look.shadowY }, blurRadius: look.blur }],
    })
    .addText(text)
    .pop()
    .build();
  para.layout(BIG);
  const w = Math.max(1, para.getLongestLine());
  const h = para.getHeight();
  const s = Math.max(0.7, Math.min(1, look.maxW / w));
  const rec = Skia.PictureRecorder();
  const c = rec.beginRecording(Skia.XYWHRect(-w, -h * 2, w * 2, h * 4));
  c.scale(s, s);
  // the line is centred in a very wide box: move that centre to 0, 0
  para.paint(c, -BIG / 2, -h / 2);
  return rec.finishRecordingAsPicture();
}

export function usePops(): Pops {
  const pics = useSharedValue<(SkPicture | null)[]>(new Array(N).fill(null));
  const pic = useSharedValue<SkPicture>(emptyPic());
  const meta = useSharedValue<number[]>(new Array(N * M).fill(0));
  const width = useSharedValue(0);
  const lang = useRef<Lang>('en');
  const keys = useRef<(string | undefined)[]>(new Array(N).fill(undefined));
  const next = useRef(0);
  const run = useRef<((on: boolean) => void) | null>(null);
  const stop = useRef<ReturnType<typeof setTimeout> | null>(null);
  const api = useMemo<Pops>(() => ({
    lang, pics, meta, width, run, pic,
    show(text, o) {
      if (debugFlags().noHud) return; // drop finder switch: no pop-up words
      const t0 = performance.now();
      const pic = record(text, o.look, lang.current === 'ar');
      const ms = performance.now() - t0;
      if (ms > 12) { popSlow.push({ at: Date.now(), ms: Math.round(ms), text }); if (popSlow.length > 20) popSlow.shift(); }
      if (!pic) return;
      const now = Date.now();
      const m = meta.value;
      // a line with the same key takes the old one's place; otherwise the next slot (the oldest one goes)
      let i = o.key ? keys.current.findIndex((k, j) => k === o.key && now - m[j * M + 2] < m[j * M + 3]) : -1;
      if (i < 0) { i = next.current; next.current = (next.current + 1) % N; }
      keys.current[i] = o.key;
      const nm = m.slice();
      nm[i * M] = o.x ?? NaN; nm[i * M + 1] = o.y; nm[i * M + 2] = now; nm[i * M + 3] = o.ms;
      const np = pics.value.slice();
      np[i] = pic;
      pics.value = np;
      meta.value = nm;
      // the layer works each frame only while a line is up, and rests (no frame work at all) a moment after the last
      run.current?.(true);
      if (stop.current) clearTimeout(stop.current);
      let end = 0;
      for (let j = 0; j < N; j++) end = Math.max(end, nm[j * M + 2] + nm[j * M + 3]);
      stop.current = setTimeout(() => run.current?.(false), end - now + 120);
    },
    clear() {
      meta.value = new Array(N * M).fill(0);
      keys.current.fill(undefined);
    },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  return api;
}

let empty: SkPicture | null = null;
function emptyPic() {
  if (!empty) { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); empty = r.finishRecordingAsPicture(); }
  return empty;
}

// one plain style object (the web Canvas can't take a list of styles)
const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 9 } as const;

/**
 * `embed` (Dec 20 drop finder: every full-screen canvas is one more layer the phone blends each frame): the layer
 * draws no canvas of its own; the game draws `pops.pic` inside its own canvas. `embed.w` = the width the lines centre in.
 */
export function PopLayer({ pops, lang, embed }: { pops: Pops; lang: Lang; embed?: { w: number } }) {
  // (one typeface each, like the floor numbers' font: this way also works on the web)
  const lilita = useTypeface(LILITA);
  const baloo = useTypeface(BALOO);
  if (lilita && baloo && !provider) {
    provider = Skia.TypefaceFontProvider.Make();
    provider.registerFont(lilita, 'Lilita');
    provider.registerFont(baloo, 'Baloo');
    warmFonts();
  }
  pops.lang.current = lang;
  const { meta, pics, width, pic } = pops;
  const none = useMemo(emptyPic, []);
  const ew = embed?.w;
  useEffect(() => { if (ew !== undefined) width.value = ew; }, [ew]); // eslint-disable-line react-hooks/exhaustive-deps
  const idle = useSharedValue(true);
  const slot = useFrameSlot('pops');
  const paint = useMemo(() => Skia.Paint(), []);
  // each frame on the UI thread: while a line is up, the ready pictures are put together with their fade; otherwise
  // nothing is done at all
  const cb = useFrameCallback(() => {
    'worklet';
    const m = meta.value;
    const now = Date.now();
    let up = false;
    for (let i = 0; i < N; i++) { const t = now - m[i * M + 2]; if (m[i * M + 3] > 0 && t >= 0 && t <= m[i * M + 3]) { up = true; break; } }
    if (!up) {
      if (!idle.value) { idle.value = true; pic.value = none; }
      return;
    }
    idle.value = false;
    const ps = pics.value;
    const c = frameBegin(slot);
    const p = paint;
    for (let i = 0; i < N; i++) {
      const ms = m[i * M + 3];
      const t = now - m[i * M + 2];
      const one = ps[i];
      if (!one || ms <= 0 || t < 0 || t > ms) continue;
      const a = Math.min(1, t / IN_MS, (ms - t) / OUT_MS);
      const x = m[i * M];
      c.save();
      c.translate(x === x ? x : width.value / 2, m[i * M + 1]);
      p.setAlphaf(a);
      c.saveLayer(p);
      c.drawPicture(one);
      c.restore();
      c.restore();
    }
    pic.value = frameEnd(slot);
  }, false);
  pops.run.current = (on) => cb.setActive(on);
  // while no line is up the layer is fully transparent, so the phone skips it (a canvas is a layer blended every frame)
  const shown = useAnimatedStyle(() => ({ opacity: idle.value ? 0 : 1 }));
  if (embed) return null;
  return (
    <Animated.View pointerEvents="none" onLayout={(e) => { pops.width.value = e.nativeEvent.layout.width; }} style={[FILL, shown]}>
      <Canvas pointerEvents="none" style={FILL}>
        <Picture picture={pic} />
      </Canvas>
    </Animated.View>
  );
}
