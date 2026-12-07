import { Canvas, Picture } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useSharedValue } from 'react-native-reanimated';
import { useSkImages } from '@/features/engine/images';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { useI18n } from '@/i18n';
import type { Blade } from './blades';
import { applySlash, newSlashStore, slashPictures, useSlashFrames, type SlashStore } from './Canvas';
import { type Engine, type EngineEvent, type Tone } from './engine';
import type { SlashMsg } from './ui';

/**
 * Meteor Slash's field: the whole screen is the play space (Yazan 2026-12-02: no board, like the big slicing games).
 * Since 2026-12-07 (Yazan: smooth like the games it is inspired by) everything that moves is drawn by the Skia engine
 * on the UI thread's own clock (Canvas.tsx); the rules (engine.ts) follow that clock on the app thread and only send
 * what is born or changes course. `oy` is where the meteors' space starts (under the HUD); meteors still fly behind it.
 *
 * Lag fix (Yazan 2026-12-06: "the slash is very behind"): the finger is read by a gesture on the UI thread, and the
 * swipe ribbon is drawn there from the finger's own points, so it never waits for the JS thread; the engine gets the
 * same points to cut with. Only while a rival effect bends the blade (Static's lag, Kit's tape) does the engine draw it.
 */
/** web: a swipe never selects the pictures */
const NO_SELECT = { userSelect: 'none' } as object;

const TONE: Record<Tone, string> = {
  plain: '#FFFFFF', combo: '#FFD23F', gold: '#FFD23F', bad: '#FF6A5A', crit: '#FF4FD8', rush: '#FFB13B', ice: '#BFEFFF', fire: '#FFB13B', swarm: '#F4B8FF', core: '#FFE08A', blitz: '#7FF0C0', shield: '#BFE6FF', heart: '#FF8FA8',
};
type Pop = { id: number; text: string; x: number; y: number; tone: Tone; big?: boolean };

export type FieldProps = {
  engine: Engine;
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

export function Field({ engine, W, H, oy, k, blade, running, canCut, fx, onEvents, children }: FieldProps) {
  const { t, titleFont } = useI18n();
  const cheers = useCheer('slash');
  const cheersRef = useRef(cheers);
  cheersRef.current = cheers;
  // the swipe on the UI thread: points x, y, time (s), and the flags the JS frame sets
  const pts = useSharedValue<number[]>([]);
  const touching = useSharedValue(0);
  const uiOn = useSharedValue(true);
  const mirror = useSharedValue(false);
  const cutOk = useSharedValue(false);
  const engineTrail = useSharedValue<{ pts: number[]; down: boolean }>({ pts: [], down: false });
  // the game clock lives on the UI thread; the rules follow it
  const clock = useSharedValue(0);
  const run = useSharedValue(running);
  useEffect(() => { run.value = running; }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const store = useSharedValue<SlashStore>(newSlashStore());
  const [pops, setPops] = useState<Pop[]>([]);
  const popId = useRef(1);
  const placed = useRef<{ x: number; y: number; at: number }[]>([]);
  const live = useRef({ running, canCut, onEvents, W, k });
  live.current = { running, canCut, onEvents, W, k };
  const zoneH = H - oy;
  useEffect(() => { engine.resize(W, zoneH, k); }, [engine, W, zoneH, k]);
  // Play again hands in a new engine: the field stays mounted (no rebuild = no lag, Yazan 2026-12-06), only its words
  // and swipe clear, and the clock starts where the new rules start
  useEffect(() => { setPops([]); placed.current = []; pts.value = []; clock.value = engine.rt; }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { engine.blade = blade; }, [engine, blade]);
  // screenshot builds only: the test driver reads where the meteors are
  useEffect(() => { if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __slash?: unknown }).__slash = { engine, oy, offX: 0 }; }, [engine, oy]);

  const imgs = useSkImages(useMemo(() => slashPictures(blade), [blade]), [blade.id]);
  const frames = useSlashFrames({ view: { W, oy, zoneH, H, R: engine.R, k }, blade, imgs, store, clock, running: run, fingers: pts, touching, uiOn, engineTrail });

  // the rules' news goes to the UI thread as it happens
  const apply = useMemo(() => (msgs: SlashMsg[], now: number) => {
    'worklet';
    store.modify((st) => { 'worklet'; applySlash(st, msgs, now); return st; });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const flush = () => {
    const msgs = engine.uiSync();
    if (msgs.length) scheduleOnUI(apply, msgs, engine.rt);
  };

  // the app thread: the rules follow the UI clock, the screen hears what changed, the board hears the events
  useEffect(() => {
    let raf = 0;
    let engineDrew = false;
    const frame = () => {
      const L = live.current;
      const now = clock.value;
      if (now > engine.rt) engine.step(now - engine.rt, true);
      // the UI thread draws the swipe unless an effect bends it (lag / walls); a mirrored blade it mirrors itself
      const ui = engine.hex !== 'lag' && engine.hex !== 'wall';
      engine.uiTrail = ui;
      if (uiOn.value !== ui) uiOn.value = ui;
      if (!ui) { engineTrail.value = engine.trailNow(); engineDrew = true; }
      else if (engineDrew) { engineTrail.value = { pts: [], down: false }; engineDrew = false; }
      const mir = engine.hex === 'mirror';
      if (mirror.value !== mir) mirror.value = mir;
      const ok = L.canCut && L.running;
      if (cutOk.value !== ok) cutOk.value = ok;
      flush();
      const ev = engine.drain();
      if (ev.length) {
        const add: Pop[] = [];
        for (const e of ev) {
          if (e.type === 'combo' && e.n >= 4) cheersRef.current.big(e.n >= 9 ? 2 : e.n >= 6 ? 1 : 0);
          if (e.type !== 'pop') continue;
          const text = t(e.key as never).replace('{n}', String(e.n ?? ''));
          // two words at once (combo + Blitz, Rush + crit) never sit on top of each other: the later one moves down a line
          const pnow = performance.now(), lh = (e.big ? 44 : 32) * L.k;
          placed.current = placed.current.filter((q) => pnow - q.at < 900);
          let y = e.y;
          while (placed.current.some((q) => Math.abs(q.y - y) < lh * 0.9 && Math.abs(q.x - e.x) < L.W * 0.45)) y += lh;
          placed.current.push({ x: e.x, y, at: pnow });
          add.push({ id: popId.current++, text, x: e.x, y, tone: e.tone, big: e.big });
        }
        if (add.length) setPops((p) => [...p.slice(-5), ...add]);
        L.onEvents(ev);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps
  // a rival's effect also hinders the blade (engine HEX_OF): it starts with the picture and ends with it
  useEffect(() => {
    if (fx) engine.hexOn(fx.id, fx.ms / 1000, W / 2, H / 2 - oy);
    else engine.hexOff();
  }, [fx?.id, fx?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  // pops leave after a moment
  useEffect(() => {
    if (!pops.length) return;
    const id = setTimeout(() => setPops((p) => p.slice(1)), 900);
    return () => clearTimeout(id);
  }, [pops]);

  // swipes (the field's own coordinates: every child ignores touches). The touch layer is the effects' square (S x S),
  // the field sits in it at (offX, offY). Each point carries the UI clock's time, so a cut lands where the meteor was
  // when your finger crossed it, even if the app thread was busy.
  const touchJS = (x: number, y: number, phase: 'start' | 'move' | 'end', at: number) => {
    if (at > engine.rt) engine.step(at - engine.rt, true);
    engine.touchAt(x, y, phase, live.current.canCut && live.current.running);
    flush();
  };

  const S = Math.max(W, H);
  const offX = (S - W) / 2;
  const offY = (S - H) / 2;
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
  // made once per field size and engine (a new gesture every render would re-send it to the UI thread)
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
      scheduleOnRN(touchJS, x, y, 'start', clock.value);
    })
    .onUpdate((e) => {
      const x = e.x - offX;
      const y = e.y - offY - oy;
      point(x, y);
      scheduleOnRN(touchJS, x, y, 'move', clock.value);
    })
    .onFinalize((e) => {
      touching.value = 0;
      scheduleOnRN(touchJS, e.x - offX, e.y - offY - oy, 'end', clock.value);
    }), [engine, W, H, oy]); // eslint-disable-line react-hooks/exhaustive-deps

  const world = (
    <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: offX, top: offY, width: W, height: H }}>
      <Picture picture={frames.world} />
    </Canvas>
  );

  return (
    <View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden' }, NO_SELECT]}>
      <GestureDetector gesture={pan}>
      <View style={{ position: 'absolute', left: -offX, top: -offY, width: S, height: S }}>
        <BoardFx fx={fx ?? null} S={S} radius={0} grid={{ n: 6, pad: 0, tile: S / 6, gap: 0 }} unit={(Math.min(W, 520) / 340) * 1.05} colorAt={(x, y) => engine.colorAt(x - offX, y - offY - oy)}>
          {world}
        </BoardFx>
        {/* the blade: over the meteors and over any effect, so you always see your swipe */}
        <View pointerEvents="none" style={{ position: 'absolute', left: offX, top: offY + oy, width: W, height: zoneH }}>
          <Canvas pointerEvents="none" style={{ pointerEvents: 'none', position: 'absolute', left: 0, top: 0, width: W, height: zoneH }}>
            <Picture picture={frames.front} />
          </Canvas>
          {pops.map((p) => (
            <Animated.View key={p.id} entering={appear()} exiting={disappear()} style={{ position: 'absolute', left: Math.max(8 * k, Math.min(W - 228 * k, p.x - 110 * k)), top: Math.max(4 * k, p.y - 24 * k), width: 220 * k, alignItems: 'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: (p.big ? 30 : 22) * k, lineHeight: (p.big ? 44 : 32) * k, color: TONE[p.tone], textShadowColor: 'rgba(58,30,16,0.75)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 4 * k }}>{p.text}</Text>
            </Animated.View>
          ))}
        </View>
      </View>
      </GestureDetector>
      <CheerPop cheer={cheers.cheer} k={k} top={oy + H * 0.16} />
      {children}
    </View>
  );
}
