import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { Text } from '@/components/AppText';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { FACES } from '@/features/characters/faces';
import { HELPER_ART } from '@/features/game/ui';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { iceFrame, NFX, NPART, NPIECE, type Engine, type Look, type Out, type Snap } from './engine';
import { GEM_HEX, type GoalKind } from './rules';
import { SPR } from './sprites';

/**
 * Crystal Rush's board on screen (look A, approved 2026-12-02): a white card, a sand inner frame, cream checker cells.
 * The engine (engine.ts) runs on the JS thread every frame and hands one snapshot of numbers to the UI thread; fixed
 * pools of views (pieces, effects, shards) only move, so nothing mounts while you play. Swipes and taps are read here
 * and handed to the play screen as cells.
 */
const NO_SELECT = { userSelect: 'none' } as object;
const EMPTY: Snap = { p: new Array(NPIECE * 6).fill(0), f: new Array(NFX * 6).fill(0), q: new Array(NPART * 4).fill(0), qc: new Array(NPART).fill('#FFFFFF'), sx: 0, sy: 0 };

/** the card's frame (white edge + sand inner frame) around the cells */
export const boardPad = (k: number) => 11 * k;
/** cell size for a board of `px` pixels */
export const cellOf = (px: number, cols: number, k: number) => (px - boardPad(k) * 2) / cols;

export type BoardProps = {
  engine: Engine;
  k: number;
  /** the whole card, in pixels (square) */
  size: number;
  running: boolean;
  fx?: BoardEffect | null;
  /** cells glowing (selection, tutorial hint, aim) */
  glow?: number[];
  /** a swipe from a cell toward a neighbour */
  onSwipe: (a: number, b: number) => void;
  onTap: (i: number) => void;
  onEvents: (e: Out[]) => void;
  /** the shape border's style (levels.ts frameOf) */
  frame?: FrameStyle;
  children?: ReactNode;
};

export function CrystalBoard({ engine, k, size, running, fx, glow, onSwipe, onTap, onEvents, frame = 'wood', children }: BoardProps) {
  const sv = useSharedValue<Snap>(EMPTY);
  const [, setVer] = useState(0);
  const b = engine.board;
  const pad = boardPad(k);
  const S = cellOf(size, b.cols, k);
  const live = useRef({ running, onEvents });
  live.current = { running, onEvents };
  useEffect(() => { engine.resize(S); }, [S]); // eslint-disable-line react-hooks/exhaustive-deps

  // the frame loop
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const frame = (ts: number) => {
      const dt = last ? (ts - last) / 1000 : 0;
      last = ts;
      if (live.current.running) engine.step(dt);
      sv.value = engine.snap();
      if (engine.dirty) { engine.dirty = false; setVer((v) => v + 1); }
      const ev = engine.drain();
      if (ev.length) live.current.onEvents(ev);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- touch: a swipe of 0.35 cell picks the neighbour; a short touch is a tap ----------
  const touch = useRef<{ x: number; y: number; cell: number; used: boolean } | null>(null);
  const cellAt = (x: number, y: number) => {
    const c = Math.floor((x - pad) / S), r = Math.floor((y - pad) / S);
    if (r < 0 || c < 0 || r >= b.rows || c >= b.cols) return -1;
    const i = b.idx(r, c);
    return b.cells[i].hole ? -1 : i;
  };
  const start = (e: GestureResponderEvent) => {
    const { locationX: x, locationY: y } = e.nativeEvent;
    touch.current = { x, y, cell: cellAt(x, y), used: false };
  };
  const move = (e: GestureResponderEvent) => {
    const t = touch.current;
    if (!t || t.used || t.cell < 0) return;
    const dx = e.nativeEvent.locationX - t.x, dy = e.nativeEvent.locationY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < S * 0.35) return;
    t.used = true;
    const [r, c] = b.rc(t.cell);
    const [nr, nc] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
    if (!b.inside(nr, nc)) return;
    onSwipe(t.cell, b.idx(nr, nc));
  };
  const end = () => {
    const t = touch.current;
    touch.current = null;
    if (t && !t.used && t.cell >= 0) onTap(t.cell);
  };

  const inner = size - pad * 2;
  const shake = useShake(sv);
  const world = (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', boxShadow: `0px ${4 * k}px ${14 * k}px rgba(90,52,32,0.14)` }} />
      <View style={{ position: 'absolute', left: pad - 5 * k, top: pad - 5 * k, width: inner + 10 * k, height: inner + 10 * k, borderRadius: 14 * k, backgroundColor: '#F2E4CD' }} />
      <ShapeFrame engine={engine} S={S} pad={pad} style={frame} />
      <Floor engine={engine} S={S} pad={pad} k={k} />
      {/* pieces are clipped to the board (new ones drop in from above it); effects may fly out (to the goals) */}
      <Animated.View style={[{ position: 'absolute', left: pad, top: pad, width: inner, height: inner, overflow: 'hidden' }, shake]}>
        {engine.pieces.map((a, i) => <PieceSlot key={`p${i}`} i={i} look={a.look} sv={sv} />)}
        <IceFrames engine={engine} S={S} />
        <Crates engine={engine} S={S} />
        <Goo engine={engine} S={S} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: pad, top: pad, width: inner, height: inner }, shake]}>
        {engine.fx.map((a, i) => <FxSlot key={`f${i}`} i={i} look={a.look} sv={sv} />)}
        <Shards sv={sv} />
      </Animated.View>
      {glow?.length ? glow.map((i) => {
        const [r, c] = b.rc(i);
        return <View key={`g${i}`} style={{ position: 'absolute', left: pad + c * S - 1 * k, top: pad + r * S - 1 * k, width: S + 2 * k, height: S + 2 * k, borderRadius: 10 * k, borderWidth: 3 * k, borderColor: '#F6B73C', boxShadow: `0px 0px ${12 * k}px rgba(246,183,60,0.75)` }} />;
      }) : null}
    </View>
  );

  const colorAt = (x: number, y: number) => {
    const i = cellAt(x, y);
    if (i < 0) return x < pad || y < pad || x > size - pad || y > size - pad ? '#FFFFFF' : '#F2E4CD';
    const p = b.cells[i].p;
    if (b.cells[i].crate) return '#B9773A';
    if (engine.goo[i]) return '#6CC24A';
    if (!p) return '#FBF3E4';
    if (p.kind === 'count') return '#8A5A3C';
    if (p.kind === 'pod') return '#9ED8EE';
    if (p.sp === 'nova') return '#FFB0D8';
    return GEM_HEX[p.c] ?? '#FBF3E4';
  };

  return (
    <View
      style={[{ width: size, height: size }, NO_SELECT]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={start}
      onResponderMove={move}
      onResponderRelease={end}
      onResponderTerminate={() => { touch.current = null; }}
    >
      <BoardFx fx={fx ?? null} S={size} radius={22 * k} grid={{ n: b.cols, pad, tile: S, gap: 0 }} colorAt={colorAt}>
        {world}
      </BoardFx>
      {children}
    </View>
  );
}

function useShake(sv: SharedValue<Snap>) {
  return useAnimatedStyle(() => ({ transform: [{ translateX: sv.value.sx }, { translateY: sv.value.sy }] }));
}

/**
 * The level's own border (Yazan 2026-12-06): inside the card, a frame that follows the shape of the cells (holes are
 * cut out) and fills the thin gaps between them; its style changes every 50 levels. Each cell adds three rounded
 * squares (edge, frame, inner) a little bigger than itself, so neighbours join into one outline. Drawn once.
 */
export type FrameStyle = 'wood' | 'stone' | 'ice' | 'gold' | 'space' | 'crystal';
const FRAME: Record<FrameStyle, [string, string, string]> = {
  wood: ['#5C3418', '#8C542C', '#C48A54'],
  stone: ['#54545E', '#80808A', '#B0B0BA'],
  ice: ['#5AA0CD', '#96D2F0', '#D6F0FC'],
  gold: ['#966414', '#DEA834', '#FAD678'],
  space: ['#1E1640', '#3A2E6E', '#705CB4'],
  crystal: ['#824EAA', '#C896E6', '#ECD6FA'],
};
const ShapeFrame = memo(function ShapeFrame({ engine, S, pad, style }: { engine: Engine; S: number; pad: number; style: FrameStyle }) {
  const b = engine.board;
  const [edge, outer, mid] = FRAME[style];
  const layers: [number, number, string][] = [[0.11, 0.11, edge], [0.075, 0.09, outer], [0.05, 0.06, mid]];
  return (
    <>
      {layers.map(([e, rad, col], li) => b.cells.map((c, i) => {
        if (c.hole) return null;
        const [r, cc] = b.rc(i);
        return <View key={`${li}.${i}`} style={{ position: 'absolute', left: pad + cc * S - e * S, top: pad + r * S - e * S, width: S + 2 * e * S, height: S + 2 * e * S, borderRadius: rad * S, backgroundColor: col }} />;
      }))}
    </>
  );
});

/** cream checker cells, and wormholes (under the pieces) */
function Floor({ engine, S, pad, k }: { engine: Engine; S: number; pad: number; k: number }) {
  const b = engine.board;
  const g = 1.5 * k;
  return (
    <>
      {b.cells.map((c, i) => {
        if (c.hole) return null;
        const [r, cc] = b.rc(i);
        return (
          <View key={i} style={{ position: 'absolute', left: pad + cc * S + g, top: pad + r * S + g, width: S - g * 2, height: S - g * 2, borderRadius: 9 * k, backgroundColor: (r + cc) % 2 ? '#F7ECD8' : '#FBF3E4' }}>
            {c.worm ? <Wormhole spr={`worm-${c.worm}`} size={S - g * 2} dir={c.worm === 'in' ? 1 : -1} /> : null}
          </View>
        );
      })}
    </>
  );
}
/** a wormhole turns slowly (in one way, out the other) */
function Wormhole({ spr, size, dir }: { spr: string; size: number; dir: number }) {
  const r = useSharedValue(0);
  useEffect(() => { r.value = withRepeat(withTiming(dir * 360, { duration: 6000, easing: Easing.linear }), -1); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, st]}>
      <Image source={SPR[spr]} style={{ width: size, height: size }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}
/** ice frames over frozen crystals: clean (not hit), icicles (hit once), cracked (hit twice) */
function IceFrames({ engine, S }: { engine: Engine; S: number }) {
  const b = engine.board;
  return (
    <>
      {engine.ice.map((n, i) => {
        if (n <= 0) return null;
        const [r, c] = b.rc(i);
        return <Image key={i} source={SPR[`ice${iceFrame(n)}`]} style={{ position: 'absolute', left: c * S, top: r * S, width: S, height: S }} contentFit="contain" transition={0} />;
      })}
    </>
  );
}
/** crates fill their cell (drawn over the pieces' layer, so a blast's shake moves them too) */
function Crates({ engine, S }: { engine: Engine; S: number }) {
  const b = engine.board;
  return (
    <>
      {engine.crate.map((n, i) => {
        if (!n) return null;
        const [r, c] = b.rc(i);
        return <Image key={i} source={SPR[`crate${Math.min(3, n)}`]} style={{ position: 'absolute', left: c * S, top: r * S, width: S, height: S }} contentFit="contain" transition={0} />;
      })}
    </>
  );
}
/** space goo fills its cell */
function Goo({ engine, S }: { engine: Engine; S: number }) {
  const b = engine.board;
  return (
    <>
      {engine.goo.map((on, i) => {
        if (!on) return null;
        const [r, c] = b.rc(i);
        return <Image key={i} source={SPR.goo} style={{ position: 'absolute', left: c * S, top: r * S, width: S, height: S }} contentFit="contain" transition={0} />;
      })}
    </>
  );
}
/** a countdown meteor's number (red at 2 and under), over the rock, in a box of `size` */
export function CountBadge({ n, size }: { n: number; size: number }) {
  const R = size * 0.2;
  const hot = n <= 2;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: size * 0.52 - R, top: size * 0.56 - R, width: R * 2, height: R * 2, borderRadius: R, backgroundColor: hot ? '#FF5A46' : '#FFF8E6', borderWidth: Math.max(1.5, size * 0.035), borderColor: '#3A1E10', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: size * 0.3, lineHeight: size * 0.36, marginTop: size * 0.03, color: hot ? '#FFFFFF' : '#3A1E10', includeFontPadding: false }}>{n}</Text>
    </View>
  );
}
/** a goal's picture in the goal pill */
export function GoalIcon({ kind, c, size }: { kind: GoalKind; c?: number; size: number }) {
  const spr = kind === 'color' ? `g${c}` : kind === 'ice' ? 'g4-f0' : kind === 'crate' ? 'crate1' : kind === 'goo' ? 'goo' : kind === 'count' ? 'count' : 'pod-glass';
  return (
    <View style={{ width: size, height: size }}>
      {kind === 'pod' ? <Image source={SPR.pod} style={{ position: 'absolute', width: size, height: size }} contentFit="contain" transition={0} /> : null}
      <Image source={SPR[spr]} style={{ width: size, height: size }} contentFit="contain" transition={0} />
      {kind === 'ice' ? <Image source={SPR.ice0} style={{ position: 'absolute', width: size, height: size }} contentFit="contain" transition={0} /> : null}
    </View>
  );
}

// ---------- pools ----------

/** a rescued character's face in the pod's window: [offset, size] of the cell */
const POD_FACE = [0.185, 0.63] as const;

const PieceSlot = memo(function PieceSlot({ i, look, sv }: { i: number; look: Look; sv: SharedValue<Snap> }) {
  const w = look?.w ?? 1, h = look?.h ?? 1;
  const st = useAnimatedStyle(() => {
    const p = sv.value.p;
    const j = i * 6;
    return { opacity: p[j + 4], transform: [{ translateX: p[j] - w / 2 }, { translateY: p[j + 1] - h / 2 }, { rotate: `${p[j + 5]}rad` }, { scaleX: p[j + 2] }, { scaleY: p[j + 3] }] };
  });
  if (!look) return null;
  const f = look.face ? FACES[look.face] : null;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h }, st]}>
      {look.glow ? <Image source={SPR.glow} style={{ position: 'absolute', left: -w * 0.2, top: -h * 0.2, width: w * 1.4, height: h * 1.4 }} contentFit="contain" transition={0} /> : null}
      <Image source={SPR[look.spr]} style={{ width: w, height: h }} contentFit="contain" transition={0} />
      {f ? <Image source={f} style={{ position: 'absolute', left: w * POD_FACE[0], top: h * POD_FACE[0], width: w * POD_FACE[1], height: h * POD_FACE[1] }} contentFit="contain" transition={0} /> : null}
      {f && look.spr === 'pod' ? <Image source={SPR['pod-glass']} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} contentFit="contain" transition={0} /> : null}
      {look.n !== undefined ? <CountBadge n={look.n} size={w} /> : null}
    </Animated.View>
  );
});

const FxSlot = memo(function FxSlot({ i, look, sv }: { i: number; look: Look; sv: SharedValue<Snap> }) {
  const w = look?.w ?? 1, h = look?.h ?? 1;
  const st = useAnimatedStyle(() => {
    const f = sv.value.f;
    const j = i * 6;
    return { opacity: f[j + 4], transform: [{ translateX: f[j] - w / 2 }, { translateY: f[j + 1] - h / 2 }, { rotate: `${f[j + 5]}rad` }, { scaleX: f[j + 2] }, { scaleY: f[j + 3] }] };
  });
  if (!look) return null;
  const src = look.spr.startsWith('h:') ? HELPER_ART[look.spr.slice(2) as keyof typeof HELPER_ART] : SPR[look.spr];
  if (!src) return null;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h }, st]}>
      <Image source={src} style={{ width: w, height: h }} contentFit="fill" transition={0} />
      {look.face ? <Image source={FACES[look.face]} style={{ position: 'absolute', left: w * POD_FACE[0], top: h * POD_FACE[0], width: w * POD_FACE[1], height: h * POD_FACE[1] }} contentFit="contain" transition={0} /> : null}
      {look.face && look.spr === 'pod' ? <Image source={SPR['pod-glass']} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} contentFit="contain" transition={0} /> : null}
    </Animated.View>
  );
});

function Shard({ i, sv }: { i: number; sv: SharedValue<Snap> }) {
  const st = useAnimatedStyle(() => {
    const q = sv.value.q;
    const j = i * 4;
    return { opacity: q[j + 3], backgroundColor: sv.value.qc[i], transform: [{ translateX: q[j] - 10 }, { translateY: q[j + 1] - 10 }, { rotate: '45deg' }, { scale: Math.max(0.01, q[j + 2] / 10) }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 20, height: 20, borderRadius: 4 }, st]} />;
}
const Shards = memo(function Shards({ sv }: { sv: SharedValue<Snap> }) {
  return <>{Array.from({ length: NPART }, (_, i) => <Shard key={i} i={i} sv={sv} />)}</>;
});
