import { Canvas, Group, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { debugFlags } from '@/features/admin/debug';

/**
 * One screen layer for a whole canvas game (Dec 20 drop finder). Sky Tower and Meteor Slash used 4-5 full-screen Skia
 * canvases (world, rival effect, front, pop-up words, comments) and Jet Hop 2. Each canvas is its own layer that the
 * phone blends over the others on every frame, and with drawing switched off the late frames went from 88 to 9. Here
 * the same pictures are drawn, in the same order, inside ONE canvas.
 * `x, y` move a picture drawn in another space (the rival effect is drawn in its S x S square); `clip` keeps a picture
 * inside a box (Meteor Slash's play zone).
 * Admin 'Game screen: solid' (debugFlags.opaque, test) makes the canvas opaque, which on Android is a SurfaceView the
 * display chip shows by itself, with no blending at all. Only for games whose picture fills the whole screen.
 */
export type SurfaceLayer = { pic: SharedValue<SkPicture>; x?: number; y?: number; clip?: { x: number; y: number; width: number; height: number } };

export function GameSurface({ left, top, W, H, layers, solid }: { left: number; top: number; W: number; H: number; layers: SurfaceLayer[]; solid?: boolean }) {
  // read once when the game opens: the native view type can't change while it is shown
  const opaque = useMemo(() => !!solid && !!debugFlags().opaque, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Canvas opaque={opaque} pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left, top, width: W, height: H }}>
      {layers.map((l, i) => (l.x || l.y || l.clip ? (
        <Group key={i} clip={l.clip} transform={l.x || l.y ? [{ translateX: l.x ?? 0 }, { translateY: l.y ?? 0 }] : undefined}>
          <Picture picture={l.pic} />
        </Group>
      ) : <Picture key={i} picture={l.pic} />))}
    </Canvas>
  );
}

let none: SkPicture | null = null;
function emptyPic() {
  if (!none) { const r = Skia.PictureRecorder(); r.beginRecording(Skia.XYWHRect(0, 0, 1, 1)); none = r.finishRecordingAsPicture(); }
  return none;
}
/** a picture slot that starts empty (for BoardFx `out`) */
export function usePictureSlot() {
  return useSharedValue<SkPicture>(emptyPic());
}
