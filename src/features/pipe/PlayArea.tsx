import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { PowerBanner, PowerButton } from '@/features/crystal/PlayArea';
import { HelperButton } from '@/features/game/helpers';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { useWallet, type HelperId } from '@/features/game/wallet';
import type { GamePlayProps } from '@/features/games/types';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { BoardFx, type EffectId } from '@/features/rivals/effects';
import { barSeconds } from '@/features/rivals/rival';
import { buzz, play } from '@/features/sound';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { Board, boardPad, type TileView } from './Board';
import { PIPE_FORMULA } from './formula';
import type { PipeLevel } from './levels';
import { isRight, isSolved, powerOf, rng, tapsToSolve } from './model';
import { wrongOrder } from './profile';
import { BANNER_MS, frontier, GHOST_S, HEX_STAY, MARK_S, METER_FULL, POWER_KEY, POWER_OF, runPower, startHex, wingsAt, type Hex } from './powers';

/** Power Grid's helpers (Yazan 2026-12-02): Reveal (turns 1 tile right), Undo (your last tap), Scan (wrong tiles flash). */
export const PIPE_HELPERS: HelperId[] = ['reveal', 'undo', 'scan'];
const SCAN_MS = 2000;
const WIND_MS = 2000;

export type PipePlayProps = GamePlayProps<PipeLevel> & {
  hideHelpers?: boolean;
  /** Tutorial guide: only this tile turns (it glows), only long-press on `lock`, only this helper, or only the power */
  guide?: { tap?: number; lock?: number; helper?: HelperId; power?: boolean } | null;
  onBlocked?: () => void;
  /** tutorial: taps are not counted and cost no hearts */
  freeMoves?: boolean;
  /** tutorial / demo: the power meter starts full; demo: whose power it is */
  meterFull?: boolean;
  powerChar?: CharId;
  /** tutorial: every tap, after it lands */
  onTurns?: (o: number[]) => void;
};

type SheetT = null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; then: () => void };
/** one tap of yours: the tile, which way (0 = Sprocket's rust only loosened), whether it was counted / cost a heart */
type Done = { i: number; dir: number; counted: boolean; charged: boolean };

/**
 * One Power Grid board in play: the pod row (each crew pod lights up when power reaches it) with the taps left, the
 * board, your power and the 3 helpers. The same in Free play, How to play and every rival mode.
 * Taps (Yazan 2026-12-02): the fewest taps + 25% are free, with 3 hearts; every tap after that costs a heart (also
 * the last one). Long-press locks a tile. Helpers, powers and the teammate's turns are not taps.
 */
export function PipePlayArea(props: PipePlayProps) {
  const { k, W, top, height, level, hearts, setHearts, onOutOfHearts, locked, boardFx, onSolved, onBusy, onAction, assistTick, hideHelpers, guide, onBlocked, freeMoves, meterFull, powerChar, mate, onTurns, noPower } = props;
  const { t, heavyFont, titleFont, isRTL, lang } = useI18n();
  const cheers = useCheer('pipe');
  const { wallet, spendHelper, addHelper } = useWallet();
  const you = useYou();
  const myChar = powerChar ?? you.char;
  const g = level.grid;
  const N = g.n * g.n;

  const [turns, setTurns] = useState<number[]>(() => [...level.start]);
  const turnsRef = useRef(turns);
  const oOf = (tr: number[]) => tr.map((x) => ((x % 4) + 4) % 4);
  const [locks, setLocks] = useState<Set<number>>(() => new Set());
  const locksRef = useRef(locks);
  locksRef.current = locks;
  const [sheet, setSheet] = useState<SheetT>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [banner, setBanner] = useState<{ id: number; char: CharId } | null>(null);
  const [hex, setHex] = useState<Hex | null>(null);
  const hexRef = useRef<Hex | null>(null);
  const hexTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  hexRef.current = hex;
  const [loose, setLoose] = useState<Set<number>>(() => new Set());
  const [popped, setPopped] = useState<Set<number>>(() => new Set());
  const [marks, setMarks] = useState<{ i: number; taps: number }[]>([]);
  const [ghost, setGhost] = useState<number[]>([]);
  const [scan, setScan] = useState<number[]>([]);
  // tiles a power / helper / teammate just turned right: a green ring for a moment, so you see what it did
  const [fixed, setFixed] = useState<number[]>([]);
  const [flash, setFlash] = useState<Record<number, number>>({});
  const [shake, setShake] = useState<Record<number, number>>({});
  const [wave, setWave] = useState<number | null>(null);
  const [aim, setAim] = useState(0);
  const [freeTaps, setFreeTaps] = useState(0);
  const freeTapsRef = useRef(0);
  freeTapsRef.current = freeTaps;
  const [freezeUntil, setFreezeUntil] = useState(0);
  const shield = useRef(false);
  const actionBusy = useRef(false);
  // the power meter: pods you light for the first time; a skin fills it faster (like the rival bar)
  const need = Math.max(3, Math.round((METER_FULL * barSeconds(PIPE_FORMULA, you)) / PIPE_FORMULA.bar.baseS));
  const [meter, setMeter] = useState(meterFull ? need : 0);
  const podsLit = useRef(new Set<number>());
  const solvedRef = useRef(false);
  const taps = useRef({ n: 0, extra: 0 });
  const [tapsUsed, setTapsUsed] = useState(0);
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const history = useRef<Done[]>([]);
  const helps = useRef(0);
  const rand = useMemo(() => rng(level.number * 977 + Date.now() % 1000), [level]);
  // tiles that start wrong: the pieces the chase counts (a tile turned right = place, turned wrong again = unplace)
  const pieces = useMemo(() => new Set(wrongOrder(level)), [level]);
  const rightNow = useRef(new Set<number>());
  const now = () => Date.now();
  const frozen = freezeUntil > now();

  useEffect(() => { onBusy?.(!!sheet || frozen); }, [sheet, frozen]); // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (text: string, ms = 1500) => {
    const id = Date.now() + Math.random();
    setToast({ id, text });
    setTimeout(() => setToast((x) => (x && x.id === id ? null : x)), ms);
  };
  const bump = (set: typeof setFlash, cells: number[]) => set((m) => { const n = { ...m }; for (const c of cells) n[c] = (n[c] ?? 0) + 1; return n; });
  const ctx = () => ({ g, o: oOf(turnsRef.current), locked: locksRef.current, rand });
  const active = (id?: EffectId) => { const h = hexRef.current; return !!h && h.until > now() && (!id || h.id === id); };

  /** every change of turns goes through here: pods lit, pieces counted, the win checked */
  const commit = (next: number[]) => {
    turnsRef.current = next;
    setTurns(next);
    const o = oOf(next);
    onTurns?.(o);
    const { on } = powerOf(g, o);
    let lit = 0;
    for (const p of level.pods) if (on[p] && !podsLit.current.has(p)) { podsLit.current.add(p); lit++; }
    if (lit) { setMeter((m) => Math.min(need, m + lit)); play('powerOn'); if (lit >= 2) cheers.big(lit >= 3 ? 1 : 0); cheers.good(lit); }
    for (const i of pieces) {
      const r = isRight(g, o, i);
      if (r && !rightNow.current.has(i)) { rightNow.current.add(i); onAction?.({ kind: 'place' }); }
      if (!r && rightNow.current.has(i)) { rightNow.current.delete(i); onAction?.({ kind: 'unplace' }); }
    }
    if (!solvedRef.current && isSolved(g, o)) {
      solvedRef.current = true;
      play('win');
      buzz('success');
      setHex(null);
      setLocks(new Set());
      setWave(Date.now());
      if (!freeMoves && taps.current.extra === 0) showToast(t('slPerfect'), 1400);
      setTimeout(() => onSolved({ mistakes: taps.current.extra }), 700);
    }
  };
  /** turns tiles to their solved look (helpers, powers, the teammate), one after another */
  const fixTiles = (cells: number[], stagger = 90, then?: () => void) => {
    const list = cells.filter((i) => g.kind[i] === 'pipe');
    if (!list.length) { then?.(); return; }
    list.forEach((i, j) => {
      setTimeout(() => {
        if (solvedRef.current) return;
        const tr = [...turnsRef.current];
        tr[i] += tapsToSolve(g, ((tr[i] % 4) + 4) % 4, i);
        setLocks((s) => { if (!s.has(i)) return s; const n = new Set(s); n.delete(i); return n; });
        bump(setFlash, [i]);
        setFixed((f) => [...f, i]);
        setTimeout(() => setFixed((f) => f.filter((x) => x !== i)), 1400);
        commit(tr);
        if (j === list.length - 1) then?.();
      }, j * stagger);
    });
  };

  // screenshot / video builds only: lets the driver play the board
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrPipe?: unknown }).__nrPipe = { level, tap: (i: number) => tap(i), long: (i: number) => longPress(i), helper: (h: HelperId) => { if (runHelper(h)) onAction?.({ kind: 'helper', helper: h }); }, power: () => pressPower(), fill: () => setMeter(need), next: () => frontier(ctx())[0], solveAll: (ms = 60) => fixTiles(frontier(ctx()), ms), solved: () => solvedRef.current, turns: () => oOf(turnsRef.current) };

  // ---------- tapping ----------
  const blockedTap = (i: number, key?: Parameters<typeof t>[0]) => { bump(setShake, [i]); buzz('light'); if (key) showToast(t(key), 1300); };
  const tap = (i: number) => {
    if (locked || sheet || solvedRef.current || actionBusy.current) return;
    if (aim > 0) { applyWings(i); return; }
    if (guide && guide.tap !== i) { onBlocked?.(); return; }
    if (g.kind[i] !== 'pipe') { blockedTap(i); return; }
    const h = hexRef.current && hexRef.current.until > now() ? hexRef.current : null;
    if (h?.row !== undefined && Math.floor(i / g.n) === h.row) { blockedTap(i, 'pgWall'); return; }
    if (locksRef.current.has(i)) { blockedTap(i, 'pgLocked'); return; }
    if (h && (h.id === 'freeze' || h.id === 'cautionTape') && h.cells.includes(i)) { blockedTap(i, h.id === 'freeze' ? 'pgIce' : 'pgTape'); return; }
    if (h && h.id === 'underwater' && h.cells.includes(i) && !popped.has(i)) {
      setPopped((s) => new Set(s).add(i));
      play('mark');
      buzz('light');
      return;
    }
    // a tap of yours: counted unless a power made it free
    let counted = !freeMoves;
    if (freeTapsRef.current > 0) { counted = false; setFreeTaps((x) => x - 1); }
    if (freezeUntil > now()) counted = false;
    let charged = false;
    if (counted) {
      taps.current.n += 1;
      setTapsUsed(taps.current.n);
      if (taps.current.n > level.free) { charged = true; taps.current.extra += 1; heartsRef.current -= 1; setHearts(heartsRef.current); }
    }
    // Sprocket's rust: the first tap only loosens the tile
    if (h && h.id === 'boltRain' && h.cells.includes(i) && !loose.has(i)) {
      setLoose((s) => new Set(s).add(i));
      bump(setShake, [i]);
      play('mark');
      buzz('light');
      history.current.push({ i, dir: 0, counted, charged });
      afterCharge(charged);
      return;
    }
    if (loose.has(i)) setLoose((s) => { const n = new Set(s); n.delete(i); return n; });
    const dir = h && h.id === 'starryNight' ? -1 : 1;
    const tr = [...turnsRef.current];
    tr[i] += dir;
    history.current.push({ i, dir, counted, charged });
    play('pipeClick');
    buzz('light');
    onAction?.({ kind: 'slide' });
    commit(tr);
    afterCharge(charged);
  };
  const afterCharge = (charged: boolean) => {
    if (!charged || solvedRef.current) return;
    play('wrong');
    buzz('error');
    cheers.bad();
    onAction?.({ kind: 'wrong' });
    if (heartsRef.current <= 0) onOutOfHearts();
  };
  const longPress = (i: number) => {
    if (locked || sheet || solvedRef.current || g.kind[i] !== 'pipe') return;
    if (guide && guide.lock !== i) { onBlocked?.(); return; }
    setLocks((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
    play('mark');
    buzz('medium');
    if (guide) onAction?.({ kind: 'x' });
  };

  // ---------- helpers ----------
  const runHelper = (h: HelperId): boolean => {
    if (h === 'reveal') {
      const next = frontier(ctx())[0];
      if (next === undefined) { showToast(t('pgNothing')); return false; }
      play('helper');
      fixTiles([next]);
      return true;
    }
    if (h === 'undo') {
      const last = history.current[history.current.length - 1];
      if (!last) { showToast(t('pgNoUndo')); return false; }
      history.current.pop();
      if (last.counted) {
        taps.current.n = Math.max(0, taps.current.n - 1);
        setTapsUsed(taps.current.n);
        if (last.charged) { taps.current.extra = Math.max(0, taps.current.extra - 1); heartsRef.current += 1; setHearts(heartsRef.current); }
      }
      play('helper');
      if (last.dir === 0) { setLoose((s) => { const n = new Set(s); n.delete(last.i); return n; }); return true; }
      const tr = [...turnsRef.current];
      tr[last.i] -= last.dir;
      commit(tr);
      return true;
    }
    // Scan: every wrong tile flashes red for 2 s
    const o = oOf(turnsRef.current);
    const w = g.sol.map((_, i) => i).filter((i) => !isRight(g, o, i));
    if (!w.length) return false;
    play('helper');
    setScan(w);
    setTimeout(() => setScan([]), SCAN_MS);
    return true;
  };
  const pressHelper = (h: HelperId) => {
    if (solvedRef.current || locked || actionBusy.current) return;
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

  // ---------- your power ----------
  const pressPower = () => {
    if (guide && !guide.power) { onBlocked?.(); return; }
    if (solvedRef.current || locked || actionBusy.current || aim) return;
    if (boardFx || active()) { showToast(t('pgPowerWait'), 1500); return; }
    if (meter < need) { showToast(t('pgPowerFill'), 1500); return; }
    setMeter(0);
    firePowerOf(myChar, () => onAction?.({ kind: 'helper' }));
  };
  const firePowerOf = (char: CharId, after?: () => void) => {
    actionBusy.current = true;
    setBanner({ id: Date.now(), char });
    play('helper');
    buzz('medium');
    setTimeout(() => {
      setBanner(null);
      after?.();
      const res = runPower(POWER_OF[char], ctx(), level.pods);
      const done = () => { actionBusy.current = false; };
      if (res.marks) { setMarks(res.marks); setTimeout(() => setMarks([]), MARK_S * 1000); }
      if (res.ghost) { setGhost(res.ghost); setTimeout(() => setGhost([]), GHOST_S * 1000); }
      if (res.shield) { shield.current = true; showToast(t('pgShieldOn'), 1500); }
      if (res.freeTaps) { setFreeTaps((x) => x + res.freeTaps!); showToast(t('pgFreeTaps'), 1500); }
      if (res.freezeS) { const until = now() + res.freezeS * 1000; setFreezeUntil(until); setTimeout(() => setFreezeUntil(0), res.freezeS * 1000); showToast(t('pgTimeStop'), 1500); }
      if (res.aim) { setAim(res.aim); showToast(t('pgAimWings'), 1800); }
      fixTiles(res.fix, 80, done);
      if (!res.fix.length) done();
    }, BANNER_MS);
  };
  const applyWings = (i: number) => {
    const cells = wingsAt(ctx(), i);
    setAim((a) => a - 1);
    play('helper');
    buzz('medium');
    bump(setFlash, [i]);
    fixTiles(cells, 60);
  };

  // ---------- rival effects: the picture plays (board locked), then this game's own part stays a while ----------
  useEffect(() => {
    if (!boardFx || solvedRef.current) return;
    if (shield.current) { shield.current = false; showToast(t('pgShieldUsed'), 1600); return; }
    const until = now() + boardFx.ms * (1 + HEX_STAY);
    const { hex: h, spin } = startHex(boardFx.id, ctx(), until);
    setPopped(new Set());
    setLoose(new Set());
    setHex(h);
    if (boardFx.id === 'clawSlash' && locksRef.current.size) { bump(setFlash, [...locksRef.current]); setLocks(new Set()); }
    if (spin.length) {
      const tr = [...turnsRef.current];
      for (const i of spin) tr[i] += boardFx.id === 'static' ? 1 + Math.floor(rand() * 2) : 1;
      bump(setShake, spin);
      commit(tr);
    }
    // the effect's own part ends on its own clock (not when the picture ends)
    if (hexTimer.current) clearTimeout(hexTimer.current);
    hexTimer.current = setTimeout(() => setHex((x) => (x === h ? null : x)), until - now());
  }, [boardFx?.at]);
  useEffect(() => () => { if (hexTimer.current) clearTimeout(hexTimer.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Nimbus' wind: one tile spins every 2 s while it blows
  useEffect(() => {
    if (!hex || hex.id !== 'snowDrift') return;
    const id = setInterval(() => {
      if (!active('snowDrift') || solvedRef.current) return;
      const c = ctx();
      const pool = g.sol.map((_, i) => i).filter((i) => g.kind[i] === 'pipe' && i !== g.src && !c.locked.has(i) && isRight(g, c.o, i));
      if (!pool.length) return;
      const i = pool[Math.floor(rand() * pool.length)];
      const tr = [...turnsRef.current];
      tr[i] += 1;
      bump(setShake, [i]);
      commit(tr);
    }, WIND_MS);
    return () => clearInterval(id);
  }, [hex]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Co-op teammate: one tile right, free; every 3rd time its power. The last tiles are always yours. ----------
  useEffect(() => {
    if (!assistTick || solvedRef.current || actionBusy.current) return;
    const fr = frontier(ctx());
    if (fr.length <= 3) return;
    helps.current += 1;
    if (mate && helps.current % 3 === 0) { firePowerOf(mate); return; }
    play('helper');
    fixTiles([fr[0]]);
  }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- what each tile shows ----------
  const o = oOf(turns);
  const { on, bv, bh } = powerOf(g, o);
  const hexOn = hex && hex.until > now() ? hex : null;
  const fxId = boardFx?.id ?? null;
  const noGlow = fxId === 'visorFog' || hexOn?.id === 'visorFog';
  const fake = hexOn?.id === 'pixelate' ? new Set(hexOn.cells) : null;
  const waveFrom = (i: number) => {
    if (wave === null) return -1;
    const x = i % g.n, y = Math.floor(i / g.n), sx = g.src % g.n, sy = Math.floor(g.src / g.n);
    return (Math.abs(x - sx) + Math.abs(y - sy)) * 45;
  };
  const guideTile = guide?.tap ?? guide?.lock;
  const tiles: TileView[] = [];
  for (let i = 0; i < N; i++) {
    const podAt = level.pods.indexOf(i);
    const lit = noGlow ? false : !!on[i] || !!fake?.has(i);
    const mark = marks.find((m) => m.i === i);
    tiles.push({
      kind: g.kind[i],
      mask: g.sol[i],
      turns: turns[i],
      on: lit,
      bv: !noGlow && !!bv[i],
      bh: !noGlow && !!bh[i],
      core: i === g.src,
      pod: podAt >= 0 ? level.faces[podAt] : null,
      locked: locks.has(i),
      rust: hexOn?.id === 'boltRain' && hexOn.cells.includes(i),
      tape: hexOn?.id === 'cautionTape' && hexOn.cells.includes(i),
      ice: hexOn?.id === 'freeze' && hexOn.cells.includes(i),
      bubble: hexOn?.id === 'underwater' && hexOn.cells.includes(i) && !popped.has(i),
      ring: guideTile === i ? 'guide' : mark ? 'hint' : scan.includes(i) ? 'scan' : fixed.includes(i) ? 'fixed' : null,
      hintTaps: mark?.taps,
      ghost: ghost.includes(i),
      wave: waveFrom(i),
      flash: flash[i] ?? 0,
      shake: shake[i] ?? 0,
    });
  }

  // ---------- layout: pod row + taps, board, power + helpers ----------
  const rowH = 52 * k;
  const helpH = hideHelpers ? 0 : 70 * k;
  const gapV = 18 * k;
  const boardSize = Math.min(W - 12 * k, height - rowH - helpH - gapV * 2, 720);
  const stackH = rowH + helpH + boardSize + gapV * 2;
  const y0 = top + Math.max(0, (height - stackH) / 2.4);
  const chipW = freeMoves ? 0 : 64 * k;
  const rowW = Math.min(W - 16 * k, boardSize + 6 * k);
  const pods = level.pods.length;
  const slot = Math.min(36 * k, (rowW - chipW - 28 * k) / pods - 4 * k);
  const left = Math.max(0, level.free - tapsUsed);
  const pad = boardPad(k);
  const T = (boardSize - pad * 2) / g.n;
  const colorAt = (x: number, y: number) => {
    const cx = Math.floor((x - pad) / T), cy = Math.floor((y - pad) / T);
    if (cx < 0 || cy < 0 || cx >= g.n || cy >= g.n) return '#FFFFFF';
    return on[cy * g.n + cx] ? '#FFB400' : '#E6D5B8';
  };
  const mirror = fxId === 'mindBlur' || hexOn?.id === 'mindBlur';

  return (
    <>
      {/* pod row: each crew pod's face lights up when power reaches it; the taps left on the end */}
      <View style={{ position: 'absolute', top: y0, left: (W - rowW) / 2, width: rowW, height: rowH, borderRadius: rowH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 10 * k, boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
        <View style={{ flex: 1, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 4 * k }}>
          {level.pods.map((p, j) =>
            on[p] && !noGlow ? (
              <Animated.View key={`f${j}`} entering={appear()} style={{ width: slot, height: slot, borderRadius: slot, backgroundColor: '#FFE7A8', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 0px ${2 * k}px #FFFFFF, 0px 0px ${8 * k}px #FFB400` }}>
                <Image source={FACES[level.faces[j]]} style={{ width: slot * 0.92, height: slot * 0.92 }} contentFit="contain" transition={0} />
              </Animated.View>
            ) : (
              <View key={`d${j}`} style={{ width: slot * 0.82, height: slot * 0.82, marginHorizontal: slot * 0.09, borderRadius: slot, backgroundColor: '#E8D3B6' }} />
            ),
          )}
        </View>
        {freeMoves ? null : (
          <View style={{ height: 42 * k, minWidth: 58 * k, borderRadius: 21 * k, backgroundColor: frozen || freeTaps ? '#2E8FC9' : left > 0 ? C.brownDark : '#B8333C', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 * k }}>
            <Text style={{ fontFamily: heavyFont, fontSize: (lang === 'ar' ? 10 : 9.5) * k, lineHeight: (lang === 'ar' ? 15 : 11) * k, color: '#FFE9B8', opacity: 0.85 }}>{t('pgTaps')}</Text>
            <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, lineHeight: 23 * k, color: '#FFE9B8' }}>{freeTaps ? `+${freeTaps}` : left}</Text>
          </View>
        )}
      </View>

      {/* board */}
      <View style={{ position: 'absolute', top: y0 + rowH + gapV, left: (W - boardSize) / 2 }}>
        <BoardFx fx={boardFx ?? null} S={boardSize} radius={22 * k} grid={{ n: g.n, pad: pad, tile: T, gap: 0 }} colorAt={colorAt}>
          <View style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}>
            <Board k={k} size={boardSize} n={g.n} wrap={g.wrap} tiles={tiles} wallRow={hexOn?.row ?? null} onTap={tap} onLong={longPress} />
          </View>
          {hexOn?.id === 'blackout' ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: boardSize, height: boardSize, borderRadius: 22 * k, backgroundColor: 'rgba(10,8,30,0.62)' }} /> : null}
          {hexOn?.id === 'featherStorm' ? <Feathers k={k} S={boardSize} half={hexOn.half ?? 'top'} /> : null}
          {banner ? <PowerBanner key={banner.id} k={k} size={boardSize} char={banner.char} name={`${CHAR_BY_ID[banner.char].name[lang]}: ${t(POWER_KEY[POWER_OF[banner.char]])}`} font={titleFont} isRTL={isRTL} /> : null}
        </BoardFx>
        <CheerPop cheer={cheers.cheer} k={k} top={boardSize * 0.4} />
        {toast ? (
          <Animated.View key={toast.id} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 8, top: -8 * k, alignSelf: 'center', maxWidth: boardSize - 16 * k, backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k }}>
            <Text numberOfLines={2} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.cream, textAlign: 'center' }}>{toast.text}</Text>
          </Animated.View>
        ) : null}
      </View>

      {/* your power + helpers */}
      {hideHelpers ? null : (
        <View style={{ position: 'absolute', top: y0 + rowH + gapV * 2 + boardSize, left: 0, right: 0, height: helpH, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 20 * k }}>
          {noPower ? null : <PowerButton k={k} char={myChar} fill={need ? meter / need : 0} label={t(POWER_KEY[POWER_OF[myChar]])} onPress={pressPower} pulse={!!guide?.power || aim > 0} dim={!!guide && !guide.power} />}
          {PIPE_HELPERS.map((h) => (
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
    </>
  );
}

/** Halo's feathers that stay: half the board under a soft drift of white feathers */
function Feathers({ k, S, half }: { k: number; S: number; half: 'top' | 'left' }) {
  const w = half === 'left' ? S / 2 : S;
  const h = half === 'top' ? S / 2 : S;
  const r = rng(7);
  return (
    <Animated.View entering={appear()} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, borderTopLeftRadius: 22 * k, borderTopRightRadius: half === 'top' ? 22 * k : 0, borderBottomLeftRadius: half === 'left' ? 22 * k : 0, backgroundColor: 'rgba(255,250,244,0.9)', overflow: 'hidden' }}>
      <Svg width={w} height={h}>
        {Array.from({ length: 22 }, (_, j) => {
          const x = r() * w, y = r() * h, s = (10 + r() * 14) * k, a = r() * 360;
          return <Path key={j} d={`M0 ${-s} C${s * 0.5} ${-s * 0.4} ${s * 0.4} ${s * 0.5} 0 ${s} C${-s * 0.4} ${s * 0.5} ${-s * 0.5} ${-s * 0.4} 0 ${-s}Z`} fill="#F1E6F7" stroke="#D9C7E8" strokeWidth={1.2} transform={`translate(${x} ${y}) rotate(${a})`} />;
        })}
      </Svg>
    </Animated.View>
  );
}
