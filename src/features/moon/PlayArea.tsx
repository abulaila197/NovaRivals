import { Image } from 'expo-image';
import { useEdgeGuard } from '@/lib/edgeGuard';
import { useEffect, useRef, useState } from 'react';
import { BoardFx, type BoardEffect } from '@/features/rivals/effects';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { FACES } from '@/features/characters/faces';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { HELPERS, useWallet, type HelperId } from '@/features/game/wallet';
import { buzz, play } from '@/features/sound';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { useI18n } from '@/i18n';
import { CHAR_BY_ID } from '@/features/characters/data';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { GuideGlow, HelperButton, HintRing } from '@/features/game/helpers';
import { RowGlow, StampPop } from '@/features/game/StampPop';
import { Board, type Mistake } from './Board';
import { BombBlast, BombLayer } from './Bombs';
import type { Bomb, Level } from './levels';
import { EraseFx } from './EraseFx';
import { scan, wrongXs, type Cell, type Mark, type ScanKind } from './logic';
import { useTimers } from '@/features/game/timers';
import { NewThingBanner, useNewThings } from '@/features/games/NewThing';
import { MOON_TIPS, moonTipsOf } from './tips';

const blank = (n: number): Mark[][] => Array.from({ length: n }, () => new Array<Mark>(n).fill(0));

export type PlayProps = {
  k: number;
  W: number;
  /** area this block fills: stamp row, board, helpers */
  top: number;
  height: number;
  level: Level;
  hearts: number;
  setHearts: (h: number) => void;
  /** board ignores input (effect, transition, round over) */
  locked?: boolean;
  /** drawn over the board (rival effects) */
  boardFx?: BoardEffect | null;
  /** a highlight drawn over one tile (tutorial) */
  hint?: { r: number; c: number } | null;
  onSolved: (info: { mistakes: number }) => void;
  onOutOfHearts: () => void;
  /** a helper sheet / ad is open: versus pauses the rival clock */
  onBusy?: (busy: boolean) => void;
  /** tutorial listens to every move */
  onAction?: (a: { kind: 'x' | 'clear' | 'place' | 'wrong' | 'slide' | 'helper'; cell?: Cell; helper?: HelperId }) => void;
  hideHelpers?: boolean;
  /**
   * Tutorial guide: only these moves are taken; anything else calls onBlocked and changes nothing.
   * xs = tiles that may be marked X (glowing), place = the one tile that may get a face, helper = the only helper that
   * works (free, its button pulses).
   */
  guide?: { xs?: Cell[]; place?: Cell; helper?: HelperId } | null;
  onBlocked?: () => void;
  /** tutorial: the board after every change */
  onMarks?: (m: Mark[][]) => void;
  /** Co-op: each time this goes up, the teammate places one correct face */
  assistTick?: number;
};

type HelperSheet = null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; then: () => void };

/**
 * One Moon Camp board in play: the stamp row, the board, and the 3 helpers. Used by free play, the first game and every
 * rival mode, so the rules and controls are the same everywhere.
 */
/** The reason the Scan helper shows for each rule. */
const SCAN_TEXT: Record<ScanKind, StringKey> = {
  clear: 'scanClear', placeSector: 'scanPlaceSector', placeRow: 'scanPlaceRow', placeCol: 'scanPlaceCol',
  sectorRow: 'scanSectorRow', sectorCol: 'scanSectorCol', rowSector: 'scanRowSector', colSector: 'scanColSector',
  touchSector: 'scanTouchSector', touchRow: 'scanTouchRow', touchCol: 'scanTouchCol', group: 'scanGroup',
};

export function PlayArea({ k, W, top, height, level, hearts, setHearts, locked, boardFx, hint, onSolved, onOutOfHearts, onBusy, onAction, hideHelpers, assistTick, guide, onBlocked, onMarks }: PlayProps) {
  const timers = useTimers([level]);
  const { t, heavyFont, isRTL, lang } = useI18n();
  const cheers = useCheer('moon');
  const { wallet, spendHelper, addHelper } = useWallet();
  const { n, reg, sol } = level;
  const [marks, setMarks] = useState<Mark[][]>(() => blank(n));
  /** bombs that went off, each showing its blast for a moment */
  const [blasts, setBlasts] = useState<Bomb[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [mistake, setMistake] = useState<Mistake | null>(null);
  const [sheet, setSheet] = useState<HelperSheet>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  /** Scan helper: the tiles its rule comes from glow, and a tile to place on pulses, while the reason shows. */
  const [scanFx, setScanFx] = useState<{ id: number; from: Cell[]; place?: Cell } | null>(null);
  /** Fix helper: the eraser rubbing out the wrong X it removed. */
  const [eraseFx, setEraseFx] = useState<{ id: number; cell: Cell } | null>(null);
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const orderRef = useRef(order);
  orderRef.current = order;
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const mistakes = useRef(0);
  const mistakeId = useRef(0);
  const solved = order.length === n;

  const tips = useNewThings('moon', !!guide);
  useEffect(() => { const id = setTimeout(() => tips.show(moonTipsOf(level)), 500); return () => clearTimeout(id); }, [level]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onBusy?.(!!sheet); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  // screenshot builds only: lets the shot script solve the board
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrBoard?: unknown }).__nrBoard = { n, sol };

  const showToast = (text: string, ms = 1600) => {
    const id = Date.now();
    setToast({ id, text });
    timers.after(() => setToast((tt) => (tt && tt.id === id ? null : tt)), ms);
  };
  /** Board changes go through here so quick events in a row never overwrite each other. */
  const edit = (f: (m: Mark[][]) => void) => {
    const m = marksRef.current.map((row) => [...row]);
    f(m);
    marksRef.current = m;
    setMarks(m);
    onMarks?.(m);
    return m;
  };
  const placeCorrect = (r: number, c: number) => {
    edit((m) => { m[r][c] = 2; });
    const next = [...orderRef.current, reg[r][c]];
    orderRef.current = next;
    setOrder(next);
    if (next.length === n) {
      play('levelDone');
      buzz('success');
      // same as the other games: a board with no heart lost says so (not in How to play)
      if (!guide && mistakes.current === 0) showToast(t('slPerfect'), 1400);
      onSolved({ mistakes: mistakes.current });
    }
  };

  const inList = (list: Cell[] | undefined, r: number, c: number) => !!list?.some(([rr, cc]) => rr === r && cc === c);
  /** Under a tutorial guide: may this tile be marked X now? (clearing an X is never part of a guided step) */
  const xAllowed = (r: number, c: number, to: 0 | 1) => !guide || (to === 1 && inList(guide.xs, r, c));

  const onToggle = ([r, c]: Cell) => {
    if (guide && !xAllowed(r, c, marksRef.current[r][c] === 1 ? 0 : 1)) {
      // the first tap of a double tap on the tile to place is not a mistake
      if (!inList(guide.place ? [guide.place] : undefined, r, c)) onBlocked?.();
      return;
    }
    const m = edit((mm) => { mm[r][c] = mm[r][c] === 1 ? 0 : 1; });
    play(m[r][c] === 1 ? 'mark' : 'tap');
    buzz('light');
    onAction?.({ kind: m[r][c] === 1 ? 'x' : 'clear', cell: [r, c] });
  };
  const onPaint = (all: Cell[], to: 0 | 1) => {
    const cells = guide ? all.filter(([r, c]) => xAllowed(r, c, to)) : all;
    if (!cells.length) { onBlocked?.(); return; }
    edit((m) => { for (const [r, c] of cells) if (m[r][c] < 2) m[r][c] = to; });
    play(to ? 'mark' : 'tap');
    onAction?.({ kind: 'slide' });
  };
  const onPlace = ([r, c]: Cell) => {
    if (guide && !(guide.place && guide.place[0] === r && guide.place[1] === c)) { onBlocked?.(); return; }
    if (sol[r] === c) {
      play('place');
      buzz('medium');
      cheers.good();
      placeCorrect(r, c);
      onAction?.({ kind: 'place', cell: [r, c] });
      return;
    }
    // wrong (Yazan 2026-11-28: no red flash): a small motion + vibration + sound, a heart is lost, the tile ends as X
    play('wrong');
    buzz('error');
    cheers.bad();
    mistakes.current += 1;
    mistakeId.current += 1;
    setMistake({ id: mistakeId.current, r, c, face: level.faces[reg[r][c]] });
    const left = heartsRef.current - 1;
    setHearts(left);
    onAction?.({ kind: 'wrong', cell: [r, c] });
    timers.after(() => {
      setMistake(null);
      edit((m) => { if (m[r][c] < 2) m[r][c] = 1; });
      if (left <= 0) onOutOfHearts();
    }, 820);
  };

  /** A timed bomb went off: a blast on its tile and a heart lost, like a wrong camp (no X added). */
  const onBoom = (b: Bomb) => {
    play('boom');
    buzz('error');
    cheers.bad();
    mistakes.current += 1;
    setBlasts((x) => [...x, b]);
    timers.after(() => setBlasts((x) => x.filter((y) => y !== b)), 560);
    const left = heartsRef.current - 1;
    heartsRef.current = left;
    setHearts(left);
    onAction?.({ kind: 'wrong', cell: [Math.floor(b.cell / n), b.cell % n] });
    if (left <= 0) timers.after(onOutOfHearts, 600);
  };
  const onDefuse = () => { play('iceMelt'); };

  /** Runs a helper; false when it has nothing to do (then it is not used up). */
  const runHelper = (h: HelperId): boolean => {
    const m = marksRef.current;
    if (h === 'reveal') {
      const rows = sol.map((_, r) => r).filter((r) => m[r][sol[r]] !== 2);
      if (!rows.length) return false;
      const r = rows[Math.floor(Math.random() * rows.length)];
      play('helper');
      placeCorrect(r, sol[r]);
      return true;
    }
    if (h === 'fix') {
      const wrong = wrongXs(n, sol, m);
      if (!wrong.length) { showToast(t('noWrongX')); return false; }
      const [r, c] = wrong[Math.floor(Math.random() * wrong.length)];
      edit((mm) => { mm[r][c] = 0; });
      const id = Date.now();
      setEraseFx({ id, cell: [r, c] });
      timers.after(() => setEraseFx((f) => (f && f.id === id ? null : f)), 1400);
      play('helper');
      return true;
    }
    const res = scan(n, reg, sol, m);
    if (!res) {
      // a wrong X could hide the answer: fix those first
      if (wrongXs(n, sol, m).length) { showToast(t('scanNone')); return false; }
      // no rule applies: point at a possible spot (a real one, shown as "possible" so it differs from Reveal)
      const open = sol.map((c, r) => [r, c] as Cell).filter(([r, c]) => m[r][c] === 0);
      if (!open.length) { showToast(t('scanNone')); return false; }
      const spot = open[Math.floor(Math.random() * open.length)];
      const id = Date.now();
      setScanFx({ id, from: [], place: spot });
      timers.after(() => setScanFx((f) => (f && f.id === id ? null : f)), 2600);
      showToast(t('scanMaybe').replace('{name}', CHAR_BY_ID[level.faces[reg[spot[0]][spot[1]]]]?.name[lang] ?? ''), 2600);
      play('helper');
      return true;
    }
    if (res.xs.length) edit((mm) => { for (const [r, c] of res.xs) mm[r][c] = 1; });
    const id = Date.now();
    setScanFx({ id, from: res.from, place: res.place });
    timers.after(() => setScanFx((f) => (f && f.id === id ? null : f)), 2600);
    showToast(t(SCAN_TEXT[res.kind]), 2600);
    play('helper');
    return true;
  };
  // teammate help (Co-op): one correct face, free. It never finishes the board for you: no help on the last 2 faces.
  useEffect(() => {
    if (!assistTick || orderRef.current.length >= n - 2) return;
    const m = marksRef.current;
    const rows = sol.map((_, r) => r).filter((r) => m[r][sol[r]] !== 2);
    if (!rows.length) return;
    const r = rows[Math.floor(Math.random() * rows.length)];
    play('helper');
    placeCorrect(r, sol[r]);
  }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const pressHelper = (h: HelperId) => {
    if (solved || locked) return;
    buzz('light');
    if (guide) {
      // tutorial: only the taught helper works, and it is free
      if (guide.helper !== h) { onBlocked?.(); return; }
      if (runHelper(h)) onAction?.({ kind: 'helper', helper: h });
      return;
    }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    if (runHelper(h)) { spendHelper(h); onAction?.({ kind: 'helper', helper: h }); }
  };

  // ---------- layout ----------
  const rowH = 52 * k;
  const helpH = hideHelpers ? 0 : 66 * k;
  const gapV = 20 * k;
  const boardSize = Math.min(W - 28 * k, height - rowH - helpH - gapV * 2, 640);
  const edge = useEdgeGuard();
  const stackH = rowH + helpH + boardSize + gapV * 2;
  const y0 = top + Math.max(0, (height - stackH) / 2.4);
  const rowW = Math.min(boardSize, 360 * k + n * 4 * k);
  const slot = Math.min(36 * k, (rowW - 24 * k) / n - 5 * k);
  const pad = Math.max(6, 9 * k);
  const gap = Math.max(2, (n <= 6 ? 6 : n <= 8 ? 5 : 4) * k);
  const tile = (boardSize - pad * 2 - gap * (n - 1)) / n;
  // Pixel effect: the colour under a point of the board (white frame, region colour, dark for a placed face)
  const colorAt = (x: number, y: number) => {
    // a point in a thin gap takes its tile's colour (blocks are bigger than the gaps)
    const c = Math.floor((x - pad) / (tile + gap)), r = Math.floor((y - pad) / (tile + gap));
    if (c < 0 || r < 0 || c >= n || r >= n) return '#FFFFFF';
    return marks[r][c] === 2 ? '#5A3420' : level.colors[reg[r][c]];
  };

  return (
    <>
      {/* stamp row: fills with a face for each correct stamp */}
      <View style={{ position: 'absolute', top: y0, left: (W - rowW) / 2, width: rowW, height: rowH, borderRadius: rowH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 5 * k, boxShadow: `0px ${3 * k}px 0px ${C.shadow}` }}>
        {Array.from({ length: n }, (_, i) =>
          i < order.length ? (
            <StampPop key={`f${i}-${order[i]}`} size={slot} delay={250} sparks={4} ring>
              <Image source={FACES[level.faces[order[i]]]} style={{ width: slot, height: slot }} contentFit="contain" transition={0} />
            </StampPop>
          ) : (
            <View key={`d${i}`} style={{ width: slot * 0.82, height: slot * 0.82, marginHorizontal: slot * 0.09, borderRadius: slot, backgroundColor: '#E8D3B6' }} />
          ),
        )}
        {order.length >= n ? <RowGlow key={`g${level.number}`} radius={rowH / 2} delay={500} /> : null}
      </View>

      {/* board */}
      <View ref={edge.ref} onLayout={edge.onLayout} style={{ position: 'absolute', top: y0 + rowH + gapV, left: (W - boardSize) / 2 }}>
        <BoardFx fx={boardFx ?? null} S={boardSize} radius={22 * k} grid={{ n, pad, tile, gap }} colorAt={colorAt}>
          <Board k={k} size={boardSize} n={n} reg={reg} colors={level.colors} faces={level.faces} marks={marks} mistake={mistake} locked={locked || !!sheet || solved || hearts <= 0} onToggle={onToggle} onPlace={onPlace} onPaint={onPaint} />
        </BoardFx>
        {level.bombs?.length ? (
          <BombLayer key={level.number} bombs={level.bombs} n={n} pad={pad} tile={tile} gap={gap} running={!locked && !sheet && !solved && hearts > 0} defused={order} onBoom={onBoom} onDefuse={onDefuse} />
        ) : null}
        {blasts.map((b) => <BombBlast key={b.cell} x={pad + (b.cell % n) * (tile + gap)} y={pad + Math.floor(b.cell / n) * (tile + gap)} size={tile} />)}
        {guide?.xs ? guide.xs.filter(([r, c]) => marks[r][c] === 0).map(([r, c]) => (
          <GuideGlow key={`t${r}-${c}`} k={k} x={pad + c * (tile + gap)} y={pad + r * (tile + gap)} size={tile} />
        )) : null}
        {guide?.place && marks[guide.place[0]][guide.place[1]] !== 2 ? <HintRing k={k} x={pad + guide.place[1] * (tile + gap)} y={pad + guide.place[0] * (tile + gap)} size={tile} /> : null}
        {scanFx ? scanFx.from.map(([r, c]) => (
          <Animated.View key={`g${scanFx.id}-${r}-${c}`} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 4, left: pad + c * (tile + gap), top: pad + r * (tile + gap), width: tile, height: tile, borderRadius: tile * 0.22, borderWidth: 2.5 * k, borderColor: '#FFFFFF', backgroundColor: 'rgba(255,255,255,0.28)', boxShadow: `0px 0px ${8 * k}px rgba(255,255,255,0.9)` }} />
        )) : null}
        {eraseFx ? <EraseFx key={eraseFx.id} k={k} x={pad + eraseFx.cell[1] * (tile + gap)} y={pad + eraseFx.cell[0] * (tile + gap)} size={tile} /> : null}
        {scanFx?.place ? <HintRing key={`p${scanFx.id}`} k={k} x={pad + scanFx.place[1] * (tile + gap)} y={pad + scanFx.place[0] * (tile + gap)} size={tile} /> : null}
        {hint ? <HintRing k={k} x={pad + hint.c * (tile + gap)} y={pad + hint.r * (tile + gap)} size={tile} /> : null}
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
      <NewThingBanner k={k} tips={tips} things={MOON_TIPS} />
    </>
  );
}
