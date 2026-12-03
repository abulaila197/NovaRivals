import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { FACES } from '@/features/characters/faces';
import { HELPER_ART } from '@/features/game/ui';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { NFX, NPART, NPIECE, type Engine, type Look, type Out, type Snap } from './engine';
import { GEM_HEX } from './rules';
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
  children?: ReactNode;
};

export function CrystalBoard({ engine, k, size, running, fx, glow, onSwipe, onTap, onEvents, children }: BoardProps) {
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
  const world = (lite: boolean) => (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', boxShadow: lite ? undefined : `0px ${4 * k}px ${14 * k}px rgba(90,52,32,0.14)` }} />
      <View style={{ position: 'absolute', left: pad - 5 * k, top: pad - 5 * k, width: inner + 10 * k, height: inner + 10 * k, borderRadius: 14 * k, backgroundColor: '#F2E4CD' }} />
      <Floor engine={engine} S={S} pad={pad} k={k} />
      {/* pieces are clipped to the board (new ones drop in from above it); effects may fly out (to the goals) */}
      <Animated.View style={[{ position: 'absolute', left: pad, top: pad, width: inner, height: inner, overflow: 'hidden' }, shake]}>
        {engine.pieces.map((a, i) => <PieceSlot key={`p${i}`} i={i} look={a.look} sv={sv} />)}
        <ThickIce engine={engine} S={S} k={k} />
        <Crates engine={engine} S={S} />
      </Animated.View>
      {lite ? null : (
        <Animated.View style={[{ position: 'absolute', left: pad, top: pad, width: inner, height: inner }, shake]}>
          {engine.fx.map((a, i) => <FxSlot key={`f${i}`} i={i} look={a.look} sv={sv} />)}
          <Shards sv={sv} />
        </Animated.View>
      )}
      {!lite && glow?.length ? glow.map((i) => {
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
    if (!p) return '#FBF3E4';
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
      <BoardFx fx={fx ?? null} S={size} radius={22 * k} grid={{ n: b.cols, pad, tile: S, gap: 0 }} colorAt={colorAt} copy={world(true)}>
        {world(false)}
      </BoardFx>
      {children}
    </View>
  );
}

function useShake(sv: SharedValue<Snap>) {
  return useAnimatedStyle(() => ({ transform: [{ translateX: sv.value.sx }, { translateY: sv.value.sy }] }));
}

/** cream checker cells and thin ice (1 layer left, under the piece) */
function Floor({ engine, S, pad, k }: { engine: Engine; S: number; pad: number; k: number }) {
  const b = engine.board;
  const g = 1.5 * k;
  return (
    <>
      {b.cells.map((c, i) => {
        if (c.hole) return null;
        const [r, cc] = b.rc(i);
        const ice = engine.ice[i];
        return (
          <View key={i} style={{ position: 'absolute', left: pad + cc * S + g, top: pad + r * S + g, width: S - g * 2, height: S - g * 2, borderRadius: 9 * k, backgroundColor: (r + cc) % 2 ? '#F7ECD8' : '#FBF3E4' }}>
            {ice === 1 ? <Image source={SPR.ice1} style={{ width: S - g * 2, height: S - g * 2 }} contentFit="contain" transition={0} /> : null}
          </View>
        );
      })}
    </>
  );
}
/** thick ice (2 layers left): a snow block drawn over the crystal on it */
function ThickIce({ engine, S, k }: { engine: Engine; S: number; k: number }) {
  const b = engine.board;
  const g = 1.5 * k;
  return (
    <>
      {engine.ice.map((n, i) => {
        if (n < 2) return null;
        const [r, c] = b.rc(i);
        return <Image key={i} source={SPR.ice2} style={{ position: 'absolute', left: c * S + g, top: r * S + g, width: S - g * 2, height: S - g * 2 }} contentFit="contain" transition={0} />;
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

// ---------- pools ----------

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
      {f ? <Image source={f} style={{ position: 'absolute', left: w * 0.26, top: h * 0.26, width: w * 0.48, height: h * 0.48 }} contentFit="contain" transition={0} /> : null}
      {f && look.spr === 'pod' ? <Image source={SPR['pod-glass']} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} contentFit="contain" transition={0} /> : null}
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
      {look.face ? <Image source={FACES[look.face]} style={{ position: 'absolute', left: w * 0.26, top: h * 0.26, width: w * 0.48, height: h * 0.48 }} contentFit="contain" transition={0} /> : null}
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
