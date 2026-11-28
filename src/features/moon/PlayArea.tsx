import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { FACES } from '@/features/characters/faces';
import { AdBadge, AdStub, BigButton, HELPER_ART, RED, Sheet, SheetTitle } from '@/features/game/ui';
import { HELPERS, useWallet, type HelperId } from '@/features/game/wallet';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { Board, type Mistake } from './Board';
import type { Level } from './levels';
import { scan, wrongXs, type Cell, type Mark, type ScanKind } from './logic';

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
  boardOverlay?: ReactNode;
  /** a highlight drawn over one tile (tutorial) */
  hint?: { r: number; c: number } | null;
  onSolved: (info: { mistakes: number }) => void;
  onOutOfHearts: () => void;
  /** a helper sheet / ad is open: versus pauses the rival clock */
  onBusy?: (busy: boolean) => void;
  /** tutorial listens to every move */
  onAction?: (a: { kind: 'x' | 'clear' | 'place' | 'wrong' | 'slide' | 'helper'; cell?: Cell }) => void;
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

export function PlayArea({ k, W, top, height, level, hearts, setHearts, locked, boardOverlay, hint, onSolved, onOutOfHearts, onBusy, onAction, hideHelpers, assistTick, guide, onBlocked, onMarks }: PlayProps) {
  const { t, heavyFont, isRTL, lang } = useI18n();
  const { wallet, spendHelper, addHelper } = useWallet();
  const { n, reg, sol } = level;
  const [marks, setMarks] = useState<Mark[][]>(() => blank(n));
  const [order, setOrder] = useState<number[]>([]);
  const [mistake, setMistake] = useState<Mistake | null>(null);
  const [sheet, setSheet] = useState<HelperSheet>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  /** Scan helper: the tiles its rule comes from glow, and a tile to place on pulses, while the reason shows. */
  const [scanFx, setScanFx] = useState<{ id: number; from: Cell[]; place?: Cell } | null>(null);
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const orderRef = useRef(order);
  orderRef.current = order;
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const mistakes = useRef(0);
  const mistakeId = useRef(0);
  const solved = order.length === n;

  useEffect(() => { onBusy?.(!!sheet); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  // screenshot builds only: lets the shot script solve the board
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrBoard?: unknown }).__nrBoard = { n, sol };

  const showToast = (text: string, ms = 1600) => {
    const id = Date.now();
    setToast({ id, text });
    setTimeout(() => setToast((tt) => (tt && tt.id === id ? null : tt)), ms);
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
      play('win');
      buzz('success');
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
    edit((m) => { for (const [r, c] of cells) if (m[r][c] !== 2) m[r][c] = to; });
    play(to ? 'mark' : 'tap');
    onAction?.({ kind: 'slide' });
  };
  const onPlace = ([r, c]: Cell) => {
    if (guide && !(guide.place && guide.place[0] === r && guide.place[1] === c)) { onBlocked?.(); return; }
    if (sol[r] === c) {
      play('place');
      buzz('medium');
      placeCorrect(r, c);
      onAction?.({ kind: 'place', cell: [r, c] });
      return;
    }
    // wrong (Yazan 2026-11-28: no red flash): a small motion + vibration + sound, a heart is lost, the tile ends as X
    play('wrong');
    buzz('error');
    mistakes.current += 1;
    mistakeId.current += 1;
    setMistake({ id: mistakeId.current, r, c, face: level.faces[reg[r][c]] });
    const left = heartsRef.current - 1;
    setHearts(left);
    onAction?.({ kind: 'wrong', cell: [r, c] });
    setTimeout(() => {
      setMistake(null);
      edit((m) => { if (m[r][c] !== 2) m[r][c] = 1; });
      if (left <= 0) onOutOfHearts();
    }, 820);
  };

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
      setTimeout(() => setScanFx((f) => (f && f.id === id ? null : f)), 2600);
      showToast(t('scanMaybe'), 2600);
      play('helper');
      return true;
    }
    if (res.xs.length) edit((mm) => { for (const [r, c] of res.xs) mm[r][c] = 1; });
    const id = Date.now();
    setScanFx({ id, from: res.from, place: res.place });
    setTimeout(() => setScanFx((f) => (f && f.id === id ? null : f)), 2600);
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
      if (runHelper(h)) onAction?.({ kind: 'helper' });
      return;
    }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    if (runHelper(h)) { spendHelper(h); onAction?.({ kind: 'helper' }); }
  };

  // ---------- layout ----------
  const rowH = 52 * k;
  const helpH = hideHelpers ? 0 : 66 * k;
  const gapV = 20 * k;
  const boardSize = Math.min(W - 28 * k, height - rowH - helpH - gapV * 2, 640);
  const stackH = rowH + helpH + boardSize + gapV * 2;
  const y0 = top + Math.max(0, (height - stackH) / 2.4);
  const rowW = Math.min(boardSize, 360 * k + n * 4 * k);
  const slot = Math.min(36 * k, (rowW - 24 * k) / n - 5 * k);
  const pad = Math.max(6, 9 * k);
  const gap = Math.max(2, (n <= 6 ? 6 : n <= 8 ? 5 : 4) * k);
  const tile = (boardSize - pad * 2 - gap * (n - 1)) / n;

  return (
    <>
      {/* stamp row: fills with a face for each correct stamp */}
      <View style={{ position: 'absolute', top: y0, left: (W - rowW) / 2, width: rowW, height: rowH, borderRadius: rowH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 5 * k, boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
        {Array.from({ length: n }, (_, i) =>
          i < order.length ? (
            <Animated.View key={`f${i}-${order[i]}`} entering={ZoomIn.springify().damping(10)} style={{ width: slot, height: slot }}>
              <Image source={FACES[level.faces[order[i]]]} style={{ width: slot, height: slot }} contentFit="contain" transition={0} />
            </Animated.View>
          ) : (
            <View key={`d${i}`} style={{ width: slot * 0.82, height: slot * 0.82, marginHorizontal: slot * 0.09, borderRadius: slot, backgroundColor: '#E8D3B6' }} />
          ),
        )}
      </View>

      {/* board */}
      <View style={{ position: 'absolute', top: y0 + rowH + gapV, left: (W - boardSize) / 2 }}>
        <Board k={k} size={boardSize} n={n} reg={reg} colors={level.colors} faces={level.faces} marks={marks} mistake={mistake} locked={locked || !!sheet || solved || hearts <= 0} onToggle={onToggle} onPlace={onPlace} onPaint={onPaint} />
        {guide?.xs ? guide.xs.filter(([r, c]) => marks[r][c] === 0).map(([r, c]) => (
          <GuideGlow key={`t${r}-${c}`} k={k} x={pad + c * (tile + gap)} y={pad + r * (tile + gap)} size={tile} />
        )) : null}
        {guide?.place && marks[guide.place[0]][guide.place[1]] !== 2 ? <HintRing k={k} x={pad + guide.place[1] * (tile + gap)} y={pad + guide.place[0] * (tile + gap)} size={tile} /> : null}
        {scanFx ? scanFx.from.map(([r, c]) => (
          <Animated.View key={`g${scanFx.id}-${r}-${c}`} entering={FadeIn.duration(180)} exiting={FadeOut.duration(250)} pointerEvents="none" style={{ position: 'absolute', zIndex: 4, left: pad + c * (tile + gap), top: pad + r * (tile + gap), width: tile, height: tile, borderRadius: tile * 0.22, borderWidth: 2.5 * k, borderColor: '#FFFFFF', backgroundColor: 'rgba(255,255,255,0.28)', boxShadow: `0px 0px ${8 * k}px rgba(255,255,255,0.9)` }} />
        )) : null}
        {scanFx?.place ? <HintRing key={`p${scanFx.id}`} k={k} x={pad + scanFx.place[1] * (tile + gap)} y={pad + scanFx.place[0] * (tile + gap)} size={tile} /> : null}
        {hint ? <HintRing k={k} x={pad + hint.c * (tile + gap)} y={pad + hint.r * (tile + gap)} size={tile} /> : null}
        {boardOverlay ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: boardSize, height: boardSize, borderRadius: 22 * k, overflow: 'hidden' }}>{boardOverlay}</View> : null}
        {toast ? (
          <Animated.View key={toast.id} entering={FadeIn.duration(150)} exiting={FadeOut.duration(200)} pointerEvents="none" style={{ position: 'absolute', zIndex: 8, top: -22 * k, alignSelf: 'center', maxWidth: boardSize - 16 * k, backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k }}>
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
              setSheet({ kind: 'ad', then: () => { setSheet(null); if (!runHelper(h)) addHelper(h, 1); } });
            }}
          />
          <BigButton k={k} tone="cream" label={t('close')} onPress={() => setSheet(null)} />
        </Sheet>
      ) : null}
      {sheet?.kind === 'ad' ? <AdStub k={k} onDone={() => sheet.then()} /> : null}
    </>
  );
}

/** Pulsing ring around the tile the tutorial wants tapped. */
function HintRing({ k, x, y, size }: { k: number; x: number; y: number; size: number }) {
  // pulses in the game's yellow so it reads on white tiles too
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 0.08 }], opacity: 0.75 + p.value * 0.25 }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 5, left: x - 5 * k, top: y - 5 * k, width: size + 10 * k, height: size + 10 * k, borderRadius: size * 0.28, borderWidth: 4 * k, borderColor: '#FFB400', boxShadow: `0px 0px ${12 * k}px rgba(255,180,0,0.9)` }, st]} />
  );
}

function HelperButton({ k, h, count, label, isRTL, onPress, pulse, dim }: { k: number; h: HelperId; count: number; label: string; isRTL: boolean; onPress: () => void; pulse?: boolean; dim?: boolean }) {
  const size = 53 * k;
  // tutorial: the taught helper pulses with a yellow ring; the others fade back
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = pulse ? withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true) : withTiming(0, { duration: 150 });
  }, [pulse]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 0.08 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: p.value }));
  const tutorial = pulse || dim;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tutorial ? label : `${label} ${count}`} onPress={onPress} style={({ pressed }) => ({ opacity: dim ? 0.4 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Animated.View style={st}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -5 * k, top: -5 * k, width: size + 10 * k, height: size + 10 * k, borderRadius: 21 * k, borderWidth: 3.5 * k, borderColor: '#FFB400', boxShadow: `0px 0px ${12 * k}px rgba(255,180,0,0.9)` }, ring]} />
        <View style={{ width: size, height: size, borderRadius: 17 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
          <Image source={HELPER_ART[h]} style={{ width: size * 0.8, height: size * 0.8 }} contentFit="contain" transition={0} />
        </View>
      </Animated.View>
      {tutorial ? null : (
        <View style={{ position: 'absolute', top: -6 * k, [isRTL ? 'left' : 'right']: -6 * k, minWidth: 22 * k, height: 22 * k, borderRadius: 11 * k, paddingHorizontal: 4 * k, backgroundColor: count > 0 ? RED : C.brownMid, borderWidth: 2 * k, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          {count > 0 ? (
            <Text style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: 12 * k, lineHeight: 16 * k, color: '#FFFFFF', includeFontPadding: false }}>{count}</Text>
          ) : (
            <Svg width={9 * k} height={9 * k} viewBox="0 0 12 12"><Path d="M3 1.5v9l7.5-4.5z" fill="#FFFFFF" /></Svg>
          )}
        </View>
      )}
    </Pressable>
  );
}

/** Tutorial: a tile the player should mark X now. */
function GuideGlow({ k, x, y, size }: { k: number; x: number; y: number; size: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.55 + p.value * 0.45 }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 4, left: x, top: y, width: size, height: size, borderRadius: size * 0.22, borderWidth: 3 * k, borderColor: '#FFB400', backgroundColor: 'rgba(255,255,255,0.3)' }, st]} />;
}
