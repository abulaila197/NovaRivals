import { Canvas, Picture, Skia, type SkImage, type SkPicture } from '@shopify/react-native-skia';
import { useFrameSlot } from '@/features/engine/liveLoop';
import { frameBegin, frameEnd, rrxy } from '@/features/engine/draw';
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { CharId } from '@/features/characters/data';
import { loadImage } from '@/features/engine/images';
import { drawFx, EFFECT_IDS, fxShapes, prepFx, type EffectId, type FxPrep } from './fxDraw';
import { useCoverWarm } from '@/features/loading/coverWarm';
import { useFxClock } from './fxClock';

export { gearPath, SPLAT, type EffectId } from './fxDraw';

/**
 * The 15 rival special effects (approved looks: effects-v1 previews, Yazan 2026-11-27; light versions 2026-12-05/06).
 * Each covers the WHOLE board, is the same in every game, and while it plays the board is locked. The ids stay as they
 * were (games read them for what stays behind). Base time 3 s (Yazan 2026-11-28); stars, skins and weapons change it.
 *
 * Since 2026-12-07 (Yazan: effects sometimes missing or only their end shown) every board has ONE Skia canvas over it,
 * mounted with the board and idle until an effect starts: nothing mounts or decodes when a rival casts. The effect
 * plays on the UI thread on its own clock (held by a pause), and tells the screen it is over from its own last frame
 * (fxClock.ts), so it always plays whole.
 */
export const EFFECT_OF: Record<CharId, EffectId> = {
  bibo: 'visorFog', linky: 'static', bloop: 'underwater', pixel: 'pixelate', sprocket: 'boltRain', kit: 'cautionTape',
  bulwark: 'groundPound', vex: 'starryNight', nimbus: 'snowDrift', ember: 'clawSlash', cortex: 'mindBlur', zenith: 'disco',
  argo: 'freeze', sovereign: 'blackout', halo: 'featherStorm',
};
export const BASE_EFFECT_MS = 3000;

/** The effect playing on a board: which, how long, and when it started (a new `at` restarts it). */
export type BoardEffect = { id: EffectId; ms: number; at: number };
/** Where the tiles are, so effects can sit on them (Vex's stars) or sample them (Pixel). */
export type BoardGrid = { n: number; pad: number; tile: number; gap: number };

const NOISE = [
  require('../../../assets/fx/noise-0.webp'), require('../../../assets/fx/noise-1.webp'), require('../../../assets/fx/noise-2.webp'),
  require('../../../assets/fx/noise-3.webp'), require('../../../assets/fx/noise-4.webp'), require('../../../assets/fx/noise-5.webp'),
];
let noiseImgs: SkImage[] = [];
const noiseReady = () => Promise.all(NOISE.map(loadImage)).then((a) => { noiseImgs = a.filter((x): x is SkImage => !!x); return noiseImgs; });

const cellCenters = (g: BoardGrid) => {
  const out: { x: number; y: number }[] = [];
  for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) out.push({ x: g.pad + c * (g.tile + g.gap) + g.tile / 2, y: g.pad + r * (g.tile + g.gap) + g.tile / 2 });
  return out;
};
function emptyPicture() {
  const r = Skia.PictureRecorder();
  r.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return r.finishRecordingAsPicture();
}
type Playing = { id: EffectId; ms: number; at: number; prep: FxPrep };

/**
 * A board with its effect layer. `children` is the board, drawn once; the effect is drawn over it, clipped to the
 * board's rounded corners. `colorAt` gives the colour under a point of the board (for Pixel).
 */
export function BoardFx({ fx, S, radius, grid, colorAt, children, unit, out }: {
  fx: BoardEffect | null; S: number; radius: number; grid: BoardGrid; colorAt: (x: number, y: number) => string; children: ReactNode;
  /** optional: the effects' size unit (default S / 340); a full-screen game keeps the pieces at a phone board's size */
  unit?: number;
  /** optional (Dec 20 drop finder): the effect goes into this picture and BoardFx draws no canvas of its own; the
   *  game draws it inside its single canvas (in BoardFx's S x S space), so the effect costs no extra screen layer */
  out?: SharedValue<SkPicture>;
}) {
  const { hold, done } = useFxClock();
  const u = unit ?? S / 340;
  const empty = useMemo(emptyPicture, []);
  const own = useSharedValue<SkPicture>(empty);
  const pic = out ?? own;
  const cur = useSharedValue<Playing | null>(null);
  const tm = useSharedValue(0);
  const noise = useSharedValue<SkImage[]>(noiseImgs);
  // Sovereign: the light follows your finger when you move it on the board
  const light = useSharedValue({ x: -1, y: -1 });
  const shapes = useMemo(fxShapes, []);
  const doneRef = useRef(done);
  doneRef.current = done;
  const finish = useMemo(() => (at: number) => doneRef.current(at), []);
  useEffect(() => { if (!noiseImgs.length) noiseReady().then((a) => { noise.value = a; }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    light.value = { x: -1, y: -1 };
    if (!fx) { cur.value = null; return; }
    const prep = prepFx(fx.id, S, u, cellCenters(grid), colorAt);
    tm.value = 0;
    cur.value = { id: fx.id, ms: fx.ms, at: fx.at, prep };
  }, [fx?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dec 21 (first-game drop after the update): under the game loading page, every rival effect is drawn once (fading
  // in, and at full strength), one per frame, so the graphics chip has them ready before the first rival casts
  const covered = useCoverWarm();
  const warmList = useSharedValue<{ id: EffectId; prep: FxPrep }[]>([]);
  const warmI = useSharedValue(0);
  useEffect(() => {
    if (covered.value !== 1) return;
    warmList.value = EFFECT_IDS.map((id) => ({ id, prep: prepFx(id, S, u, cellCenters(grid), colorAt) }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const slot = useFrameSlot('fx');
  // one callback for as long as the board's size stays (a new callback every render would re-send it to the UI thread)
  const onFrame = useCallback((fi: { timeSincePreviousFrame: number | null }) => {
    'worklet';
    const cu = cur.value;
    if (!cu) {
      const wl = warmList.value;
      if (covered.value === 1 && warmI.value < wl.length) {
        const w = wl[warmI.value];
        warmI.value += 1;
        const c = frameBegin(slot);
        c.save();
        c.clipRRect(rrxy(0, 0, S, S, radius, radius), 1, true);
        drawFx(c, w.id, 120, 3000, w.prep, shapes, noise.value, light.value);
        drawFx(c, w.id, 1500, 3000, w.prep, shapes, noise.value, light.value);
        c.restore();
        pic.value = frameEnd(slot);
        return;
      }
      if (pic.value !== empty) pic.value = empty;
      return;
    }
    const dt = Math.min(50, fi.timeSincePreviousFrame ?? 16);
    if (!(hold && hold.value)) tm.value += dt;
    const t = tm.value;
    if (t >= cu.ms) {
      cur.value = null;
      pic.value = empty;
      scheduleOnRN(finish, cu.at);
      return;
    }
    const c = frameBegin(slot);
    c.save();
    c.clipRRect(rrxy(0, 0, S, S, radius, radius), 1, true);
    drawFx(c, cu.id, t, cu.ms, cu.prep, shapes, noise.value, light.value);
    c.restore();
    pic.value = frameEnd(slot);
  }, [S, radius, slot]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrameCallback(onFrame);

  const shown = useAnimatedStyle(() => ({ opacity: cur.value ? 1 : 0 }));
  const onTouch = (e: GestureResponderEvent) => { light.value = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }; };
  const dark = fx?.id === 'blackout';
  return (
    <View style={{ width: S, height: S }} onTouchStart={dark ? onTouch : undefined} onTouchMove={dark ? onTouch : undefined}>
      {children}
      {out ? null : (
        // no effect playing: fully transparent, so the phone skips this layer (Dec 20 drop finder)
        <Animated.View pointerEvents="none" style={[{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: S, height: S }, shown]}>
          <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: S, height: S }}>
            <Picture picture={pic} />
          </Canvas>
        </Animated.View>
      )}
    </View>
  );
}
