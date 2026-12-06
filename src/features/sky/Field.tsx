import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import type { CharId } from '@/features/characters/data';
import { feetOf } from './feet';
import { BoardFx, gearPath, SPLAT, type BoardEffect } from '@/features/rivals/effects';
import { GEAR, PAINT } from '@/features/rivals/stays';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { useI18n } from '@/i18n';
import { NBO, ND, NPA, NPL, POWER_IDS, type Engine, type EngineEvent, type Snap, type Tone } from './engine';
import { PowerFx } from './powerFx';
import { BreakPlank } from './BreakPlank';
import { HERO_H, HERO_K, WALL, WORLD_W } from './tune';

/**
 * Sky Tower's field, look A "cream wood tower" (Yazan 2026-12-02): the app's cream sky with drifting clouds, brick
 * and wood walls, chunky wooden planks with a cream top and a brown outline, a floor number under every 10th floor.
 * The whole screen is the field (like Meteor Slash): hold the left or right half to steer. The engine runs on the JS
 * thread and hands a snapshot to the UI thread each frame; a fixed pool of views only moves, so nothing mounts while
 * you climb. The tower is 390 units wide, drawn at `sc` px per unit and centred; on a wide screen the walls run on to
 * the screen edges.
 */
const BROWN = '#4A2A18';
const EMPTY: Snap = { pl: new Array(NPL * 6).fill(0), ch: [195, 0, 1, 1, 1, 0, 1, 0], dr: new Array(ND * 4).fill(0), bo: new Array(NBO * 3).fill(0), pa: new Array(NPA * 4).fill(0), pc: new Array(NPA).fill('#FFFFFF'), cam: 0, vh: 800, pw: [0, 0, 0, 0, 0, 0], t: 0 };
const NO_SELECT = { userSelect: 'none' } as object;
const HERO: Record<CharId, number> = {
  argo: require('../../../assets/characters/jump/argo.webp'),
  bibo: require('../../../assets/characters/jump/bibo.webp'),
  bloop: require('../../../assets/characters/jump/bloop.webp'),
  bulwark: require('../../../assets/characters/jump/bulwark.webp'),
  cortex: require('../../../assets/characters/jump/cortex.webp'),
  ember: require('../../../assets/characters/jump/ember.webp'),
  halo: require('../../../assets/characters/jump/halo.webp'),
  kit: require('../../../assets/characters/jump/kit.webp'),
  linky: require('../../../assets/characters/jump/linky.webp'),
  nimbus: require('../../../assets/characters/jump/nimbus.webp'),
  pixel: require('../../../assets/characters/jump/pixel.webp'),
  sovereign: require('../../../assets/characters/jump/sovereign.webp'),
  sprocket: require('../../../assets/characters/jump/sprocket.webp'),
  vex: require('../../../assets/characters/jump/vex.webp'),
  zenith: require('../../../assets/characters/jump/zenith.webp'),
};
/** width / height of each jump pose (tools/sky-tower/cut_jump.py, Flow pictures by Yazan 2026-12-02) */
const HERO_AR: Record<CharId, number> = {
  argo: 328 / 420, bibo: 326 / 420, bloop: 413 / 420, bulwark: 395 / 420, cortex: 339 / 420, ember: 331 / 420, halo: 468 / 420, kit: 413 / 420,
  linky: 354 / 420, nimbus: 355 / 420, pixel: 424 / 420, sovereign: 319 / 420, sprocket: 358 / 420, vex: 276 / 420, zenith: 340 / 420,
};
const BACKDROP = require('../../../assets/images/backdrop.webp');

const TONE: Record<Tone, string> = { plain: '#FFF3DE', combo: '#F0624D', gold: '#F5B62E', bad: '#FF6A5A', power: '#6FC6FF', heart: '#FF8FA8', shield: '#BFE6FF' };
type Pop = { id: number; key: string; text: string; x: number; y: number; tone: Tone; big?: boolean };

/** screen scale: the tower fills a phone's width; on a tablet it grows a little and the walls fill the rest */
export function towerScale(W: number, H: number, k: number) {
  return Math.min(W / WORLD_W, Math.max(k, Math.min(k * 1.35, H / 760)));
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
  const cheers = useCheer('sky');
  const cheersRef = useRef(cheers);
  cheersRef.current = cheers;
  const sv = useSharedValue<Snap>(EMPTY);
  const [, setVer] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const popId = useRef(1);
  const live = useRef({ running, canSteer, onEvents });
  live.current = { running, canSteer, onEvents };
  const sc = towerScale(W, H, k);
  const offX = (W - WORLD_W * sc) / 2;
  useEffect(() => { engine.resize(H / sc); }, [H, sc]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __sky?: unknown }).__sky = { engine }; }, [engine]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const frame = (ts: number) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      const L = live.current;
      if (!L.canSteer) { engine.input = 0; engine.dragging = false; }
      if (L.running) engine.step(dt);
      sv.value = engine.snap();
      if (engine.dirty) { engine.dirty = false; setVer((v) => v + 1); }
      const ev = engine.drain();
      if (ev.length) {
        const add: Pop[] = [];
        for (const e of ev) {
          if (e.type === 'combo' && e.n >= 4) cheersRef.current.big(e.n >= 11 ? 2 : e.n >= 7 ? 1 : 0);
          if (e.type !== 'pop') continue;
          const text = t(e.key as never).replace('{n}', String(e.n ?? ''));
          add.push({ id: popId.current++, key: e.key, text, x: offX + e.x * sc, y: H - (e.y - engine.cam) * sc, tone: e.tone, big: e.big });
        }
        // a new combo (or floor) line takes the place of the last one, so they never pile up
        if (add.length) setPops((p) => [...p.filter((x) => !add.some((a) => a.key === x.key)).slice(-3), ...add.filter((a, j) => !add.slice(j + 1).some((b) => b.key === a.key))]);
        L.onEvents(ev);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine, sc, offX, H]); // eslint-disable-line react-hooks/exhaustive-deps
  // bounces count by this character's feet (feet.ts)
  useEffect(() => { engine.feet = feetOf(char); }, [engine, char]);
  // a rival's effect changes the physics too (engine.hexOn): it starts with the picture and ends with it
  useEffect(() => {
    if (fx) engine.hexOn(fx.id, fx.ms / 1000);
    else engine.hexOff();
  }, [fx?.id, fx?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!pops.length) return;
    const id = setTimeout(() => setPops((p) => p.slice(1)), 900);
    return () => clearTimeout(id);
  }, [pops]);

  // steering: relative drag (Yazan 2026-12-02). Put a finger anywhere and slide: the character moves as far as the
  // finger does (x DRAG_GAIN), so the thumb never covers it. The newest finger steers.
  const lastX = useRef<number | null>(null);
  const lastId = useRef<string | number | null>(null);
  const steer = (e: GestureResponderEvent | null) => {
    if (!e || !live.current.canSteer) { engine.dragging = false; engine.input = 0; lastX.current = null; return; }
    const touches = e.nativeEvent.touches;
    const tc = touches && touches.length ? touches[touches.length - 1] : e.nativeEvent;
    const x = tc.pageX;
    // a new finger takes over from where it lands (no jump)
    if (lastX.current != null && engine.dragging && lastId.current === tc.identifier) engine.dragDx += (x - lastX.current) / sc;
    lastX.current = x;
    lastId.current = tc.identifier;
    engine.dragging = true;
  };

  const S = Math.max(W, H);
  const fX = (S - W) / 2;
  const fY = (S - H) / 2;
  const world = (
    <View pointerEvents="none" style={{ position: 'absolute', left: fX, top: fY, width: W, height: H, overflow: 'hidden' }}>
      <Image source={BACKDROP} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} contentFit="cover" contentPosition="top right" transition={0} />
      <Clouds sv={sv} W={W} H={H} sc={sc} />
      {engine.looks.map((l, i) => <PlatSlot key={`p${i}`} i={i} look={l} sv={sv} sc={sc} offX={offX} H={H} />)}
      {Array.from({ length: ND }, (_, i) => <DroneSlot key={`d${i}`} i={i} sv={sv} sc={sc} offX={offX} H={H} />)}
      <Walls sv={sv} W={W} H={H} sc={sc} offX={offX} />
      <PowerFx sv={sv} sc={sc} offX={offX} W={W} H={H} k={k} char={char} behind />
      <Hero sv={sv} sc={sc} offX={offX} H={H} char={char} />
    </View>
  );

  return (
    <View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', backgroundColor: '#F5E9D3' }, NO_SELECT]}>
      <View
        style={{ position: 'absolute', left: -fX, top: -fY, width: S, height: S }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={steer}
        onResponderMove={steer}
        onResponderRelease={() => steer(null)}
        onResponderTerminate={() => steer(null)}
      >
        <BoardFx fx={fx ?? null} S={S} radius={0} grid={{ n: 6, pad: 0, tile: S / 6, gap: 0 }} unit={(Math.min(W, 520) / 340) * 1.05} colorAt={(x, y) => colorAt(engine, (x - fX - offX) / sc, engine.cam + (H - (y - fY)) / sc)}>
          {world}
        </BoardFx>
        {/* over any effect: you always see yourself, your power, bolts and sparks */}
        <View pointerEvents="none" style={{ position: 'absolute', left: fX, top: fY, width: W, height: H }}>
          {fx ? <Hero sv={sv} sc={sc} offX={offX} H={H} char={char} /> : null}
          <PowerFx sv={sv} sc={sc} offX={offX} W={W} H={H} k={k} char={char} />
          {Array.from({ length: NBO }, (_, i) => <BoltSlot key={`b${i}`} i={i} sv={sv} sc={sc} offX={offX} H={H} />)}
          {Array.from({ length: NPA }, (_, i) => <PartSlot key={`q${i}`} i={i} sv={sv} sc={sc} offX={offX} H={H} />)}
          <DangerEdge sv={sv} W={W} H={H} />
          {pops.map((p) => (
            <Animated.View key={p.id} entering={appear()} exiting={disappear()} style={{ position: 'absolute', left: Math.max(8 * k, Math.min(W - 248 * k, p.x - 120 * k)), top: Math.max(oy + 4 * k, Math.min(H - 160 * k, p.y - 30 * k)), width: 240 * k, alignItems: 'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: (p.big ? 34 : 26) * k, lineHeight: (p.big ? 48 : 38) * k, color: TONE[p.tone], textShadowColor: 'rgba(58,30,16,0.85)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 3 * k }}>{p.text}</Text>
            </Animated.View>
          ))}
        </View>
      </View>
      <CheerPop cheer={cheers.cheer} k={k} top={oy + H * 0.16} />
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

// ---------- the world ----------

/** soft clouds drifting by slower than the tower (depth) */
const CLOUDS = [[0.12, 0.1, 1], [0.72, 0.28, 0.8], [0.3, 0.52, 1.15], [0.85, 0.7, 0.9], [0.18, 0.86, 0.75]];
function Clouds({ sv, W, H, sc }: { sv: SharedValue<Snap>; W: number; H: number; sc: number }) {
  const span = H * 1.4;
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: ((sv.value.cam * sc * 0.25) % span) - span * 0.2 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: -span, width: W, height: span * 2 }, st]}>
      {[0, 1].map((rep) => CLOUDS.map(([x, y, s], i) => (
        <Svg key={`${rep}${i}`} width={150 * sc * s} height={56 * sc * s} viewBox="0 0 150 56" style={{ position: 'absolute', left: x * W - 75 * sc * s, top: rep * span + y * span, opacity: 0.55 }}>
          <Ellipse cx={75} cy={36} rx={62} ry={18} fill="#FFFFFF" />
          <Ellipse cx={98} cy={24} rx={36} ry={18} fill="#FFFFFF" />
          <Ellipse cx={50} cy={28} rx={30} ry={15} fill="#FFFFFF" />
        </Svg>
      )))}
    </Animated.View>
  );
}

/** brick and wood walls: a strip of bricks that slides with the camera; on wide screens it runs to the edges */
function Walls({ sv, W, H, sc, offX }: { sv: SharedValue<Snap>; W: number; H: number; sc: number; offX: number }) {
  const bh = 36 * sc;
  const rows = Math.ceil(H / bh) + 2;
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: ((sv.value.cam * sc) % (bh * 2)) - bh * 2 }] }));
  const wall = (left: number, width: number, inner: 'l' | 'r') => {
    const cols = Math.max(1, Math.ceil(width / (26 * sc * 1.3)));
    const bw = width / cols;
    return (
      <View style={{ position: 'absolute', left, top: 0, width, height: H, overflow: 'hidden', backgroundColor: '#B9824E' }}>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width, height: (rows + 2) * bh }, st]}>
          {Array.from({ length: rows + 2 }, (_, r) => (
            <View key={r} style={{ position: 'absolute', left: 0, top: r * bh, width, height: bh, flexDirection: 'row' }}>
              {Array.from({ length: cols + 1 }, (_, c) => (
                <View key={c} style={{ position: 'absolute', left: c * bw - (r % 2 ? bw / 2 : 0), top: 0, width: bw, height: bh, borderWidth: 1.5 * sc, borderColor: '#8A5A32', backgroundColor: (r * 7 + c * 3) % 5 === 0 ? '#C38C57' : '#B9824E' }} />
              ))}
            </View>
          ))}
        </Animated.View>
        {/* the edge facing the tower: a light line and a brown outline */}
        <View style={{ position: 'absolute', top: 0, bottom: 0, [inner === 'l' ? 'right' : 'left']: 0, width: 5 * sc, backgroundColor: 'rgba(255,255,255,0.28)' }} />
        <View style={{ position: 'absolute', top: 0, bottom: 0, [inner === 'l' ? 'right' : 'left']: 0, width: 2.5 * sc, backgroundColor: BROWN }} />
      </View>
    );
  };
  return (
    <>
      {wall(0, offX + WALL * sc, 'l')}
      {wall(offX + (WORLD_W - WALL) * sc, W - offX - (WORLD_W - WALL) * sc, 'r')}
    </>
  );
}

const PLANK: Record<string, { body: string; top: string; h: number; dash?: boolean; alpha?: number }> = {
  plain: { body: '#D7A26C', top: '#FFF3DE', h: 16 },
  number: { body: '#E9A45B', top: '#FFF3DE', h: 20 },
  ground: { body: '#C98E57', top: '#FFF3DE', h: 34 },
  break: { body: '#C9925C', top: '#F3D9B8', h: 16 },
  once: { body: '#FFF8EC', top: '#FFFFFF', h: 15, dash: true, alpha: 0.92 },
  move: { body: '#7FC7E8', top: '#D9F2FF', h: 16 },
  spring: { body: '#D7A26C', top: '#FFF3DE', h: 16 },
  pad: { body: '#8CD07A', top: '#E4FFD9', h: 18 },
  stair: { body: '#F2B632', top: '#FFF2B8', h: 18 },
  bridge: { body: '#8E5BD6', top: '#C9F27F', h: 16 },
  mate: { body: '#A98BF0', top: '#EEE6FF', h: 16 },
};

const PlatSlot = memo(function PlatSlot({ i, look, sv, sc, offX, H }: { i: number; look: string | null; sv: SharedValue<Snap>; sc: number; offX: number; H: number }) {
  const kind = look?.split(':')[0] ?? 'plain';
  const num = look?.startsWith('number:') ? look.slice(7) : null;
  const brk = look?.startsWith('break:') ? look.slice(6).split(':').map(Number) : null;
  const L = PLANK[kind] ?? PLANK.plain;
  const h = L.h * sc;
  const st = useAnimatedStyle(() => {
    const p = sv.value.pl;
    const j = i * 6;
    const a = p[j + 3];
    return {
      opacity: a * (L.alpha ?? 1),
      left: offX + p[j] * sc,
      width: Math.max(1, p[j + 2] * sc),
      transform: [{ translateY: H - (p[j + 1] - sv.value.cam) * sc + p[j + 4] * sc }],
    };
  });
  const tape = useAnimatedStyle(() => ({ opacity: sv.value.pl[i * 6 + 5] % 2 }));
  // Bibo's Visor Lock: breaking and one-use planks glow mint (they hold you now)
  const visor = useAnimatedStyle(() => ({ opacity: sv.value.pw[0] === POWER_IDS.indexOf('visor') + 1 ? 1 : 0 }));
  if (!look) return null;
  const r = Math.min(8 * sc, h / 2);
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, height: h + (num ? 34 * sc : 0) }, st]}>
      <View style={{ position: 'absolute', left: 3 * sc, right: -3 * sc, top: 4 * sc, height: h, borderRadius: r, backgroundColor: 'rgba(74,42,24,0.16)', opacity: brk ? 0 : 1 }} />
      {brk ? <BreakPlank i={i} w={brk[0] * sc} h={h} seed={brk[1]} sv={sv} sc={sc} /> : null}
      <View style={{ display: brk ? 'none' : 'flex', position: 'absolute', left: 0, right: 0, top: 0, height: h, borderRadius: r, backgroundColor: L.body, borderWidth: 2.5 * sc, borderColor: BROWN, borderStyle: L.dash ? 'dashed' : 'solid', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: 2 * sc, right: 2 * sc, top: 1.5 * sc, height: Math.min(5 * sc, h * 0.3), borderRadius: 3 * sc, backgroundColor: L.top }} />
        {kind === 'bridge' ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.45, flexDirection: 'row' }}>{Array.from({ length: 12 }, (_, c) => <View key={c} style={{ flex: 1, backgroundColor: c % 2 ? '#6B3FB8' : '#9BE15D' }} />)}</View> : null}
        {kind === 'ground' ? <View style={{ position: 'absolute', left: 0, right: 0, top: h * 0.45, height: 2 * sc, backgroundColor: 'rgba(74,42,24,0.35)' }} /> : null}
      </View>
      {kind === 'spring' || kind === 'mate' ? (
        <Svg width={26 * sc} height={22 * sc} viewBox="0 0 26 22" style={{ position: 'absolute', left: '50%', marginLeft: -13 * sc, top: -20 * sc }}>
          <Path d="M6 20 L20 16 L6 12 L20 8 L6 4" stroke={BROWN} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Rect x={1} y={0} width={24} height={5} rx={2.5} fill={kind === 'mate' ? '#A98BF0' : '#F5B62E'} stroke={BROWN} strokeWidth={1.6} />
        </Svg>
      ) : null}
      {kind === 'break' || kind === 'once' ? <Animated.View style={[{ position: 'absolute', left: -2 * sc, right: -2 * sc, top: -2 * sc, height: h + 4 * sc, borderRadius: r + 2 * sc, borderWidth: 3 * sc, borderColor: '#5EE6C8', boxShadow: `0px 0px ${10 * sc}px #5EE6C8` }, visor]} /> : null}
      <Animated.View style={[{ position: 'absolute', left: -4 * sc, right: -4 * sc, top: -3 * sc, height: h + 6 * sc, borderRadius: 4 * sc, overflow: 'hidden', flexDirection: 'row', transform: [{ rotate: '-4deg' }] }, tape]}>
        {/* Kit's paint (Yazan 2026-12-06: what stays looks like the effect's picture): splats glued over the plank */}
        {PAINT.slice(0, 4).map((c, j) => (
          <Svg key={j} width="25%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ marginHorizontal: -3 * sc }}>
            <Path d={SPLAT} fill={c} />
          </Svg>
        ))}
      </Animated.View>
      {num ? <Text style={{ position: 'absolute', left: 0, right: 0, top: h + 2 * sc, textAlign: 'center', fontFamily: 'LilitaOne_400Regular', fontSize: 22 * sc, lineHeight: 28 * sc, color: BROWN }}>{num}</Text> : null}
    </Animated.View>
  );
});

const DroneSlot = memo(function DroneSlot({ i, sv, sc, offX, H }: { i: number; sv: SharedValue<Snap>; sc: number; offX: number; H: number }) {
  const w = 64 * sc;
  const st = useAnimatedStyle(() => {
    const d = sv.value.dr;
    const j = i * 4;
    return { opacity: d[j + 2], transform: [{ translateX: offX + d[j] * sc - w / 2 }, { translateY: H - (d[j + 1] - sv.value.cam) * sc - 22 * sc }] };
  });
  const blade = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.25 + Math.abs(sv.value.dr[i * 4 + 3]) }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: 44 * sc }, st]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 2 * sc, width: 18 * sc, height: 4 * sc, borderRadius: 2 * sc, backgroundColor: 'rgba(74,42,24,0.6)' }, blade]} />
      <Animated.View style={[{ position: 'absolute', right: 0, top: 2 * sc, width: 18 * sc, height: 4 * sc, borderRadius: 2 * sc, backgroundColor: 'rgba(74,42,24,0.6)' }, blade]} />
      <Svg width={w} height={44 * sc} viewBox="0 0 64 44">
        <Path d="M10 8 L16 18 M54 8 L48 18" stroke={BROWN} strokeWidth={2.5} strokeLinecap="round" />
        <Ellipse cx={32} cy={26} rx={22} ry={13} fill="#8E6BD6" stroke={BROWN} strokeWidth={2.5} />
        <Ellipse cx={32} cy={20} rx={14} ry={5} fill="#B9A0F2" />
        <Circle cx={32} cy={26} r={6.5} fill="#FFE0EE" stroke={BROWN} strokeWidth={1.5} />
        <Circle cx={32} cy={26} r={3.2} fill="#F0624D" />
        <Path d="M16 34 L12 40 M48 34 L52 40" stroke={BROWN} strokeWidth={2.5} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
});

const GEAR_D = gearPath(8);
const BoltSlot = memo(function BoltSlot({ i, sv, sc, offX, H }: { i: number; sv: SharedValue<Snap>; sc: number; offX: number; H: number }) {
  const st = useAnimatedStyle(() => {
    const b = sv.value.bo;
    const j = i * 3;
    return { opacity: b[j + 2], transform: [{ translateX: offX + b[j] * sc - 12 * sc }, { translateY: H - (b[j + 1] - sv.value.cam) * sc - 16 * sc }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, st]}>
      {/* Sprocket's falling gears (his picture is gears) */}
      <Svg width={26 * sc} height={26 * sc} viewBox="0 0 100 100" style={{ marginTop: 3 * sc, marginLeft: -1 * sc }}>
        <Path d={GEAR_D} fill={GEAR.gold} fillRule="evenodd" stroke={GEAR.line} strokeWidth={5} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
});

const PartSlot = memo(function PartSlot({ i, sv, sc, offX, H }: { i: number; sv: SharedValue<Snap>; sc: number; offX: number; H: number }) {
  const st = useAnimatedStyle(() => {
    const p = sv.value.pa;
    const j = i * 4;
    const r = p[j + 2] * sc;
    return { opacity: p[j + 3], backgroundColor: sv.value.pc[i], width: r * 2, height: r * 2, borderRadius: r, transform: [{ translateX: offX + p[j] * sc - r }, { translateY: H - (p[j + 1] - sv.value.cam) * sc - r }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, borderWidth: 1, borderColor: 'rgba(74,42,24,0.35)' }, st]} />;
});

/** the rising screen: a soft warm glow at the bottom edge once it starts moving */
function DangerEdge({ sv, W, H }: { sv: SharedValue<Snap>; W: number; H: number }) {
  const st = useAnimatedStyle(() => ({ opacity: sv.value.t > 3 ? 1 : 0 }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: H - 60, width: W, height: 60 }, st]}>
      {Array.from({ length: 6 }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: i * 10, height: 10, backgroundColor: `rgba(240,98,77,${0.05 + i * 0.07})` }} />)}
    </Animated.View>
  );
}

/** the player's character: squash on landing, stretch going up, a spin on a long combo bounce, a blink after a fall */
function Hero({ sv, sc, offX, H, char }: { sv: SharedValue<Snap>; sc: number; offX: number; H: number; char: CharId }) {
  const h = HERO_H * sc;
  const w = h * HERO_AR[char];
  const st = useAnimatedStyle(() => {
    const c = sv.value.ch;
    return {
      opacity: c[6],
      transform: [{ translateX: offX + c[0] * sc - w / 2 }, { translateY: H - (c[1] - sv.value.cam) * sc - h }, { translateY: h / 2 }, { scaleX: c[2] * c[4] }, { scaleY: c[3] }, { translateY: -h / 2 }, { rotate: `${c[5]}rad` }],
    };
  });
  const dizzy = useAnimatedStyle(() => ({ opacity: sv.value.ch[7], transform: [{ rotate: `${sv.value.t * 8}rad` }] }));
  const shield = useAnimatedStyle(() => ({ opacity: sv.value.pw[4] ? 0.9 : 0 }));
  const boots = useAnimatedStyle(() => ({ opacity: sv.value.pw[5] > 0 ? 1 : 0 }));
  const jet = useAnimatedStyle(() => ({ opacity: sv.value.pw[2], transform: [{ scaleY: 0.8 + 0.3 * Math.abs(Math.sin(sv.value.t * 30)) }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h }, st]}>
      <Animated.View style={[{ position: 'absolute', left: w * 0.3, top: h * 0.62, width: w * 0.4, height: h * 0.5, transformOrigin: 'top' }, jet]}>
        <Svg width="100%" height="100%" viewBox="0 0 40 50"><Path d="M8 0 Q20 60 32 0 Z" fill="#FFB23E" /><Path d="M14 0 Q20 34 26 0 Z" fill="#FFF0B5" /></Svg>
      </Animated.View>
      <Image source={HERO[char]} style={{ width: w, height: h }} contentFit="contain" transition={0} />
      <Animated.View style={[{ position: 'absolute', left: w * 0.18, right: w * 0.18, bottom: -4 * sc, height: 10 * sc, borderRadius: 5 * sc, backgroundColor: '#F5B62E', borderWidth: 1.5 * sc, borderColor: BROWN }, boots]} />
      <Animated.View style={[{ position: 'absolute', left: -w * 0.18, top: -h * 0.06, width: w * 1.36, height: h * 1.12, borderRadius: w, borderWidth: 3 * sc, borderColor: '#7FC8F2', backgroundColor: 'rgba(191,230,255,0.28)' }, shield]} />
      <Animated.View style={[{ position: 'absolute', left: w * 0.2, top: -h * 0.08, width: w * 0.6, height: w * 0.6 }, dizzy]}>
        <Svg width="100%" height="100%" viewBox="0 0 40 40">
          {[0, 1, 2].map((n) => <Path key={n} transform={`rotate(${n * 120} 20 20)`} d="M20 2 l2 4 4 .6 -3 3 .7 4 -3.7 -2 -3.7 2 .7 -4 -3 -3 4 -.6z" fill="#F5B62E" stroke={BROWN} strokeWidth={1} />)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
