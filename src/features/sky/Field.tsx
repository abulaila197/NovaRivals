import { Canvas, Picture, useFont, type SkFont } from '@shopify/react-native-skia';
import { LiveList, useLive } from '@/features/engine/live';
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useSharedValue } from 'react-native-reanimated';
import type { CharId } from '@/features/characters/data';
import { useSkImages } from '@/features/engine/images';
import { feetOf } from './feet';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { useI18n } from '@/i18n';
import { type Engine, type EngineEvent, type Tone } from './engine';
import { HERO_AR, parseLook, skyPictures, useSkyFrames, type SkyLook } from './Canvas';
import { emptyPack, NPL } from './pack';
import { HERO_K, WALL, WORLD_W } from './tune';

export { PLANK } from './Canvas';

/**
 * Sky Tower's field (look v2, Yazan 2026-12-06): flat colours with no shine, and a new theme (sky, walls, planks) every
 * 50 floors: Morning, Sunset, Night, Space, Aurora. A floor number under every 10th floor; the only text is a floor
 * milestone in the middle of the screen. Big jumps (4+ floors) spin with a trail of ghosts and gold sparks.
 * The whole screen is the field (like Meteor Slash): slide a finger to steer.
 *
 * Since 2026-12-07 (Yazan: smooth like the games it is inspired by) the Skia game engine draws everything on the UI
 * thread's own clock (Canvas.tsx). The rules (engine.ts) follow that clock tick for tick on the app thread and hand over
 * one list of numbers with speeds a frame; the UI thread moves everything on between them by itself. The tower is 390
 * units wide, drawn at `sc` px per unit and centred; on a wide screen the walls run on to the screen edges.
 */
const NO_SELECT = { userSelect: 'none' } as object;
const NO_LOOKS: SkyLook[] = new Array(NPL).fill(null);
const TONE: Record<Tone, string> = { plain: '#FFF3DE', combo: '#F0624D', gold: '#F5B62E', bad: '#FF6A5A', power: '#6FC6FF', heart: '#FF8FA8', shield: '#BFE6FF' };
type Pop = { id: number; key: string; text: string; x: number; y: number; tone: Tone; big?: boolean };

/**
 * screen scale: the tower fills a phone's width; on a tablet it grows until about 700 points of the climb fill the
 * height (Yazan 2026-12-06: the tablet tower was narrow and the climber small), and the walls fill the rest
 */
export function towerScale(W: number, H: number, k: number) {
  return Math.min(W / WORLD_W, Math.max(k, H / 700));
}

export type FieldProps = {
  engine: Engine;
  W: number;
  H: number;
  /** where the play space starts under the header (pops and powers stay under it) */
  oy: number;
  k: number;
  char: CharId;
  running: boolean;
  /** steering works (false during a sheet, the end, a cut-in) */
  canSteer: boolean;
  fx?: BoardEffect | null;
  onEvents: (e: EngineEvent[]) => void;
  children?: ReactNode;
};

export function Field({ engine, W, H, oy, k, char, running, canSteer, fx, onEvents, children }: FieldProps) {
  const { t, titleFont } = useI18n();
  const pops = useLive<Pop[]>([]);
  const popId = useRef(1);
  const live = useRef({ running, canSteer, onEvents });
  live.current = { running, canSteer, onEvents };
  const sc = towerScale(W, H, k);
  const offX = (W - WORLD_W * sc) / 2;
  // the clock lives on the UI thread; the rules follow it (rt = the clock time they have stepped to)
  const clock = useSharedValue(0);
  const run = useSharedValue(running);
  useEffect(() => { run.value = running; }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const rt = useRef(0);
  const pack = useSharedValue<number[]>(useMemo(emptyPack, []));
  const looks = useSharedValue<SkyLook[]>(NO_LOOKS);
  const fxOn = useSharedValue(false);
  useEffect(() => { fxOn.value = !!fx; }, [fx]); // eslint-disable-line react-hooks/exhaustive-deps
  const font = useFont(require('../../../node_modules/@expo-google-fonts/lilita-one/400Regular/LilitaOne_400Regular.ttf'), Math.max(8, 20 * sc));
  const fontSV = useSharedValue<SkFont | null>(null);
  useEffect(() => { fontSV.value = font; }, [font]); // eslint-disable-line react-hooks/exhaustive-deps
  const imgs = useSkImages(useMemo(() => skyPictures(char), [char]), [char]);
  const frames = useSkyFrames({ view: { W, H, sc, offX, k, ar: HERO_AR[char] }, imgs, pack, looks, clock, running: run, fxOn, font: fontSV });

  useEffect(() => { engine.resize(H / sc); }, [engine, H, sc]);
  // Play again hands in a new engine: the field stays mounted (no rebuild = no lag, Yazan 2026-12-06), only its words
  // clear and the clock starts again with the new rules
  useEffect(() => { pops.set([]); clock.value = 0; rt.current = 0; engine.dirty = true; }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __sky?: unknown }).__sky = { engine }; }, [engine]);

  // steering: relative drag (Yazan 2026-12-02). Put a finger anywhere and slide: the character moves as far as the
  // finger does (x DRAG_GAIN), so the thumb never covers it. The finger is read on the UI thread: the Pan adds up how
  // far it moved, and each rules frame takes what was added since the last one.
  const dragSum = useSharedValue(0);
  const dragOn = useSharedValue(0);
  const taken = useRef(0);
  const wasOn = useRef(false);
  const pan = useMemo(() => Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .shouldCancelWhenOutside(false)
    .onBegin(() => { dragOn.value = 1; })
    .onChange((e) => { dragSum.value += e.changeX; })
    .onFinalize(() => { dragOn.value = 0; }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const readDrag = useCallback(() => {
    const sum = dragSum.value;
    const d = sum - taken.current;
    taken.current = sum;
    const on = dragOn.value === 1 && live.current.canSteer;
    // a new finger takes over from where it lands (no jump); a lifted finger stops steering
    if (on) { if (wasOn.current) engine.dragDx += d / sc; engine.dragging = true; }
    else if (wasOn.current) { engine.dragging = false; engine.input = 0; }
    wasOn.current = on;
  }, [engine, sc]); // eslint-disable-line react-hooks/exhaustive-deps

  // the app thread: the rules follow the UI clock, the screen gets their numbers, the game hears the events
  useEffect(() => {
    let raf = 0;
    let sentAt = -1;
    const frame = () => {
      const L = live.current;
      readDrag();
      if (!L.canSteer) { engine.input = 0; engine.dragging = false; }
      const now = clock.value;
      if (now > rt.current) { if (L.running) engine.step(now - rt.current, true); rt.current = now; }
      // a stopped clock (pause, sheets) changes nothing on screen: no new numbers to hand over
      if (now !== sentAt || engine.dirty) {
        sentAt = now;
        const P = engine.snap(rt.current - engine.acc);
        if (engine.dirty) { engine.dirty = false; looks.value = engine.looks.map(parseLook); }
        pack.value = P;
      }
      const ev = engine.drain();
      if (ev.length) {
        const add: Pop[] = [];
        for (const e of ev) {
          if (e.type !== 'pop') continue;
          const text = t(e.key as never).replace('{n}', String(e.n ?? ''));
          add.push({ id: popId.current++, key: e.key, text, x: W / 2, y: H * 0.34, tone: e.tone, big: e.big });
        }
        // a new combo (or floor) line takes the place of the last one, so they never pile up
        if (add.length) pops.set([...pops.v.filter((x) => !add.some((a) => a.key === x.key)).slice(-3), ...add.filter((a, j) => !add.slice(j + 1).some((b) => b.key === a.key))]);
        L.onEvents(ev);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine, sc, offX, H, readDrag]); // eslint-disable-line react-hooks/exhaustive-deps
  // bounces count by this character's feet (feet.ts)
  useEffect(() => { engine.feet = feetOf(char); }, [engine, char]);
  // a rival's effect changes the physics too (engine.hexOn): it starts with the picture and ends with it
  useEffect(() => {
    if (fx) engine.hexOn(fx.id, fx.ms / 1000);
    else engine.hexOff();
  }, [fx?.id, fx?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  const S = Math.max(W, H);
  const fX = (S - W) / 2;
  const fY = (S - H) / 2;

  return (
    <View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', backgroundColor: '#F5E9D3' }, NO_SELECT]}>
      <GestureDetector gesture={pan}>
      <View style={{ position: 'absolute', left: -fX, top: -fY, width: S, height: S }}>
        <BoardFx fx={fx ?? null} S={S} radius={0} grid={{ n: 6, pad: 0, tile: S / 6, gap: 0 }} unit={(Math.min(W, 520) / 340) * 1.05} colorAt={(x, y) => colorAt(engine, (x - fX - offX) / sc, engine.cam + (H - (y - fY)) / sc)}>
          <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: fX, top: fY, width: W, height: H }}>
            <Picture picture={frames.world} />
          </Canvas>
        </BoardFx>
        {/* over any effect: you always see yourself, your power, bolts and sparks */}
        <View pointerEvents="none" style={{ position: 'absolute', left: fX, top: fY, width: W, height: H }}>
          <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: W, height: H }}>
            <Picture picture={frames.front} />
          </Canvas>
          <LiveList live={pops} ms={1500}>{(list) => list.map((p) => (
            <Animated.View key={p.id} entering={appear()} exiting={disappear()} style={{ position: 'absolute', left: W / 2 - 150 * k, top: Math.max(oy + 40 * k, p.y - 30 * k), width: 300 * k, alignItems: 'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 44 * k, lineHeight: 60 * k, color: TONE[p.tone], textShadowColor: 'rgba(58,30,16,0.85)', textShadowOffset: { width: 0, height: 3 * k }, textShadowRadius: 4 * k }}>{p.text}</Text>
            </Animated.View>
          ))}</LiveList>
        </View>
      </View>
      </GestureDetector>
      {children}
    </View>
  );
}

/** Pixel's effect samples the field: what colour is at world point (x, y) */
function colorAt(e: Engine, x: number, y: number) {
  if (x < WALL || x > WORLD_W - WALL) return '#B9824E';
  if (Math.abs(x - e.x) < 18 * HERO_K && y > e.y && y < e.y + 66 * HERO_K) return '#9FD0F0';
  for (const p of e.near(y - 20, y + 20)) {
    const [px, w] = e.geo(p);
    if (x >= px && x <= px + w && y <= p.y && y >= p.y - 18 && e.shown(p) > 0.5 && p.gone < 0) return p.kind === 'move' ? '#7FC7E8' : '#D7A26C';
  }
  return '#F2E4CD';
}
