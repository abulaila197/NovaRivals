import { Image } from 'expo-image';
import { useEdgeGuard } from '@/lib/edgeGuard';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { RowGlow, StampPop } from '@/features/game/StampPop';
import { FACES } from '@/features/characters/faces';
import { HelperButton } from '@/features/game/helpers';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { HELPERS, useWallet, type HelperId } from '@/features/game/wallet';
import type { GamePlayProps } from '@/features/games/types';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { BoardFx } from '@/features/rivals/effects';
import { Board, boardPad } from './Board';
import { adjOf, type StarLevel } from './levels';
import type { Rule } from './logic';
import { solveOrder } from './order';
import { compose, empty, emptyTiles, endDrag, faceOwner, fixWrong, isCorrect, isLinked, isSolved, moveDrag, owners, placeAnswer, startDrag, type Drag, type Paths } from './model';
import { useTimers } from '@/features/game/timers';
import { NewThingBanner, useNewThings } from '@/features/games/NewThing';
import { STAR_TIPS, starTipsOf } from './tips';

const mixHex = (a: string, b: string, t: number) => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)).join(',')})`;
};

/** The reason the Scan helper shows for each rule. */
const SCAN_TEXT: Record<Rule, StringKey> = { only: 'slScanOnly', full: 'slScanFull', square: 'slScanSquare', reach: 'slScanReach', cut: 'slScanCut', try: 'slScanTry' };

export type StarPlayProps = GamePlayProps<StarLevel> & {
  hideHelpers?: boolean;
  /**
   * Tutorial guide: only trail `k` may be drawn (its faces glow), only `helper` works (free, its button pulses).
   * Anything else calls onBlocked and changes nothing.
   */
  guide?: { k?: number; helper?: HelperId } | null;
  onBlocked?: () => void;
  /** tutorial: the board after every finished move */
  onPaths?: (p: Paths) => void;
  /** tutorial: start from this board */
  initial?: Paths;
  /** tutorial: moves are not counted and cost no hearts */
  freeMoves?: boolean;
};

type HelperSheet = null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; then: () => void };

/**
 * One Star Links board in play: the face row (a face lights up when its pair is linked), the board, and the 3
 * helpers. Used by free play, How to play and every rival mode, so the rules and controls are the same everywhere.
 * Moves (Yazan 2026-12-02, every mode): a board with K pairs has K moves free and 3 hearts. A move = lifting your finger
 * after changing a trail of another colour than your last move (going on with the same colour is the same move).
 * Every move after the first K costs a heart; with no hearts left and the board not done, you are out of hearts.
 */
export function StarPlayArea({ k, W, top, height, level, hearts, setHearts, onOutOfHearts, locked, boardFx, onSolved, onBusy, onAction, assistTick, hideHelpers, guide, onBlocked, onPaths, initial, freeMoves }: StarPlayProps) {
  const timers = useTimers([level]);
  const { t, heavyFont, isRTL, lang } = useI18n();
  const cheers = useCheer('star');
  const { wallet, spendHelper, addHelper } = useWallet();
  const { n } = level;
  const K = level.ends.length;
  const [paths, setPaths] = useState<Paths>(() => initial ?? empty(level));
  const [drag, setDrag] = useState<Drag | null>(null);
  const [sheet, setSheet] = useState<HelperSheet>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [scanFx, setScanFx] = useState<{ id: number; cells: number[] } | null>(null);
  const pathsRef = useRef(paths);
  pathsRef.current = paths;
  // Undo (Yazan 2026-12-13): free, as often as you like, but one step only: it takes back your last drawn change and
  // then waits for your next move. Helpers, Scan and the teammate are never undone (their change clears it).
  const [undo, setUndo] = useState<Paths | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const correctRef = useRef<boolean[]>(level.ends.map((_, j) => isCorrect(level, paths[j], j)));
  const solvedRef = useRef(false);
  // moves: count, the colour of the last move, extra moves (= hearts lost) for the score
  const moves = useRef({ n: 0, last: -1, extra: 0 });
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const shown = drag ? compose(drag, level) : paths;
  const linked = shown.map((p, j) => isLinked(level, p, j));
  const allLinked = linked.every(Boolean);
  const solved = solvedRef.current;

  const tips = useNewThings('star', !!guide);
  useEffect(() => { const id = setTimeout(() => tips.show(starTipsOf(level)), 500); return () => clearTimeout(id); }, [level]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onBusy?.(!!sheet); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  // screenshot builds only: lets the shot script solve the board
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrStar?: unknown }).__nrStar = { level, set: (p: Paths) => commit(p) };

  const showToast = (text: string, ms = 1600) => {
    const id = Date.now();
    setToast({ id, text });
    timers.after(() => setToast((tt) => (tt && tt.id === id ? null : tt)), ms);
  };

  /** Every finished change goes through here: correct trails are counted (place / unplace), the win is checked. */
  const commit = (next: Paths, undoTo: Paths | null = null) => {
    if (solvedRef.current) return;
    setUndo(undoTo);
    pathsRef.current = next;
    setPaths(next);
    onPaths?.(next);
    const was = correctRef.current;
    const now = next.map((p, j) => isCorrect(level, p, j));
    correctRef.current = now;
    for (let j = 0; j < K; j++) {
      if (now[j] && !was[j]) onAction?.({ kind: 'place' });
      if (!now[j] && was[j]) onAction?.({ kind: 'unplace' });
    }
    if (isSolved(level, next)) {
      solvedRef.current = true;
      play('levelDone');
      buzz('success');
      if (!freeMoves && moves.current.extra === 0) showToast(t('slPerfect'), 1400);
      onSolved({ mistakes: moves.current.extra });
    }
  };

  // ---------- drawing ----------
  const onDown = (cell: number) => {
    if (locked || sheet || solvedRef.current) return;
    const d = startDrag(level, pathsRef.current, cell);
    if (!d) return;
    if (guide && guide.k !== undefined && d.k !== guide.k) { onBlocked?.(); return; }
    dragRef.current = d;
    setDrag(d);
    play('tap');
  };
  const onMove = (cell: number) => {
    const d = dragRef.current;
    if (!d) return;
    const nd = moveDrag(level, d, cell);
    if (nd.cur === d.cur) return;
    dragRef.current = nd;
    setDrag(nd);
    const grew = nd.cur.length > d.cur.length;
    // vibration only when a pair links (and on the win), never on each tile (Yazan 2026-12-06: too much buzz)
    if (grew && isLinked(level, nd.cur, nd.k)) { play('linkBlip'); play('lineDone', 0.6); buzz('medium'); cheers.good(); }
    else play('step');
    onAction?.({ kind: 'draw' });
  };
  const onUp = () => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    setDrag(null);
    const before = pathsRef.current;
    const next = endDrag(d, level);
    const changed = next.some((p, j) => p.length !== before[j].length || p.some((c, i) => c !== before[j][i]));
    const mv = moves.current;
    const newMove = !freeMoves && changed && d.k !== mv.last;
    if (newMove) { mv.n += 1; mv.last = d.k; }
    // every move past the free ones costs a heart, also the one that finishes the board (then it is not lost)
    const charged = newMove && mv.n > K;
    if (charged) {
      mv.extra += 1;
      heartsRef.current -= 1;
      setHearts(heartsRef.current);
    }
    commit(next, changed ? before : undo);
    if (charged && !solvedRef.current) {
      play('wrong');
      buzz('error');
      cheers.bad();
      onAction?.({ kind: 'wrong' });
      if (heartsRef.current <= 0) onOutOfHearts();
    }
  };
  // a rival effect (or anything that locks the board) mid-drag: the trail stays where the finger was
  useEffect(() => { if ((locked || sheet) && dragRef.current) onUp(); }, [locked, sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Undo: back to the trails before your last drawn change. Not a move and not a mistake (moves and hearts stay). */
  const pressUndo = () => {
    if (!undo || solvedRef.current || locked || sheet || dragRef.current) return;
    play('tap');
    buzz('light');
    commit(undo);
  };

  // ---------- helpers ----------
  /** Runs a helper; false when it has nothing to do (then it is not used up). */
  const runHelper = (h: HelperId): boolean => {
    const p = pathsRef.current;
    if (h === 'reveal') {
      // one full trail you do not have right yet
      const todo = level.ends.map((_, j) => j).filter((j) => !isCorrect(level, p[j], j));
      if (!todo.length) return false;
      const j = todo[Math.floor(Math.random() * todo.length)];
      play('helper');
      flash(level.paths[j]);
      commit(placeAnswer(level, p, j));
      return true;
    }
    if (h === 'fix') {
      const { paths: next, removed } = fixWrong(level, p);
      if (!removed) { showToast(t('slNoWrong')); return false; }
      play('helper');
      commit(next);
      return true;
    }
    // Scan: the next forced piece by the rules, drawn on, with the rule shown
    const res = scanStep(p);
    if (!res) { showToast(t(fixWrong(level, p).removed ? 'slScanFixFirst' : 'slScanNone')); return false; }
    play('helper');
    flash(res.cells);
    commit(res.paths);
    showToast(t(res.rule ? SCAN_TEXT[res.rule] : 'slScanNext'), 2600);
    return true;
  };
  const flash = (cells: number[]) => {
    const id = Date.now();
    setScanFx({ id, cells });
    timers.after(() => setScanFx((f) => (f && f.id === id ? null : f)), 1400);
  };
  /**
   * From what you have right (each trail's part from its face up to its first wrong tile), the earliest step in the
   * rule solver's order that continues one of your trails (or starts one from a face) is drawn on.
   */
  const scanStep = (p: Paths): { paths: Paths; rule: Rule | null; cells: number[] } | null => {
    const good = fixWrong(level, p).paths;
    const adj = adjOf(level);
    // bridge boards have no rule order: the next few tiles of the trail closest to done
    if (level.bridges?.length) {
      const todo = level.ends.map((_, j) => j).filter((j) => !isCorrect(level, good[j], j));
      if (!todo.length) return null;
      todo.sort((a, b) => (level.paths[a].length - good[a].length) - (level.paths[b].length - good[b].length));
      const j = todo[0];
      const from = good[j].length ? good[j][0] : level.ends[j][0];
      const ans = level.paths[j][0] === from ? level.paths[j] : [...level.paths[j]].reverse();
      const have = Math.max(1, good[j].length);
      const cur = ans.slice(0, Math.min(ans.length, have + 3));
      return { paths: compose({ k: j, cur, snap: p.map((x, i) => (i === j ? [] : x)) }, level), rule: null, cells: cur.slice(have) };
    }
    const known = new Map<number, number>();
    good.forEach((q, j) => { for (const c of q) known.set(c, j); });
    // the solver's order on this board (worked out offline), minus what you already have right
    const steps = solveOrder(level).map((st) => ({ rule: st.rule, cells: st.cells.filter(([c]) => !known.has(c)) })).filter((st) => st.cells.length);
    const fo = faceOwner(level);
    for (const st of steps) {
      for (const [c, j] of st.cells) {
        const q = good[j];
        const heads = q.length ? [q[q.length - 1]] : level.ends[j];
        const from = heads.find((hd) => adj[hd].includes(c));
        if (from === undefined || (fo.has(c) && fo.get(c) !== j)) continue;
        // continue that trail along this step's tiles of the same colour, in a chain
        const chain = [c];
        const rest = new Set(st.cells.filter(([x, y]) => y === j && x !== c).map(([x]) => x));
        for (let grew = true; grew; ) {
          grew = false;
          const last = chain[chain.length - 1];
          for (const x of rest) if (adj[last].includes(x)) { chain.push(x); rest.delete(x); grew = true; break; }
        }
        const base = q.length ? q : [from];
        let cur = [...base, ...chain];
        // the last tile before the twin face: the trail is finished
        const tw = level.ends[j].find((e) => e !== cur[0]) as number;
        if (level.paths[j].length === cur.length + 1 && adj[cur[cur.length - 1]].includes(tw)) cur = [...cur, tw];
        const next = compose({ k: j, cur, snap: p.map((x, i) => (i === j ? [] : x)) }, level);
        return { paths: next, rule: st.rule, cells: chain };
      }
    }
    return null;
  };

  // teammate help (Co-op): one correct trail, free. It never does the last ones for you.
  useEffect(() => {
    if (!assistTick || solvedRef.current) return;
    const p = pathsRef.current;
    const done = level.ends.filter((_, j) => isCorrect(level, p[j], j)).length;
    if (done >= K - 2) return;
    const todo = level.ends.map((_, j) => j).filter((j) => !isCorrect(level, p[j], j));
    // a middle-sized trail: about one trail's share of the board
    todo.sort((a, b) => level.paths[a].length - level.paths[b].length);
    const j = todo[Math.floor(todo.length / 2)];
    play('helper');
    flash(level.paths[j]);
    commit(placeAnswer(level, p, j));
  }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const pressHelper = (h: HelperId) => {
    if (solved || locked) return;
    buzz('light');
    if (guide) {
      if (guide.helper !== h) { onBlocked?.(); return; }
      if (runHelper(h)) onAction?.({ kind: 'helper', helper: h });
      return;
    }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    if (runHelper(h)) { spendHelper(h); onAction?.({ kind: 'helper', helper: h }); }
  };

  // ---------- layout (same frame as Moon Camp: face row, board, helpers) ----------
  const rowH = 52 * k;
  const helpH = hideHelpers ? 0 : 66 * k;
  const gapV = 20 * k;
  // the board takes nearly the whole width (big boards go up to 15x15)
  const boardSize = Math.min(W - 12 * k, height - rowH - helpH - gapV * 2, 720);
  const edge = useEdgeGuard();
  const stackH = rowH + helpH + boardSize + gapV * 2;
  const y0 = top + Math.max(0, (height - stackH) / 2.4);
  const rowW = Math.min(boardSize, 360 * k + K * 4 * k);
  const slot = Math.min(36 * k, (rowW - 24 * k) / K - 5 * k);
  const pad = boardPad(k, n);
  const tile = (boardSize - pad * 2) / n;
  const own = owners(level, shown);
  // Pixel effect: the colour under a point of the board (white frame, face circles, trail lines, light tint, empty)
  const faces = faceOwner(level);
  const colorAt = (x: number, y: number) => {
    const c = Math.floor((x - pad) / tile), r = Math.floor((y - pad) / tile);
    if (c < 0 || r < 0 || c >= n || r >= n) return '#FFFFFF';
    const dx = (x - pad) / tile - c - 0.5, dy = (y - pad) / tile - r - 0.5;
    const f = faces.get(r * n + c);
    if (f !== undefined) { const d = Math.hypot(dx, dy); if (d < 0.46) return level.colors[f]; }
    const o = own[r * n + c];
    if (o < 0) return '#F6EBD7';
    return Math.min(Math.abs(dx), Math.abs(dy)) < 0.2 ? level.colors[o] : mixHex(level.colors[o], '#F6EBD7', 0.82);
  };
  const glowFaces = guide?.k !== undefined ? level.ends[guide.k] : [];

  return (
    <>
      {/* face row: a pair's face pops in (in its colour) when the pair is linked; only redraws when that changes */}
      <FaceRow k={k} level={level} linkedKey={linked.map((v) => (v ? 1 : 0)).join('')} top={y0} left={(W - rowW) / 2} rowW={rowW} rowH={rowH} slot={slot} isRTL={isRTL} />

      {/* board */}
      <View ref={edge.ref} onLayout={edge.onLayout} style={{ position: 'absolute', top: y0 + rowH + gapV, left: (W - boardSize) / 2 }}>
        <BoardFx fx={boardFx ?? null} S={boardSize} radius={22 * k} grid={{ n, pad, tile, gap: 0 }} colorAt={colorAt}>
        <Board
          k={k}
          size={boardSize}
          level={level}
          paths={shown}
          linked={linked}
          head={drag ? { k: drag.k, cell: drag.cur[drag.cur.length - 1] } : null}
          pulseEmpty={allLinked && !drag && emptyTiles(level, shown).length > 0 && !solved}
          locked={locked || !!sheet || solved}
          onDown={onDown}
          onMove={onMove}
          onUp={onUp}
        />
        </BoardFx>
        {glowFaces.map((c) => (
          <GlowRing key={`g${c}`} k={k} x={pad + (c % n) * tile} y={pad + Math.floor(c / n) * tile} size={tile} />
        ))}
        {scanFx ? scanFx.cells.map((c) => (
          <Animated.View key={`s${scanFx.id}-${c}`} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 4, left: pad + (c % n) * tile, top: pad + Math.floor(c / n) * tile, width: tile, height: tile, borderRadius: tile * 0.22, borderWidth: 2.5 * k, borderColor: '#FFFFFF', backgroundColor: 'rgba(255,255,255,0.3)', boxShadow: `0px 0px ${8 * k}px rgba(255,255,255,0.9)` }} />
        )) : null}
        <CheerPop cheers={cheers} k={k} top={boardSize * 0.4} />
        {toast ? (
          <Animated.View key={toast.id} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 8, bottom: boardSize - 10 * k, alignSelf: 'center', maxWidth: boardSize - 16 * k, backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k }}>
            <Text numberOfLines={2} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.cream, textAlign: 'center' }}>{toast.text}</Text>
          </Animated.View>
        ) : null}
      </View>

      {/* helpers */}
      {hideHelpers ? null : (
        <View style={{ position: 'absolute', top: y0 + rowH + gapV * 2 + boardSize, left: 0, right: 0, height: helpH, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 24 * k }}>
          {guide ? null : <UndoButton k={k} label={t('undo')} on={!!undo && !solved && !locked} onPress={pressUndo} />}
          {HELPERS.map((h) => (
            <HelperButton key={h} k={k} h={h} count={wallet.helpers[h]} label={t(h)} isRTL={isRTL} onPress={() => pressHelper(h)} pulse={guide?.helper === h} dim={!!guide && guide.helper !== h} />
          ))}
        </View>
      )}

      {sheet?.kind === 'helperAd' ? (
        <Sheet k={k} onClose={() => setSheet(null)}>
          <SheetTitle k={k}>{t(sheet.h)}</SheetTitle>
          <Image source={HELPER_ART[sheet.h]} style={{ width: 96 * k, height: 96 * k, alignSelf: 'center' }} contentFit="contain" />
          <BigButton
            k={k}
            tone="yellow"
            label={t('helperForAd')}
            icon={<AdBadge k={k} />}
            onPress={() => {
              const h = sheet.h;
              setSheet({ kind: 'ad', then: () => { setSheet(null); if (runHelper(h)) onAction?.({ kind: 'helper', helper: h }); else addHelper(h, 1); } });
            }}
          />
          <BigButton k={k} tone="cream" label={t('close')} onPress={() => setSheet(null)} />
        </Sheet>
      ) : null}
      {sheet?.kind === 'ad' ? <AdBreak k={k} onDone={(ok) => (ok ? sheet.then() : setSheet(null))} /> : null}
      <NewThingBanner k={k} tips={tips} things={STAR_TIPS} />
    </>
  );
}

/** Star Links' free Undo: same size as the helpers, no count (it is free), greyed while there is nothing to undo. */
function UndoButton({ k, label, on, onPress }: { k: number; label: string; on: boolean; onPress: () => void }) {
  const size = 53 * k;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !on }} disabled={!on} onPress={onPress} style={({ pressed }) => ({ opacity: on ? 1 : 0.4, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: size, height: size, borderRadius: 17 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px 0px ${C.shadow}` }}>
        <Svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24">
          <Path d="M9 5 3.5 10.5 9 16" fill="none" stroke={C.brownDark} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M4 10.5h9.5a6 6 0 0 1 0 12H10" fill="none" stroke={C.brownDark} strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

/** Tutorial: a ring around the faces of the trail to draw now. */
function GlowRing({ k, x, y, size }: { k: number; x: number; y: number; size: number }) {
  return <Animated.View entering={appear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 5, left: x - 3 * k, top: y - 3 * k, width: size + 6 * k, height: size + 6 * k, borderRadius: size, borderWidth: 3.5 * k, borderColor: '#FFB400', boxShadow: `0px 0px ${12 * k}px rgba(255,180,0,0.9)` }} />;
}

/** The face row over the board (memo: dragging a trail does not redraw it unless a pair links or unlinks). */
const FaceRow = memo(function FaceRow({ k, level, linkedKey, top, left, rowW, rowH, slot, isRTL }: { k: number; level: StarLevel; linkedKey: string; top: number; left: number; rowW: number; rowH: number; slot: number; isRTL: boolean }) {
  return (
    <View style={{ position: 'absolute', top, left, width: rowW, height: rowH, borderRadius: rowH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 5 * k, boxShadow: `0px ${3 * k}px 0px ${C.shadow}` }}>
      {level.faces.map((f, j) =>
        linkedKey[j] === '1' ? (
          <StampPop key={`f${j}`} size={slot} delay={250} sparks={4} ring>
            <View style={{ width: slot, height: slot, borderRadius: slot, backgroundColor: level.colors[j], alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 0px ${2 * k}px #FFFFFF` }}>
              <Image source={FACES[f]} style={{ width: slot * 0.92, height: slot * 0.92 }} contentFit="contain" transition={0} />
            </View>
          </StampPop>
        ) : (
          <View key={`d${j}`} style={{ width: slot * 0.82, height: slot * 0.82, marginHorizontal: slot * 0.09, borderRadius: slot, backgroundColor: '#E8D3B6' }} />
        ),
      )}
      {!linkedKey.includes('0') ? <RowGlow key={`g${level.number}`} radius={rowH / 2} delay={500} /> : null}
    </View>
  );
});
