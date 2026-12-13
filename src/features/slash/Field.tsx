import { Canvas, Picture } from '@shopify/react-native-skia';
import { LiveList, useLive } from '@/features/engine/live';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSkImages } from '@/features/engine/images';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { useI18n } from '@/i18n';
import type { Blade } from './blades';
import { newSlashStore, slashPictures, useSlashFrames, type SlashStore } from './Canvas';
import { type EngineEvent, type Tone } from './engine';
import { slashEngine, type SlashHost, type SlashMirror } from './host';
import { RADIUS } from './tune';
import { motionAt } from './ui';

/**
 * Meteor Slash's field: the whole screen is the play space (Yazan 2026-12-02: no board, like the big slicing games).
 * Since 2026-12-13 (Yazan: uneven frames on a 120 Hz phone) the rules run on the UI thread too (host.ts): the Skia
 * frame steps them and draws what they say in the same frame (Canvas.tsx), and the finger cuts straight into them from
 * the gesture, so a busy app thread can't hold back a frame or a cut. The app thread hears the events and a few
 * numbers. `oy` is where the meteors' space starts (under the HUD); meteors still fly behind it.
 *
 * The swipe ribbon is drawn from the finger's own points; only while a rival effect bends the blade (Static's lag,
 * Kit's tape) do the rules draw it.
 */
/** web: a swipe never selects the pictures */
const NO_SELECT = { userSelect: 'none' } as object;

const TONE: Record<Tone, string> = {
  plain: '#FFFFFF', combo: '#FFD23F', gold: '#FFD23F', bad: '#FF6A5A', crit: '#FF4FD8', rush: '#FFB13B', ice: '#BFEFFF', fire: '#FFB13B', swarm: '#F4B8FF', core: '#FFE08A', blitz: '#7FF0C0', shield: '#BFE6FF', heart: '#FF8FA8',
};
type Pop = { id: number; text: string; x: number; y: number; tone: Tone; big?: boolean };

export type FieldProps = {
  host: SlashHost;
  W: number;
  H: number;
  oy: number;
  k: number;
  blade: Blade;
  /** meteors move (false = paused or a cut-in) */
  running: boolean;
  /** swipes cut (false during Argo's freeze, a sheet, the end) */
  canCut: boolean;
  fx?: BoardEffect | null;
  onEvents: (e: EngineEvent[]) => void;
  /** HUD drawn over the meteors (score, hearts, helpers) */
  children?: ReactNode;
};

export function Field({ host, W, H, oy, k, blade, running, canCut, fx, onEvents, children }: FieldProps) {
  const { t, titleFont } = useI18n();
  const cheers = useCheer('slash');
  // the swipe on the UI thread: points x, y, time (s), and the flags the frame sets
  const pts = useSharedValue<number[]>([]);
  const touching = useSharedValue(0);
  const uiOn = useSharedValue(true);
  const mirror = useSharedValue(false);
  const cutOk = useSharedValue(false);
  useEffect(() => { cutOk.value = canCut && running; }, [canCut, running]); // eslint-disable-line react-hooks/exhaustive-deps
  const engineTrail = useSharedValue<{ pts: number[]; down: boolean }>({ pts: [], down: false });
  // the game clock: the rules' own game time, moved on the UI thread (host.ts, Canvas.tsx)
  const clock = useSharedValue(0);
  const run = useSharedValue(running);
  useEffect(() => { run.value = running; }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const store = useSharedValue<SlashStore>(newSlashStore());
  const pops = useLive<Pop[]>([]);
  const popId = useRef(1);
  const placed = useRef<{ x: number; y: number; at: number }[]>([]);
  const live = useRef({ host, onEvents, W, k, t, cheers });
  live.current = { host, onEvents, W, k, t, cheers };
  const zoneH = H - oy;
  // Play again hands in a new host: the field stays mounted (no rebuild = no lag, Yazan 2026-12-06), only its words
  // and swipe clear; the new rules are made on the UI thread here and dropped when the field lets go of them
  useEffect(() => {
    pops.set([]);
    placed.current = [];
    pts.value = [];
    host.start(W, zoneH, k, blade);
    return () => host.stop();
  }, [host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { host.send({ c: 'size', W, H: zoneH, k }); }, [host, W, zoneH, k]);
  useEffect(() => { host.send({ c: 'blade', b: blade }); }, [host, blade]);
  // screenshot builds only: the test driver reads the host
  useEffect(() => { if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __slash?: unknown }).__slash = { host, store, oy, offX: 0 }; }, [host, oy]); // eslint-disable-line react-hooks/exhaustive-deps

  const imgs = useSkImages(useMemo(() => slashPictures(blade), [blade]), [blade.id]);
  // the app thread hears the events (pops, cheers, sounds, the board's own rules) with the mirror of the numbers it reads
  const onRN = useMemo(() => (m: SlashMirror, ev: EngineEvent[]) => {
    const L = live.current;
    L.host.take(m);
    if (!ev.length) return;
    const add: Pop[] = [];
    for (const e of ev) {
      if (e.type === 'combo' && e.n >= 4) L.cheers.big(e.n >= 9 ? 2 : e.n >= 6 ? 1 : 0);
      if (e.type !== 'pop') continue;
      const text = L.t(e.key as never).replace('{n}', String(e.n ?? ''));
      // two words at once (combo + Blitz, Rush + crit) never sit on top of each other: the later one moves down a line
      const pnow = performance.now(), lh = (e.big ? 44 : 32) * L.k;
      placed.current = placed.current.filter((q) => pnow - q.at < 900);
      let y = e.y;
      while (placed.current.some((q) => Math.abs(q.y - y) < lh * 0.9 && Math.abs(q.x - e.x) < L.W * 0.45)) y += lh;
      placed.current.push({ x: e.x, y, at: pnow });
      add.push({ id: popId.current++, text, x: e.x, y, tone: e.tone, big: e.big });
    }
    if (add.length) pops.set([...pops.v.slice(-5), ...add]);
    L.onEvents(ev);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const frames = useSlashFrames({ host: host.id, view: { W, oy, zoneH, H, R: RADIUS * k, k }, blade, imgs, store, clock, running: run, fingers: pts, touching, uiOn, mirror, engineTrail, onRN });

  // a rival's effect also hinders the blade (engine HEX_OF): it starts with the picture and ends with it
  useEffect(() => {
    if (fx) host.hexOn(fx.id, fx.ms / 1000, W / 2, H / 2 - oy);
    else if (host.hex) host.hexOff();
  }, [fx?.id, fx?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  // swipes (the field's own coordinates: every child ignores touches). The touch layer is the effects' square (S x S),
  // the field sits in it at (offX, offY). The finger cuts on the UI thread, straight into the rules.
  const S = Math.max(W, H);
  const offX = (S - W) / 2;
  const offY = (S - H) / 2;
  const id = host.id;
  const point = (x: number, y: number) => {
    'worklet';
    if (!uiOn.value || !cutOk.value) return;
    const now = Date.now() / 1000;
    const p = pts.value;
    // the old end of the swipe goes (TRAIL_S)
    let i = 0;
    while (i < p.length && p[i + 2] < now - 0.16) i += 3;
    const q = i ? p.slice(i) : p.slice();
    q.push(mirror.value ? W - x : x, y, now);
    pts.value = q;
  };
  const touch = (x: number, y: number, phase: 'start' | 'move' | 'end') => {
    'worklet';
    const e = slashEngine(id);
    if (e) e.touchAt(x, y, phase, cutOk.value);
  };
  // made once per field size and host (a new gesture every render would re-send it to the UI thread)
  const pan = useMemo(() => Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .shouldCancelWhenOutside(false)
    .onBegin((e) => {
      const x = e.x - offX;
      const y = e.y - offY - oy;
      touching.value = 1;
      pts.value = [];
      point(x, y);
      touch(x, y, 'start');
    })
    .onUpdate((e) => {
      const x = e.x - offX;
      const y = e.y - offY - oy;
      point(x, y);
      touch(x, y, 'move');
    })
    .onFinalize((e) => {
      touching.value = 0;
      touch(e.x - offX, e.y - offY - oy, 'end');
    }), [id, W, H, oy]); // eslint-disable-line react-hooks/exhaustive-deps

  const world = (
    <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: offX, top: offY, width: W, height: H }}>
      <Picture picture={frames.world} />
    </Canvas>
  );

  return (
    <View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden' }, NO_SELECT]}>
      <GestureDetector gesture={pan}>
      <View style={{ position: 'absolute', left: -offX, top: -offY, width: S, height: S }}>
        <BoardFx fx={fx ?? null} S={S} radius={0} grid={{ n: 6, pad: 0, tile: S / 6, gap: 0 }} unit={(Math.min(W, 520) / 340) * 1.05} colorAt={(x, y) => colorAt(store, clock, x - offX, y - offY - oy)}>
          {world}
        </BoardFx>
        {/* the blade: over the meteors and over any effect, so you always see your swipe */}
        <View pointerEvents="none" style={{ position: 'absolute', left: offX, top: offY + oy, width: W, height: zoneH }}>
          <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: W, height: zoneH }}>
            <Picture picture={frames.front} />
          </Canvas>
          <LiveList live={pops} ms={900}>{(list) => list.map((p) => (
            <Animated.View key={p.id} entering={appear()} exiting={disappear()} style={{ position: 'absolute', left: Math.max(8 * k, Math.min(W - 228 * k, p.x - 110 * k)), top: Math.max(4 * k, p.y - 24 * k), width: 220 * k, alignItems: 'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: (p.big ? 30 : 22) * k, lineHeight: (p.big ? 44 : 32) * k, color: TONE[p.tone], textShadowColor: 'rgba(58,30,16,0.75)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 4 * k }}>{p.text}</Text>
            </Animated.View>
          ))}</LiveList>
        </View>
      </View>
      </GestureDetector>
      <CheerPop cheer={cheers.cheer} k={k} top={oy + H * 0.16} />
      {children}
    </View>
  );
}

/** Pixel's effect samples the field: the colour of the meteor under a point (from the screen's own numbers, read
 * from the UI thread once per sampling) */
let seen: { at: number; st: SlashStore | null; now: number } = { at: 0, st: null, now: 0 };
function colorAt(store: SharedValue<SlashStore>, clock: SharedValue<number>, x: number, y: number) {
  if (Date.now() - seen.at > 200) seen = { at: Date.now(), st: store.value, now: clock.value };
  const st = seen.st;
  if (!st) return '#F3E5CC';
  const m = motionAt(st.segs, seen.now);
  for (const b of st.bodies) {
    if (!b) continue;
    const d = m - b.m0;
    const bx = b.x0 + b.vx * d, by = b.y0 + b.vy * d + 0.5 * b.g * d * d;
    if (Math.hypot(bx - x, by - y) < b.view) return b.tint ?? '#5B5568';
  }
  return '#F3E5CC';
}
