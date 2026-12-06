import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useAnimatedProps, useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { useI18n } from '@/i18n';
import { BLADE_ART, type Blade } from './blades';
import { NB, NBIT, NBOOM, NCUT, NH, NP, NS, SPRITE_K, TRAIL_S, type Engine, type EngineEvent, type SlotLook, type Snap, type Tone } from './engine';
import { SPRITES } from './sprites';

/**
 * Meteor Slash's field: the whole screen is the play space (Yazan 2026-12-02: no board, like the big slicing games).
 * The engine runs on the JS thread every frame and hands a snapshot of numbers to the UI thread; a fixed pool of
 * views (bodies, halves, sparks, splats, blade bits) only moves, so nothing mounts while you play, and an empty slot
 * runs no animation at all. `oy` is where the meteors' space starts (under the HUD); meteors still fly behind it.
 *
 * Lag fix (Yazan 2026-12-06: "the slash is very behind"): the finger is read by a gesture on the UI thread, and the
 * swipe ribbon is drawn there from the finger's own points, so it never waits for the JS thread; the engine gets the
 * same points to cut with. Only while a rival effect bends the blade (Static's lag, Kit's tape) does the engine draw it.
 */
const APath = Animated.createAnimatedComponent(Path);
/** web: a swipe never selects the pictures */
const NO_SELECT = { userSelect: 'none' } as object;
const EMPTY: Snap = { b: new Array(NB * 8).fill(0), h: new Array(NH * 4).fill(0), p: new Array(NP * 4).fill(0), pc: new Array(NP).fill('#FFFFFF'), s: new Array(NS * 5).fill(0), bo: new Array(NBOOM * 4).fill(-1), tr: [], tip: [0, 0, 0], bi: new Array(NBIT * 5).fill(0), cf: new Array(NCUT * 4).fill(-1), lz: [0, 0, 0, 0, 0], sx: 0, sy: 0, slow: 0, fire: 0 };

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
  const sv = useSharedValue<Snap>(EMPTY);
  // the swipe on the UI thread: points x, y, time (s), and the flags the JS frame sets
  const pts = useSharedValue<number[]>([]);
  const touching = useSharedValue(0);
  const uiOn = useSharedValue(true);
  const mirror = useSharedValue(false);
  const cutOk = useSharedValue(false);
  const clock = useSharedValue(0);
  const [, setVer] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const popId = useRef(1);
  const placed = useRef<{ x: number; y: number; at: number }[]>([]);
  const live = useRef({ running, canCut, onEvents, W, k });
  live.current = { running, canCut, onEvents, W, k };
  const zoneH = H - oy;
  useEffect(() => { engine.resize(W, zoneH, k); }, [engine, W, zoneH, k]);
  // Play again hands in a new engine: the field stays mounted (no rebuild = no lag, Yazan 2026-12-06), only its words and swipe clear
  useEffect(() => { setPops([]); placed.current = []; pts.value = []; }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { engine.blade = blade; }, [engine, blade]);
  // screenshot builds only: the test driver reads where the meteors are
  useEffect(() => { if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __slash?: unknown }).__slash = { engine, oy, offX: 0 }; }, [engine, oy]);

  // the frame loop
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const frame = (ts: number) => {
      const dt = last ? (ts - last) / 1000 : 0;
      last = ts;
      const L = live.current;
      if (L.running) engine.step(dt);
      // the UI thread draws the swipe unless an effect bends it (lag / walls); a mirrored blade it mirrors itself
      const ui = engine.hex !== 'lag' && engine.hex !== 'wall';
      engine.uiTrail = ui;
      if (uiOn.value !== ui) uiOn.value = ui;
      const mir = engine.hex === 'mirror';
      if (mirror.value !== mir) mirror.value = mir;
      const ok = L.canCut && L.running;
      if (cutOk.value !== ok) cutOk.value = ok;
      sv.value = engine.snap();
      if (engine.dirty) { engine.dirty = false; setVer((v) => v + 1); }
      const ev = engine.drain();
      if (ev.length) {
        const add: Pop[] = [];
        for (const e of ev) {
          if (e.type === 'combo' && e.n >= 4) cheersRef.current.big(e.n >= 9 ? 2 : e.n >= 6 ? 1 : 0);
          if (e.type !== 'pop') continue;
          const text = t(e.key as never).replace('{n}', String(e.n ?? ''));
          // two words at once (combo + Blitz, Rush + crit) never sit on top of each other: the later one moves down a line
          const now = performance.now(), lh = (e.big ? 44 : 32) * L.k;
          placed.current = placed.current.filter((q) => now - q.at < 900);
          let y = e.y;
          while (placed.current.some((q) => Math.abs(q.y - y) < lh * 0.9 && Math.abs(q.x - e.x) < L.W * 0.45)) y += lh;
          placed.current.push({ x: e.x, y, at: now });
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
  // the field sits in it at (offX, offY).
  const touchJS = (x: number, y: number, phase: 'start' | 'move' | 'end') => engine.touchAt(x, y, phase, live.current.canCut && live.current.running);

  const R = engine.R;
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: sv.value.sx }, { translateY: sv.value.sy }] }));
  const S = Math.max(W, H);
  const offX = (S - W) / 2;
  const offY = (S - H) / 2;
  // the old end of the swipe fades on the UI thread's own clock
  useFrameCallback(() => {
    const t = Date.now() / 1000;
    clock.value = t;
    const p = pts.value;
    if (p.length && p[2] < t - TRAIL_S) {
      let i = 0;
      while (i < p.length && p[i + 2] < t - TRAIL_S) i += 3;
      pts.value = p.slice(i);
    }
  });
  const point = (x: number, y: number) => {
    'worklet';
    if (!uiOn.value || !cutOk.value) return;
    const p = pts.value.slice();
    p.push(mirror.value ? W - x : x, y, Date.now() / 1000);
    pts.value = p;
  };
  const pan = Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .shouldCancelWhenOutside(false)
    .onBegin((e) => {
      const x = e.x - offX;
      const y = e.y - offY - oy;
      touching.value = 1;
      pts.value = [];
      point(x, y);
      scheduleOnRN(touchJS, x, y, 'start');
    })
    .onUpdate((e) => {
      const x = e.x - offX;
      const y = e.y - offY - oy;
      point(x, y);
      scheduleOnRN(touchJS, x, y, 'move');
    })
    .onFinalize((e) => {
      touching.value = 0;
      scheduleOnRN(touchJS, e.x - offX, e.y - offY - oy, 'end');
    });

  const world = (
    <View pointerEvents="none" style={{ position: 'absolute', left: offX, top: offY, width: W, height: H }}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: oy, width: W, height: zoneH }, shake]}>
        {engine.looksS.map((l, i) => <SplatSlot key={`s${i}`} i={i} look={l} sv={sv} R={R} />)}
        {engine.looksB.map((l, i) => <BodySlot key={`b${i}`} i={i} look={l} sv={sv} R={R} />)}
        {engine.looksH.map((l, i) => <HalfSlot key={`h${i}`} i={i} look={l} sv={sv} R={R} />)}
        <Sparks sv={sv} />
        {Array.from({ length: NBOOM }, (_, i) => <BoomSlot key={`o${i}`} i={i} sv={sv} R={R} />)}
      </Animated.View>
    </View>
  );

  return (
    <View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden' }, NO_SELECT]}>
      {/* the slow (ice / slow-mo / Star Core) and fire (x2) tints */}
      <Tints sv={sv} />
      <GestureDetector gesture={pan}>
      <View style={{ position: 'absolute', left: -offX, top: -offY, width: S, height: S }}>
        <BoardFx fx={fx ?? null} S={S} radius={0} grid={{ n: 6, pad: 0, tile: S / 6, gap: 0 }} unit={(Math.min(W, 520) / 340) * 1.05} colorAt={(x, y) => engine.colorAt(x - offX, y - offY - oy)}>
          {world}
        </BoardFx>
        {/* the blade: over the meteors and over any effect, so you always see your swipe */}
        <View pointerEvents="none" style={{ position: 'absolute', left: offX, top: offY + oy, width: W, height: zoneH }}>
          {Array.from({ length: NCUT }, (_, i) => <CutSlot key={`c${i}`} i={i} sv={sv} R={R} blade={blade} />)}
          <Trail sv={sv} W={W} H={zoneH} blade={blade} />
          <UiTrail pts={pts} clock={clock} on={uiOn} W={W} H={zoneH} R={R} blade={blade} />
          {Array.from({ length: NBIT }, (_, i) => <BitSlot key={`t${i}`} i={i} sv={sv} blade={blade} />)}
          {blade.tip ? <Tip sv={sv} R={R} blade={blade} /> : null}
          {blade.tip ? <UiTip pts={pts} touching={touching} on={uiOn} R={R} blade={blade} /> : null}
          <Laser sv={sv} W={W} H={zoneH} k={k} />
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

// ---------- slots ----------

const box = (R: number) => R * SPRITE_K;

// an empty slot renders nothing and runs no animation (only live slots cost a frame)
const BodySlot = memo(function BodySlot(p: { i: number; look: SlotLook; sv: SharedValue<Snap>; R: number }) {
  return p.look ? <BodyLive {...p} look={p.look} /> : null;
});
function BodyLive({ i, look, sv, R }: { i: number; look: NonNullable<SlotLook>; sv: SharedValue<Snap>; R: number }) {
  const B = box(R);
  const LB = R * 4;
  const body = useAnimatedStyle(() => {
    const b = sv.value.b;
    const j = i * 8;
    const v = b[j + 3];
    return { opacity: v ? 1 : 0, transform: [{ translateX: b[j] - B / 2 }, { translateY: b[j + 1] - B / 2 }, { rotate: `${b[j + 2]}rad` }, { scale: v ? v / R : 0.01 }] };
  });
  const tail = useAnimatedStyle(() => {
    const b = sv.value.b;
    const j = i * 8;
    const len = b[j + 5];
    return { opacity: b[j + 3] && len > 2 ? b[j + 6] : 0, transform: [{ translateX: b[j] - LB / 2 }, { translateY: b[j + 1] - R * 0.5 }, { rotate: `${b[j + 4]}rad` }, { translateX: len / 2 }, { scaleX: Math.max(0.01, len / LB) }] };
  });
  const light = useAnimatedStyle(() => ({ opacity: sv.value.b[i * 8 + 7] }));
  const isMine = look.sprite === 'mine';
  return (
    <>
      {look.tint ? (
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: LB, height: R }, tail]}>
          <LinearGradient colors={[`${look.tint}F2`, `${look.tint}00`]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ width: LB, height: R * 0.62, marginTop: R * 0.19, borderTopLeftRadius: R * 0.31, borderBottomLeftRadius: R * 0.31, borderTopRightRadius: R * 0.05, borderBottomRightRadius: R * 0.05 }} />
        </Animated.View>
      ) : null}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, body]}>
        <Image source={SPRITES[look.sprite]} style={{ width: B, height: B }} contentFit="contain" transition={0} />
        {isMine || look.sprite === 'core' ? (
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, light]}>
            <Image source={isMine ? SPRITES['mine-light'] : SPRITES.core} style={{ width: B, height: B, opacity: isMine ? 1 : 0.5 }} contentFit="contain" transition={0} />
          </Animated.View>
        ) : null}
      </Animated.View>
    </>
  );
}

const HalfSlot = memo(function HalfSlot(p: { i: number; look: SlotLook; sv: SharedValue<Snap>; R: number }) {
  return p.look && SPRITES[p.look.sprite] ? <HalfLive {...p} look={p.look} /> : null;
});
function HalfLive({ i, look, sv, R }: { i: number; look: NonNullable<SlotLook>; sv: SharedValue<Snap>; R: number }) {
  const B = box(R);
  const st = useAnimatedStyle(() => {
    const h = sv.value.h;
    const j = i * 4;
    const v = h[j + 3];
    return { opacity: v ? Math.min(1, v / (R * 0.5)) : 0, transform: [{ translateX: h[j] - B / 2 }, { translateY: h[j + 1] - B / 2 }, { rotate: `${h[j + 2]}rad` }, { scale: v ? Math.max(0.6, v / R) : 0.01 }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, st]}>
      <Image source={SPRITES[look.sprite]} style={{ width: B, height: B }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

const SplatSlot = memo(function SplatSlot(p: { i: number; look: SlotLook; sv: SharedValue<Snap>; R: number }) {
  return p.look ? <SplatLive {...p} look={p.look} /> : null;
});
function SplatLive({ i, look, sv, R }: { i: number; look: NonNullable<SlotLook>; sv: SharedValue<Snap>; R: number }) {
  const B = box(R) * 1.1;
  const st = useAnimatedStyle(() => {
    const s = sv.value.s;
    const j = i * 5;
    return { opacity: s[j + 4], transform: [{ translateX: s[j] - B / 2 }, { translateY: s[j + 1] - B / 2 }, { rotate: `${s[j + 2]}rad` }, { scale: Math.max(0.01, s[j + 3]) }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, st]}>
      <Svg width={B} height={B} viewBox="-128 -128 256 256">
        {SPLAT[Number(look.sprite.slice(-1)) || 0].map((e, j) => (
          <G key={j} transform={`translate(${e.x} ${e.y}) rotate(${e.r})`}><Ellipse cx={0} cy={0} rx={e.a} ry={e.b} fill={look.tint ?? '#FFFFFF'} /></G>
        ))}
      </Svg>
    </Animated.View>
  );
}

/** the 3 splat shapes (the same drawing as tools/meteor-slash/sprites.html, in its 256 box) */
const SPLAT = [0, 1, 2].map((v) => {
  let sd = 1000 + v * 77;
  const rr = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
  const r = 90;
  const out: { x: number; y: number; a: number; b: number; r: number }[] = [{ x: 0, y: 0, a: r * 1.05, b: r * 0.78, r: (rr() * 3 * 180) / Math.PI }];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + rr() * 0.4;
    const d = r * (1.0 + rr() * 0.85);
    const q = r * (0.07 + rr() * 0.15);
    out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.85, a: q, b: q, r: 0 });
    if (rr() < 0.5) out.push({ x: Math.cos(a) * d * 0.75, y: Math.sin(a) * d * 0.66, a: q * 0.55, b: q * 1.4, r: ((a + Math.PI / 2) * 180) / Math.PI });
  }
  return out;
});

function Spark({ i, sv }: { i: number; sv: SharedValue<Snap> }) {
  const st = useAnimatedStyle(() => {
    const p = sv.value.p;
    const j = i * 4;
    const z = p[j + 2];
    return { opacity: p[j + 3], backgroundColor: sv.value.pc[i], transform: [{ translateX: p[j] - 10 }, { translateY: p[j + 1] - 10 }, { scale: Math.max(0.01, z / 10) }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 20, height: 20, borderRadius: 10 }, st]} />;
}
const Sparks = memo(function Sparks({ sv }: { sv: SharedValue<Snap> }) {
  return <>{Array.from({ length: NP }, (_, i) => <Spark key={i} i={i} sv={sv} />)}</>;
});

function BoomSlot({ i, sv, R }: { i: number; sv: SharedValue<Snap>; R: number }) {
  const D = R * 5;
  const ring = useAnimatedStyle(() => {
    const o = sv.value.bo;
    const a = o[i * 4 + 2];
    if (a < 0) return { opacity: 0 };
    return { opacity: 1 - a, transform: [{ translateX: o[i * 4] - D / 2 }, { translateY: o[i * 4 + 1] - D / 2 }, { scale: 0.3 + a * 1.2 }] };
  });
  const flash = useAnimatedStyle(() => {
    const o = sv.value.bo;
    const a = o[i * 4 + 2];
    if (a < 0) return { opacity: 0 };
    return { opacity: Math.max(0, 1 - a * 2.5), transform: [{ translateX: o[i * 4] - D / 2 }, { translateY: o[i * 4 + 1] - D / 2 }, { scale: 0.4 + a * 0.8 }] };
  });
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: D, height: D, borderRadius: D, backgroundColor: '#FFD15A' }, flash]} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: D, height: D, borderRadius: D, borderWidth: R * 0.18, borderColor: '#FF7A3A' }, ring]} />
    </>
  );
}

function BitSlot({ i, sv, blade }: { i: number; sv: SharedValue<Snap>; blade: Blade }) {
  const B = 64;
  const st = useAnimatedStyle(() => {
    const b = sv.value.bi;
    const j = i * 5;
    return { opacity: b[j + 4], transform: [{ translateX: b[j] - B / 2 }, { translateY: b[j + 1] - B / 2 }, { rotate: `${b[j + 2]}rad` }, { scale: Math.max(0.01, b[j + 3] / 18) }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, st]}>
      <Image source={BLADE_ART[`bit-${blade.id}-${i % 3}`]} style={{ width: B, height: B }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

function CutSlot({ i, sv, R, blade }: { i: number; sv: SharedValue<Snap>; R: number; blade: Blade }) {
  const B = 320 * (R / 34);
  const st = useAnimatedStyle(() => {
    const c = sv.value.cf;
    const a = c[i * 4 + 2];
    if (a < 0) return { opacity: 0 };
    return { opacity: 1 - a * a, transform: [{ translateX: c[i * 4] - B / 2 }, { translateY: c[i * 4 + 1] - B / 2 }, { scale: 0.75 + a * 0.9 }] };
  });
  const art = BLADE_ART[`cut-${blade.id}`];
  if (!art) return null;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, st]}>
      <Image source={art} style={{ width: B, height: B }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

function Tip({ sv, R, blade }: { sv: SharedValue<Snap>; R: number; blade: Blade }) {
  const B = 96 * (R / 34);
  const st = useAnimatedStyle(() => {
    const p = sv.value.tip;
    return { opacity: p[2], transform: [{ translateX: p[0] - B / 2 }, { translateY: p[1] - B / 2 }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, st]}>
      <Image source={BLADE_ART[`tip-${blade.id}`]} style={{ width: B, height: B }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

/**
 * The swipe ribbon from the finger's own points (UI thread): one tapered band per blade layer, thin at the old end and
 * wide at the finger (the same drawing as the engine's trailPaths, which is used only while an effect bends the blade).
 */
function ribbon(p: number[], now: number, base: number, lw: number, off: number, u: number) {
  'worklet';
  const n = p.length / 3;
  if (n < 2) return 'M0 0';
  let L = '';
  const Rr: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 3;
    const c = Math.min(n - 1, i + 1) * 3;
    const dx = p[c] - p[a];
    const dy = p[c + 1] - p[a + 1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const wf = Math.pow((i + 1) / n, 0.65) * Math.min(1, (TRAIL_S - (now - p[i * 3 + 2])) / 0.05 + 0.3);
    const w = base * lw * Math.max(0, wf);
    const o = off * u * (0.4 + 0.6 * ((i + 1) / n));
    const cx = p[i * 3] + nx * o;
    const cy = p[i * 3 + 1] + ny * o;
    L += `${i ? 'L' : 'M'}${(cx + nx * w).toFixed(1)} ${(cy + ny * w).toFixed(1)}`;
    Rr.push(`${(cx - nx * w).toFixed(1)} ${(cy - ny * w).toFixed(1)}`);
  }
  return `${L}L${Rr.reverse().join('L')}Z`;
}
function UiLayer({ pts, clock, on, base, w, off, u, c, o }: { pts: SharedValue<number[]>; clock: SharedValue<number>; on: SharedValue<boolean>; base: number; w: number; off: number; u: number; c: string; o: number }) {
  const ap = useAnimatedProps(() => ({ d: on.value ? ribbon(pts.value, clock.value, base, w, off, u) : 'M0 0' }));
  return <APath animatedProps={ap} fill={c} fillOpacity={o} />;
}
function UiTrail({ pts, clock, on, W, H, R, blade }: { pts: SharedValue<number[]>; clock: SharedValue<number>; on: SharedValue<boolean>; W: number; H: number; R: number; blade: Blade }) {
  const u = R / 34;
  const base = (blade.base ?? 7) * u;
  return (
    <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
      {blade.layers.map((l, i) => <UiLayer key={`${blade.id}${i}`} pts={pts} clock={clock} on={on} base={base} w={l.w} off={l.off ?? 0} u={u} c={l.c} o={l.o ?? 1} />)}
    </Svg>
  );
}
function UiTip({ pts, touching, on, R, blade }: { pts: SharedValue<number[]>; touching: SharedValue<number>; on: SharedValue<boolean>; R: number; blade: Blade }) {
  const B = 96 * (R / 34);
  const st = useAnimatedStyle(() => {
    const p = pts.value;
    const n = p.length;
    if (!on.value || !touching.value || n < 9) return { opacity: 0 };
    return { opacity: 1, transform: [{ translateX: p[n - 3] - B / 2 }, { translateY: p[n - 2] - B / 2 }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: B, height: B }, st]}>
      <Image source={BLADE_ART[`tip-${blade.id}`]} style={{ width: B, height: B }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

function TrailLayer({ i, sv, c, o }: { i: number; sv: SharedValue<Snap>; c: string; o: number }) {
  const ap = useAnimatedProps(() => ({ d: sv.value.tr[i] ?? 'M0 0' }));
  return <APath animatedProps={ap} fill={c} fillOpacity={o} />;
}
function Trail({ sv, W, H, blade }: { sv: SharedValue<Snap>; W: number; H: number; blade: Blade }) {
  return (
    <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
      {blade.layers.map((l, i) => <TrailLayer key={`${blade.id}${i}`} i={i} sv={sv} c={l.c} o={l.o ?? 1} />)}
    </Svg>
  );
}

function Laser({ sv, W, H, k }: { sv: SharedValue<Snap>; W: number; H: number; k: number }) {
  const outer = useAnimatedProps(() => { const z = sv.value.lz; return { d: z[4] > 0 ? `M${z[0]} ${z[1]}L${z[2]} ${z[3]}` : 'M0 0', strokeOpacity: Math.max(0, z[4]) * 0.5 }; });
  const inner = useAnimatedProps(() => { const z = sv.value.lz; return { d: z[4] > 0 ? `M${z[0]} ${z[1]}L${z[2]} ${z[3]}` : 'M0 0', strokeOpacity: Math.max(0, z[4]) }; });
  return (
    <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
      <APath animatedProps={outer} stroke="#4FE0F0" strokeWidth={12 * k} strokeLinecap="round" fill="none" />
      <APath animatedProps={inner} stroke="#FFFFFF" strokeWidth={4 * k} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function Tints({ sv }: { sv: SharedValue<Snap> }) {
  const slow = useAnimatedStyle(() => ({ opacity: sv.value.slow * 0.22 }));
  const fire = useAnimatedStyle(() => ({ opacity: sv.value.fire * 0.16 }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#8FD8F5' }, slow]} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#FF8A3A' }, fire]} />
    </>
  );
}
