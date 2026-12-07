import { Image } from 'expo-image';
import { memo, useEffect, useRef, type ReactNode } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { Text } from '@/components/AppText';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { CrystalCanvas, useCrystalPictures } from './Canvas';
import type { Engine, Out } from './engine';
import { GEM_HEX, type GoalKind } from './rules';
import { SPR } from './sprites';

/**
 * Crystal Rush's board on screen (look A, approved 2026-12-02): a white card, a sand inner frame, cream checker cells.
 * The card, its shape border and the floor are plain views drawn once; everything that moves is drawn by the Skia
 * engine (Canvas.tsx) on the UI thread. Swipes and taps are read here and handed to the play screen as cells.
 */
const NO_SELECT = { userSelect: 'none' } as object;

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
  const imgs = useCrystalPictures();
  const b = engine.board;
  const pad = boardPad(k);
  const S = cellOf(size, b.cols, k);
  useEffect(() => { engine.resize(S); }, [engine, S]);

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
  const world = (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: 22 * k, backgroundColor: '#FFFFFF', boxShadow: `0px ${4 * k}px ${14 * k}px rgba(90,52,32,0.14)` }} />
      <View style={{ position: 'absolute', left: pad - 5 * k, top: pad - 5 * k, width: inner + 10 * k, height: inner + 10 * k, borderRadius: 14 * k, backgroundColor: '#F2E4CD' }} />
      <ShapeFrame engine={engine} S={S} pad={pad} style={frame} />
      <Floor engine={engine} S={S} pad={pad} k={k} />
      {/* pieces, ice, crates, goo, effects and shards: one Skia picture a frame, played on the UI thread (Canvas.tsx) */}
      {imgs ? <CrystalCanvas engine={engine} imgs={imgs} size={size} pad={pad} S={S} ext={{ l: 24 * k, t: 150 * k, r: 24 * k, b: 40 * k }} running={running} onEvents={onEvents} cols={b.cols} rows={b.rows} /> : null}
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
