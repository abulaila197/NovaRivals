import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { CHAR_BY_ID } from '@/features/characters/data';
import { HelperButton } from '@/features/game/helpers';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { useWallet, type HelperId } from '@/features/game/wallet';
import { CheerPop, useCheer } from '@/features/games/cheers';
import type { GamePlayProps } from '@/features/games/types';
import { BoardFx, type EffectId } from '@/features/rivals/effects';
import { buzz, play } from '@/features/sound';
import { CHAR_COLOR, lighten } from '@/features/star/levels';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { Board, boardPad, type BoardMarks } from './Board';
import { goodPrefix, HEX_STAY, startHex, WIND_MS, type Hex } from './hex';
import type { RouteLevel } from './levels';
import { canStep, dirOf, isDone, nb, reachedOf, rng } from './model';

/** Crew Route's helpers (Yazan 2026-12-03): Reveal (draws the next leg), Fix (back to the last right character), Scan. */
export const ROUTE_HELPERS: HelperId[] = ['reveal', 'fix', 'scan'];
const SCAN_MS = 2200;
const FLASH_MS = 1300;

export type RoutePlayProps = GamePlayProps<RouteLevel> & {
  hideHelpers?: boolean;
  /** Tutorial guide: a ring on these cells; only this helper works; `noErase` keeps the line from going back */
  guide?: { ring?: number[]; helper?: HelperId; drawOnly?: boolean } | null;
  onBlocked?: () => void;
  /** tutorial: touching out of turn costs no heart */
  freeMoves?: boolean;
  /** tutorial: the line after every change */
  onLine?: (line: number[]) => void;
};

type SheetT = null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; then: () => void };

/**
 * One Crew Route board in play: the face row (the order to visit the crew; the next one has a gold ring), the board
 * and the 3 helpers. The same in Free play, How to play and every rival mode.
 * Drawing: press on your line (it starts on the first character) and drag; going back over it erases, touching an
 * older part cuts back to there. Hearts (Yazan card 2026-12-03): touching a character out of turn is blocked, the line
 * shakes and it costs a heart; out of hearts = ad heart or restart. Drawing back is free.
 */
export function RoutePlayArea(props: RoutePlayProps) {
  const { k, W, top, height, level, setHearts, onOutOfHearts, locked, boardFx, onSolved, onBusy, onAction, assistTick, hideHelpers, guide, onBlocked, freeMoves, onLine } = props;
  const { t, heavyFont, isRTL, lang } = useI18n();
  const { wallet, spendHelper, addHelper } = useWallet();
  const { route, rules, faces } = level;
  const n = level.n;
  const N = n * n;
  const K = rules.stopCells.length;

  const [line, setLine] = useState<number[]>(() => [rules.stopCells[0]]);
  const lineRef = useRef(line);
  const [sheet, setSheet] = useState<SheetT>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [hex, setHex] = useState<Hex | null>(null);
  const hexRef = useRef<Hex | null>(null);
  hexRef.current = hex;
  const hexTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scan, setScan] = useState<number[]>([]);
  const [flash, setFlash] = useState<number[]>([]);
  const [shake, setShake] = useState<{ cell: number; at: number } | null>(null);
  const [wave, setWave] = useState<number | null>(null);
  const [, setTick] = useState(0);
  const solvedRef = useRef(false);
  const dragging = useRef(false);
  const lastWrong = useRef(-1);
  const mistakes = useRef(0);
  const cheers = useCheer('route');
  const heartsRef = useRef(props.hearts);
  heartsRef.current = props.hearts;
  const reachedRef = useRef(1);
  const rand = useMemo(() => rng(level.number * 977 + (Date.now() % 1000)), [level]);
  const now = () => Date.now();
  const active = (id?: EffectId) => { const h = hexRef.current; return !!h && h.until > now() && (!id || h.id === id); };

  useEffect(() => { onBusy?.(!!sheet); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (text: string, ms = 1500) => {
    const id = Date.now() + Math.random();
    setToast({ id, text });
    setTimeout(() => setToast((x) => (x && x.id === id ? null : x)), ms);
  };
  const flashCells = (cells: number[]) => { setFlash(cells); setTimeout(() => setFlash((f) => (f === cells ? [] : f)), FLASH_MS); };

  /** every change of the line goes through here: characters reached are counted, the win checked */
  const commit = (next: number[]) => {
    if (solvedRef.current) return;
    lineRef.current = next;
    setLine(next);
    onLine?.(next);
    const r = reachedOf(rules, next);
    const was = reachedRef.current;
    reachedRef.current = r;
    for (let j = was; j < r; j++) onAction?.({ kind: 'place' });
    for (let j = r; j < was; j++) onAction?.({ kind: 'unplace' });
    if (r > was) { play('reachChime'); buzz('medium'); cheers.good(r - was); }
    if (isDone(rules, next)) {
      solvedRef.current = true;
      dragging.current = false;
      play('win');
      buzz('success');
      setHex(null);
      setWave(Date.now());
      if (!freeMoves && mistakes.current === 0) showToast(t('slPerfect'), 1400);
      setTimeout(() => onSolved({ mistakes: mistakes.current }), 900);
    }
  };

  // screenshot / video builds only: lets the driver play the board
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrRoute?: unknown }).__nrRoute = {
    level,
    line: () => lineRef.current,
    down: (c: number) => onDown(c),
    move: (c: number) => onMove(c),
    up: () => onUp(),
    helper: (h: HelperId) => { if (runHelper(h)) onAction?.({ kind: 'helper', helper: h }); },
    solved: () => solvedRef.current,
    trapped: () => trappedCells(lineRef.current),
  };

  // ---------- drawing ----------
  const blocked = (cell: number, key?: StringKey) => {
    setShake({ cell, at: Date.now() });
    buzz('light');
    if (key) showToast(t(key), 1300);
  };
  const tapMark = (cell: number): boolean => {
    const h = active() ? hexRef.current! : null;
    if (h?.id === 'underwater' && h.cells.includes(cell)) {
      const nx = { ...h, cells: h.cells.filter((c) => c !== cell) };
      hexRef.current = nx;
      setHex(nx);
      play('mark');
      buzz('light');
      return true;
    }
    if (h?.id === 'boltRain' && h.bolts?.has(cell)) {
      const b = new Map(h.bolts);
      const left = (b.get(cell) ?? 1) - 1;
      if (left <= 0) b.delete(cell); else b.set(cell, left);
      const nx = { ...h, bolts: b };
      hexRef.current = nx;
      setHex(nx);
      setShake({ cell, at: Date.now() });
      play('mark');
      buzz('light');
      return true;
    }
    return false;
  };
  const onDown = (cell: number) => {
    if (locked || sheet || solvedRef.current) return;
    if (tapMark(cell)) return;
    const cur = lineRef.current;
    const at = cur.indexOf(cell);
    if (at < 0) { if (rules.stopAt[cell]) blocked(cell); return; }
    if (guide?.drawOnly && at < cur.length - 1) { onBlocked?.(); return; }
    dragging.current = true;
    lastWrong.current = -1;
    if (at < cur.length - 1) commit(cur.slice(0, at + 1));
    play('step');
  };
  /** one step of the line's end to a neighbour cell b; false = blocked (stop walking) */
  const step = (b: number): boolean => {
    const cur = lineRef.current;
    const head = cur[cur.length - 1];
    if (cur.length > 1 && b === cur[cur.length - 2]) {
      if (guide?.drawOnly) { onBlocked?.(); return false; }
      commit(cur.slice(0, -1));
      onAction?.({ kind: 'draw' });
      return true;
    }
    const at = cur.indexOf(b);
    if (at >= 0) {
      if (guide?.drawOnly) { onBlocked?.(); return false; }
      commit(cur.slice(0, at + 1));
      return true;
    }
    const h = active() ? hexRef.current! : null;
    const d = dirOf(n, head, b);
    if (rules.wall[head * 4 + d]) { blocked(b, 'rtWall'); return false; }
    if (!canStep(rules, head, b)) { blocked(b, 'rtOneway'); return false; }
    if (h?.tape?.some(([c, s]) => (c === head && s === d) || (c === b && nb(n, b, s) === head))) { blocked(b, 'rtTape'); return false; }
    if (h?.row !== undefined && h.id === 'groundPound' && Math.floor(b / n) === h.row) { blocked(b, 'rtRow'); return false; }
    if (h?.id === 'freeze' && h.cells.includes(b)) { blocked(b, 'rtIce'); return false; }
    if (h?.id === 'underwater' && h.cells.includes(b)) { blocked(b, 'rtBubble'); return false; }
    if (h?.id === 'boltRain' && h.bolts?.has(b)) { blocked(b, 'rtBolt'); return false; }
    const s = rules.stopAt[b];
    const reached = reachedOf(rules, cur);
    if (s && s !== reached + 1) {
      // out of turn: blocked; a heart once per touch (a Pixel decoy costs nothing)
      const decoy = !!h?.decoy && h.cells.includes(b);
      if (lastWrong.current !== b) {
        lastWrong.current = b;
        setShake({ cell: b, at: Date.now() });
        if (decoy) { showToast(t('rtDecoy'), 1500); buzz('light'); }
        else if (freeMoves) { showToast(t('rtWrong'), 1300); buzz('light'); }
        else {
          mistakes.current += 1;
          heartsRef.current -= 1;
          setHearts(heartsRef.current);
          play('wrong');
          buzz('error');
          showToast(t('rtWrong'), 1300);
          cheers.bad();
          onAction?.({ kind: 'wrong' });
          if (heartsRef.current <= 0) { dragging.current = false; onOutOfHearts(); }
        }
      }
      return false;
    }
    if (s === K && cur.length !== N - 1) { if (lastWrong.current !== b) { lastWrong.current = b; blocked(b, 'rtLastFirst'); } return false; }
    lastWrong.current = -1;
    commit([...cur, b]);
    if (!s) play('step');
    onAction?.({ kind: 'draw' });
    return true;
  };
  const onMove = (cell: number) => {
    if (!dragging.current || locked || sheet || solvedRef.current) return;
    let target = cell;
    const cur = lineRef.current;
    const head = cur[cur.length - 1];
    // Vex: the drag goes the other way left / right (mirrored round the line's end)
    if (active('starryNight')) {
      const hx = head % n, y = Math.floor(cell / n), x = cell % n;
      const mx = Math.min(n - 1, Math.max(0, 2 * hx - x));
      target = y * n + mx;
    }
    // walk one cell at a time toward the finger (a quick finger can skip cells)
    for (let guard = 0; guard < 2 * n; guard++) {
      const c = lineRef.current;
      const hd = c[c.length - 1];
      if (hd === target) break;
      if (c.includes(target)) { step(target); break; }
      const dx = (target % n) - (hd % n), dy = Math.floor(target / n) - Math.floor(hd / n);
      const d = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
      const b = nb(n, hd, d);
      if (b < 0 || !step(b) || solvedRef.current) break;
    }
  };
  /** empty cells the line can never reach any more (walled in by the line, the walls and the board's edge) */
  const trappedCells = (cur: number[]) => {
    const used = new Set(cur);
    const head = cur[cur.length - 1];
    const seen = new Set<number>([head]);
    const q = [head];
    while (q.length) {
      const x = q.shift()!;
      for (let d = 0; d < 4; d++) {
        const o = nb(n, x, d);
        if (o < 0 || seen.has(o) || used.has(o) || rules.wall[x * 4 + d]) continue;
        seen.add(o);
        q.push(o);
      }
    }
    const out: number[] = [];
    for (let c = 0; c < N; c++) if (!used.has(c) && !seen.has(c)) out.push(c);
    return out;
  };
  /** cells you already paid a heart for: lifting again over the same trap costs nothing */
  const paidTrap = useRef(new Set<number>());
  const onUp = () => {
    const was = dragging.current;
    dragging.current = false;
    lastWrong.current = -1;
    if (!was || solvedRef.current) return;
    // lifting your finger with an empty cell cut off = a heart (Yazan 2026-12-03); the cells flash red
    const trapped = trappedCells(lineRef.current);
    paidTrap.current = new Set([...paidTrap.current].filter((c) => trapped.includes(c)));
    const fresh = trapped.filter((c) => !paidTrap.current.has(c));
    if (!fresh.length) return;
    trapped.forEach((c) => paidTrap.current.add(c));
    setScan(trapped);
    setTimeout(() => setScan((x) => (x.length && x.every((c) => trapped.includes(c)) ? [] : x)), SCAN_MS);
    setShake({ cell: fresh[0], at: Date.now() });
    showToast(t('rtTrapped'), 1500);
    cheers.bad();
    if (freeMoves || guide) { buzz('light'); return; }
    mistakes.current += 1;
    heartsRef.current -= 1;
    setHearts(heartsRef.current);
    play('wrong');
    buzz('error');
    onAction?.({ kind: 'wrong' });
    if (heartsRef.current <= 0) onOutOfHearts();
  };
  // a rival effect (or anything that locks the board) mid-drag: the line stays where it was
  useEffect(() => { if (locked || sheet) { dragging.current = false; lastWrong.current = -1; } }, [locked, sheet]);

  // ---------- helpers ----------
  /** your line cut back to the part that follows the answer */
  const goodLine = () => route.path.slice(0, Math.max(1, goodPrefix(route, lineRef.current)));
  const runHelper = (h: HelperId): boolean => {
    const cur = lineRef.current;
    if (h === 'reveal') {
      const good = goodLine();
      const r = reachedOf(rules, good);
      if (r >= K) { showToast(t('rtNothing')); return false; }
      const to = route.stops[r];
      const next = route.path.slice(0, to + 1);
      play('helper');
      flashCells(next.slice(good.length - 1));
      commit(next);
      return true;
    }
    if (h === 'fix') {
      const g = goodPrefix(route, cur);
      if (g >= cur.length) { showToast(t('rtFine')); return false; }
      const r = Math.max(1, reachedOf(rules, cur.slice(0, g)));
      const keep = route.path.slice(0, route.stops[r - 1] + 1);
      play('helper');
      flashCells(cur.slice(keep.length));
      commit(keep);
      return true;
    }
    // Scan: the part of your line that leaves the answer, and empty cells you have cut off
    const g = goodPrefix(route, cur);
    const wrong = cur.slice(g);
    const used = new Set(cur);
    const head = cur[cur.length - 1];
    const seen = new Set<number>([head]);
    const q = [head];
    while (q.length) {
      const x = q.shift()!;
      for (let d = 0; d < 4; d++) {
        const o = nb(n, x, d);
        if (o < 0 || seen.has(o) || used.has(o) || rules.wall[x * 4 + d]) continue;
        seen.add(o);
        q.push(o);
      }
    }
    const cut: number[] = [];
    for (let c = 0; c < N; c++) {
      if (used.has(c)) continue;
      if (!seen.has(c)) { cut.push(c); continue; }
      // a dead end (fewer than 2 ways in) that is not the last character
      let w = 0;
      for (let d = 0; d < 4; d++) { const o = nb(n, c, d); if (o >= 0 && (o === head || !used.has(o)) && !rules.wall[c * 4 + d]) w++; }
      if (w < (rules.stopAt[c] === K ? 1 : 2)) cut.push(c);
    }
    const all = [...wrong, ...cut];
    if (!all.length) { showToast(t('rtScanNone')); return false; }
    play('helper');
    setScan(all);
    setTimeout(() => setScan([]), SCAN_MS);
    return true;
  };
  const pressHelper = (h: HelperId) => {
    if (solvedRef.current || locked) return;
    buzz('light');
    if (!freeMoves && heartsRef.current <= 0) { onOutOfHearts(); return; }
    if (guide) {
      if (guide.helper !== h) { onBlocked?.(); return; }
      if (runHelper(h)) onAction?.({ kind: 'helper', helper: h });
      return;
    }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    if (runHelper(h)) { spendHelper(h); onAction?.({ kind: 'helper', helper: h }); }
  };

  // ---------- rival effects: the picture plays (board locked), then this game's own part stays a while ----------
  useEffect(() => {
    if (!boardFx || solvedRef.current) return;
    const until = now() + boardFx.ms * (1 + HEX_STAY);
    const { hex: h, keep } = startHex(boardFx.id, { route, rules, line: lineRef.current, faces, rand }, until);
    if (keep !== undefined && keep < lineRef.current.length) {
      setShake({ cell: lineRef.current[keep], at: Date.now() });
      flashCells(lineRef.current.slice(keep));
      commit(lineRef.current.slice(0, keep));
    }
    hexRef.current = h;
    setHex(h);
    if (hexTimer.current) clearTimeout(hexTimer.current);
    hexTimer.current = setTimeout(() => setHex((x) => (x === hexRef.current ? null : x)), until - now());
  }, [boardFx?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (hexTimer.current) clearTimeout(hexTimer.current); }, []);
  // Nimbus' wind: the line blows back a cell every 2 s while it blows
  useEffect(() => {
    if (!hex || hex.id !== 'snowDrift') return;
    const id = setInterval(() => {
      if (!active('snowDrift') || solvedRef.current) return;
      const cur = lineRef.current;
      if (cur.length <= 1) return;
      setShake({ cell: cur[cur.length - 1], at: Date.now() });
      commit(cur.slice(0, -1));
    }, WIND_MS);
    return () => clearInterval(id);
  }, [hex]); // eslint-disable-line react-hooks/exhaustive-deps
  // the board redraws when an effect's part runs out
  useEffect(() => {
    if (!hex) return;
    const id = setTimeout(() => setTick((x) => x + 1), Math.max(0, hex.until - now()) + 30);
    return () => clearTimeout(id);
  }, [hex]);

  // ---------- Co-op teammate: draws your next leg along the answer, free. The last 2 legs are always yours. ----------
  useEffect(() => {
    if (!assistTick || solvedRef.current) return;
    const good = goodLine();
    const r = reachedOf(rules, good);
    if (K - r <= 2) return;
    const next = route.path.slice(0, route.stops[r] + 1);
    play('helper');
    flashCells(next.slice(good.length - 1));
    commit(next);
  }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- what the board shows ----------
  const hexOn = hex && hex.until > now() ? hex : null;
  const fxId = boardFx?.id ?? null;
  const reached = reachedOf(rules, line);
  const marks: BoardMarks = {
    bubbles: hexOn?.id === 'underwater' ? hexOn.cells : undefined,
    bolts: hexOn?.id === 'boltRain' && hexOn.bolts ? [...hexOn.bolts.entries()] : undefined,
    ice: hexOn?.id === 'freeze' ? hexOn.cells : undefined,
    tape: hexOn?.id === 'cautionTape' ? hexOn.tape : undefined,
    closedRow: hexOn?.id === 'groundPound' ? hexOn.row : null,
    disco: hexOn?.id === 'disco' ? hexOn.cells : undefined,
    dark: hexOn?.id === 'blackout',
    decoy: hexOn?.id === 'pixelate' ? hexOn.decoy : null,
  };
  const hideRow = fxId === 'visorFog' || hexOn?.id === 'visorFog';
  const mirror = fxId === 'mindBlur' || hexOn?.id === 'mindBlur';

  // ---------- layout: face row, board, helpers ----------
  const rowH = 52 * k;
  const helpH = hideHelpers ? 0 : 70 * k;
  const gapV = 20 * k;
  const boardSize = Math.min(W - 12 * k, height - rowH - helpH - gapV * 2, 720);
  const stackH = rowH + helpH + boardSize + gapV * 2;
  const y0 = top + Math.max(0, (height - stackH) / 2.2);
  const rowW = Math.min(W - 16 * k, Math.max(boardSize, 330 * k));
  const arrowW = K > 11 ? 0 : 7 * k;
  const slot = Math.min(36 * k, (rowW - 26 * k - arrowW * (K - 1)) / K - 3 * k);
  const pad = boardPad(k);
  const T = (boardSize - pad * 2) / n;
  const lineAt = new Map(line.map((c, j) => [c, j]));
  const colorAt = (x: number, y: number) => {
    const cx = Math.floor((x - pad) / T), cy = Math.floor((y - pad) / T);
    if (cx < 0 || cy < 0 || cx >= n || cy >= n) return '#FFFFFF';
    const c = cy * n + cx;
    if (rules.stopAt[c]) return CHAR_COLOR[faces[rules.stopAt[c] - 1]];
    const j = lineAt.get(c);
    if (j === undefined) return '#F6EBD7';
    const r = reachedOf(rules, line.slice(0, j + 1));
    return lighten(CHAR_COLOR[faces[Math.min(r, K - 1)]], 0.3);
  };

  return (
    <>
      {/* face row: the order to visit; reached = colour, the next one = gold ring, Bibo's fog hides it */}
      <View style={{ position: 'absolute', top: y0, left: (W - rowW) / 2, width: rowW, height: rowH, borderRadius: rowH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
        {faces.map((f, j) => (
          <View key={`r${j}`} style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center' }}>
            {j && arrowW ? (
              <Svg width={arrowW} height={10 * k} viewBox="0 0 10 14" style={{ marginHorizontal: 1 * k }}>
                <Path d={isRTL ? 'M8 2 L3 7 L8 12' : 'M2 2 L7 7 L2 12'} stroke="#C9A982" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            ) : null}
            {hideRow ? (
              <View style={{ width: slot, height: slot, marginHorizontal: 1.5 * k, borderRadius: slot, backgroundColor: '#E8D3B6', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: slot * 0.5, lineHeight: slot * 0.62, color: '#B9A07F' }}>?</Text>
              </View>
            ) : j < reached ? (
              <Animated.View entering={appear()} style={{ width: slot, height: slot, marginHorizontal: 1.5 * k, borderRadius: slot, backgroundColor: lighten(CHAR_COLOR[f], 0.55), alignItems: 'center', justifyContent: 'center' }}>
                <Image source={CHAR_BY_ID[f].stamp} style={{ width: slot * 0.96, height: slot * 0.96 }} contentFit="contain" transition={0} />
              </Animated.View>
            ) : j === reached ? (
              <NextFace k={k} slot={slot} face={f} />
            ) : (
              <View style={{ width: slot, height: slot, marginHorizontal: 1.5 * k, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={CHAR_BY_ID[f].grey} style={{ width: slot * 0.92, height: slot * 0.92 }} contentFit="contain" transition={0} />
              </View>
            )}
          </View>
        ))}
      </View>

      {/* board */}
      <View style={{ position: 'absolute', top: y0 + rowH + gapV, left: (W - boardSize) / 2 }}>
        <BoardFx fx={boardFx ?? null} S={boardSize} radius={22 * k} grid={{ n, pad, tile: T, gap: 0 }} colorAt={colorAt}>
          <Board
            k={k}
            size={boardSize}
            rules={rules}
            faces={faces}
            line={line}
            reached={reached}
            marks={marks}
            rings={{ scan, flash, guide: guide?.ring }}
            wave={wave}
            shake={shake}
            mirror={mirror}
            locked={locked || !!sheet || solvedRef.current}
            onDown={onDown}
            onMove={onMove}
            onUp={onUp}
          />
          {hexOn?.id === 'featherStorm' ? <Feathers k={k} S={boardSize} half={hexOn.half ?? 'top'} /> : null}
          {hexOn?.id === 'starryNight' || hexOn?.id === 'snowDrift' ? <HexChip k={k} S={boardSize} char={hexOn.id === 'starryNight' ? 'vex' : 'nimbus'} text={t(hexOn.id === 'starryNight' ? 'rtMirrorOn' : 'rtWindOn')} font={heavyFont} isRTL={isRTL} lang={lang} /> : null}
        </BoardFx>
        <CheerPop cheer={cheers.cheer} k={k} top={boardSize * 0.4} />
        {toast ? (
          <Animated.View key={toast.id} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 8, top: -10 * k, alignSelf: 'center', maxWidth: boardSize - 16 * k, backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k }}>
            <Text numberOfLines={2} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.cream, textAlign: 'center' }}>{toast.text}</Text>
          </Animated.View>
        ) : null}
      </View>

      {/* helpers */}
      {hideHelpers ? null : (
        <View style={{ position: 'absolute', top: y0 + rowH + gapV * 2 + boardSize, left: 0, right: 0, height: helpH, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 24 * k }}>
          {ROUTE_HELPERS.map((h) => (
            <HelperButton key={h} k={k} h={h} count={wallet.helpers[h]} label={t(h)} isRTL={isRTL} onPress={() => pressHelper(h)} pulse={guide?.helper === h} dim={!!guide?.helper && guide.helper !== h} />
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
    </>
  );
}

/** the next character in the row: full colour with a gold ring that breathes */
function NextFace({ k, slot, face }: { k: number; slot: number; face: keyof typeof CHAR_COLOR }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1.06 + p.value * 0.08 }] }));
  return (
    <Animated.View style={[{ width: slot, height: slot, marginHorizontal: 1.5 * k, borderRadius: slot, backgroundColor: '#FFFFFF', borderWidth: Math.max(2, 3 * k), borderColor: '#FFB400', alignItems: 'center', justifyContent: 'center' }, st]}>
      <Image source={CHAR_BY_ID[face].grey} style={{ width: slot * 0.84, height: slot * 0.84 }} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

/** an effect you cannot see on the board (Vex's mirrored drag, Nimbus' wind): a chip with the rival's face says it is on */
function HexChip({ k, S, char, text, font, isRTL, lang }: { k: number; S: number; char: 'vex' | 'nimbus'; text: string; font: string; isRTL: boolean; lang: string }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withRepeat(withTiming(1, { duration: 600, easing: Easing.inOut(Easing.sin) }), -1, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: 0.8 + p.value * 0.2, transform: [{ translateX: (p.value - 0.5) * 6 * k }] }));
  return (
    <Animated.View entering={appear()} pointerEvents="none" style={[{ position: 'absolute', bottom: -16 * k, alignSelf: 'center', left: S * 0.12, right: S * 0.12, height: 34 * k, borderRadius: 17 * k, backgroundColor: char === 'vex' ? '#6B4A2A' : '#2E6F9E', flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 6 * k, borderWidth: 2 * k, borderColor: '#FFFFFF' }, st]}>
      <Image source={CHAR_BY_ID[char].stamp} style={{ width: 26 * k, height: 26 * k }} contentFit="contain" />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: font, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: '#FFFFFF' }}>{text}</Text>
    </Animated.View>
  );
}

/** Halo's feathers that stay: half the board under a soft drift of white feathers */
function Feathers({ k, S, half }: { k: number; S: number; half: 'top' | 'left' }) {
  const w = half === 'left' ? S / 2 : S;
  const h = half === 'top' ? S / 2 : S;
  const r = rng(7);
  return (
    <Animated.View entering={appear()} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, borderTopLeftRadius: 22 * k, borderTopRightRadius: half === 'top' ? 22 * k : 0, borderBottomLeftRadius: half === 'left' ? 22 * k : 0, backgroundColor: 'rgba(255,250,244,0.92)', overflow: 'hidden' }}>
      <Svg width={w} height={h}>
        {Array.from({ length: 22 }, (_, j) => {
          const x = r() * w, y = r() * h, s = (10 + r() * 14) * k, a = r() * 360;
          return <Path key={j} d={`M0 ${-s} C${s * 0.5} ${-s * 0.4} ${s * 0.4} ${s * 0.5} 0 ${s} C${-s * 0.4} ${s * 0.5} ${-s * 0.5} ${-s * 0.4} 0 ${-s}Z`} fill="#F1E6F7" stroke="#D9C7E8" strokeWidth={1.2} transform={`translate(${x} ${y}) rotate(${a})`} />;
        })}
      </Svg>
    </Animated.View>
  );
}
