import { Image } from 'expo-image';
import { useEdgeGuard } from '@/lib/edgeGuard';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { FACES } from '@/features/characters/faces';
import { HelperButton } from '@/features/game/helpers';
import { RowGlow, StampPop } from '@/features/game/StampPop';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { useWallet, type HelperId } from '@/features/game/wallet';
import type { GamePlayProps } from '@/features/games/types';
import { CheerPop, useCheer } from '@/features/games/cheers';
import { BoardFx } from '@/features/rivals/effects';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { Board, boardPad, layoutTubes, WINDOW, type PourAnim } from './Board';
import { CAP, type FuelLevel, type Pour } from './levels';
import { FUEL_TIPS, fuelTipsOf } from './tips';
import { NewThingBanner, useNewThings } from '@/features/games/NewThing';
import { canPour, freePours, fullColours, hiddenAfter, isFrozen, isFull, isSolved, maskTubes, pour, pourAmount, runCount, solveFrom, topOf, type Tubes } from './model';
import { useTimers } from '@/features/game/timers';

/** Fuel Up's helpers (Yazan 2026-12-02). */
export const FUEL_HELPERS: HelperId[] = ['reveal', 'undo', 'extra'];
/** one pour on screen */
/** screenshot builds: ?pour=8 plays pours 8 times slower (to see one) */
const POUR_MS = 950 * (process.env.EXPO_PUBLIC_SHOTS === '1' && typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('pour')) || 1 : 1);

export type FuelPlayProps = GamePlayProps<FuelLevel> & {
  hideHelpers?: boolean;
  /** Tutorial guide: only the pour from -> to works (both glow), or only `helper` works (free, its button pulses). */
  guide?: { pour?: Pour; helper?: HelperId } | null;
  onBlocked?: () => void;
  /** tutorial: the board after every pour */
  onTubes?: (t: Tubes) => void;
  /** tutorial: pours are not counted and cost no hearts */
  freeMoves?: boolean;
};

type HelperSheet = null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; then: () => void } | { kind: 'stuck' };
/** one pour in the undo list; `mine` = the player's own pour (Reveal and the teammate's pours are not undone) */
/** a pour done: the board before it, whose it was, whether it cost a heart, and where on the made solution it was (-1 = off it) */
type Done = { before: Tubes; mine: boolean; charged: boolean; path: number };

/**
 * One Fuel Up board in play: the face row (a face lights up when its colour fills a capsule), the capsules and the
 * 3 helpers. Used by free play, How to play and every rival mode, so the rules and controls are the same everywhere.
 * Pours (Yazan 2026-12-02, every mode): the made solution + 25% pours are free, with 3 hearts; every pour after that
 * costs a heart (also the one that finishes the board). Helpers and the teammate's pours are not counted.
 */
export function FuelPlayArea({ k, W, top, height, level, hearts, setHearts, onOutOfHearts, locked, boardFx, onSolved, onBusy, onAction, assistTick, hideHelpers, guide, onBlocked, onTubes, freeMoves }: FuelPlayProps) {
  const timers = useTimers([level]);
  const { t, heavyFont, isRTL, lang } = useI18n();
  const cheers = useCheer('fuel');
  const { wallet, spendHelper, addHelper } = useWallet();
  const { n } = level;
  const [tubes, setTubes] = useState<Tubes>(level.tubes);
  const [selected, setSelected] = useState<number | null>(null);
  const [anim, setAnim] = useState<PourAnim | null>(null);
  const [shake, setShake] = useState<{ i: number; at: number } | null>(null);
  const [sheet, setSheet] = useState<HelperSheet>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const tubesRef = useRef(tubes);
  tubesRef.current = tubes;
  const animRef = useRef<PourAnim | null>(null);
  const history = useRef<Done[]>([]);
  // the made solution, while the player follows it (Reveal then needs no search)
  const onPath = useRef(0);
  // the way being followed: the made solution, or the solver's way after a shuffle
  const solRef = useRef<Pour[]>(level.sol);
  const extraUsed = useRef(false);
  const solvedRef = useRef(false);
  const moves = useRef({ n: 0, extra: 0 });
  const free = freePours(level.best);
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const pending = useRef<{ mine: boolean; charged: boolean } | null>(null);
  // Free play's new things (Yazan 2026-12-13): hidden lower layers, a frozen capsule until any capsule is full
  const frozen = level.frozen ?? -1;
  const freshHidden = (ts: Tubes) => ts.map((tb) => tb.length - (topOf(tb)?.k ?? 0));
  const [hidden, setHidden] = useState<number[] | null>(() => (level.hidden ? freshHidden(level.tubes) : null));
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;
  const shown = anim ? anim.after : tubes;
  const doneColours = fullColours(shown);
  const solved = solvedRef.current;

  // first-time tips for the new things (hidden fuel, the frozen rocket)
  const tips = useNewThings('fuel', !!guide);
  useEffect(() => { const id = setTimeout(() => tips.show(fuelTipsOf(level)), 500); return () => clearTimeout(id); }, [level]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onBusy?.(!!sheet); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  // screenshot builds only: lets the shot script play the board
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrFuel?: unknown }).__nrFuel = { level, tubes: () => tubesRef.current, tap: (i: number) => tap(i), pour: (a: number, b: number) => startPour(a, b, { mine: true }), stuck: () => setSheet({ kind: 'stuck' }) };

  const showToast = (text: string, ms = 1600) => {
    const id = Date.now();
    setToast({ id, text });
    timers.after(() => setToast((tt) => (tt && tt.id === id ? null : tt)), ms);
  };

  /**
   * Every finished pour goes through here: colours joined are counted (place = a colour joined onto the same colour,
   * unplace = a colour split), the win is checked.
   */
  const commit = (next: Tubes) => {
    const was = runCount(tubesRef.current);
    // the frozen rocket thaws the first time any capsule is full (Yazan 2026-12-14 sounds)
    if (isFrozen(tubesRef.current, frozen, frozen) && !isFrozen(next, frozen, frozen)) play('iceMelt');
    tubesRef.current = next;
    setTubes(next);
    if (hiddenRef.current) {
      const h = hiddenAfter(next, hiddenRef.current);
      if (h.some((x, i) => x < (hiddenRef.current?.[i] ?? 0))) play('fuelReveal');
      hiddenRef.current = h;
      setHidden(h);
    }
    onTubes?.(next);
    const now = runCount(next);
    for (let i = now; i < was; i++) onAction?.({ kind: 'place' });
    for (let i = was; i < now; i++) onAction?.({ kind: 'unplace' });
    if (isSolved(next) && !solvedRef.current) {
      solvedRef.current = true;
      play('levelDone');
      buzz('success');
      if (!freeMoves && moves.current.extra === 0) showToast(t('slPerfect'), 1400);
      onSolved({ mistakes: moves.current.extra });
    }
  };

  /** Starts a pour (the board shows it, then it lands). */
  const startPour = (a: number, b: number, who: { mine: boolean }) => {
    const ts = tubesRef.current;
    const m = pourAmount(ts, a, b, frozen);
    if (!m || animRef.current || solvedRef.current) return false;
    // the made solution: still on it?
    const step = solRef.current[onPath.current];
    const path = onPath.current;
    // the extra capsule sits after the others, so the made solution still works with it there
    if (onPath.current >= 0 && step && step[0] === a && step[1] === b) onPath.current += 1;
    else onPath.current = -1;
    let charged = false;
    if (who.mine && !freeMoves) {
      const mv = moves.current;
      mv.n += 1;
      if (mv.n > free) { charged = true; mv.extra += 1; heartsRef.current -= 1; setHearts(heartsRef.current); }
    }
    history.current.push({ before: ts, mine: who.mine, charged, path });
    const after = pour(ts, a, b);
    const c = ts[a][ts[a].length - 1];
    const an: PourAnim = { a, b, m, c, before: ts, after, at: Date.now(), ms: POUR_MS };
    animRef.current = an;
    pending.current = { mine: who.mine, charged };
    setSelected(null);
    setAnim(an);
    play('tap');
    buzz('light');
    return true;
  };
  const onAnimEnd = () => {
    const an = animRef.current;
    if (!an) return;
    animRef.current = null;
    setAnim(null);
    const q = queued.current;
    queued.current = null;
    if (q !== null) timers.after(() => tapRef.current(q), 50); // after the new board has drawn (tap reads its state)
    const fills = isFull(an.after[an.b]) && !isFull(an.before[an.b]);
    if (fills) { play('pour'); play('lineDone', 0.6); buzz('medium'); cheers.good(); }
    commit(an.after);
    const pend = pending.current;
    pending.current = null;
    if (pend?.charged && !solvedRef.current) {
      play('wrong');
      buzz('error');
      cheers.bad();
      onAction?.({ kind: 'wrong' });
      if (heartsRef.current <= 0) { onOutOfHearts(); return; }
    }
    // no pour left and not solved: never leave the player frozen (Undo one pour or start over)
    if (!solvedRef.current && !canPour(tubesRef.current, frozen) && !guide) setSheet({ kind: 'stuck' });
  };

  // a heart back (ad) on a board with no pour left: offer Undo / Restart then
  useEffect(() => {
    if (hearts > 0 && !sheet && !animRef.current && !solvedRef.current && !guide && !canPour(tubesRef.current, frozen)) setSheet({ kind: 'stuck' });
  }, [hearts]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- tapping ----------
  // a tap made while a pour is still running is kept (only the last one) and played when the pour ends, instead of being
  // lost (Yazan 2026-12-13: some taps needed a second tap)
  const queued = useRef<number | null>(null);
  const tapRef = useRef<(i: number) => void>(() => {});
  const tap = (i: number) => {
    if (animRef.current && !locked && !sheet && !solvedRef.current) { queued.current = i; return; }
    if (locked || sheet || solvedRef.current || animRef.current) return;
    const ts = tubesRef.current;
    // the frozen capsule says no until a capsule is full
    if (isFrozen(ts, i, frozen)) { setShake({ i, at: Date.now() }); buzz('light'); play('woodKnock'); showToast(t('fuFrozen'), 1800); return; }
    if (selected === null) {
      if (!ts[i].length || isFull(ts[i])) { buzz('light'); return; }
      if (guide?.pour && guide.pour[0] !== i) { onBlocked?.(); return; }
      if (guide?.helper) { onBlocked?.(); return; }
      setSelected(i);
      play('tap');
      buzz('light');
      return;
    }
    if (selected === i) { setSelected(null); return; }
    if (guide?.pour && guide.pour[1] !== i) { onBlocked?.(); return; }
    if (!pourAmount(ts, selected, i, frozen)) {
      // no: the capsule shakes; tapping another fuelled capsule picks that one instead
      setShake({ i, at: Date.now() });
      buzz('light');
      if (ts[i].length && !isFull(ts[i]) && !guide) setSelected(i);
      return;
    }
    if (startPour(selected, i, { mine: true })) onAction?.({ kind: 'slide' });
  };
  // a rival effect (or anything that locks the board): the picked capsule goes back down
  tapRef.current = tap;
  useEffect(() => { if (locked || sheet) setSelected(null); }, [locked, sheet]);
  useEffect(() => { if (locked || sheet) queued.current = null; }, [locked, sheet]);

  // ---------- helpers ----------
  /** The next good pour from here: the made solution while you follow it, else a quick search. */
  const nextPour = (): Pour | null => {
    const ts = tubesRef.current;
    if (onPath.current >= 0) {
      const st = solRef.current[onPath.current];
      if (st && pourAmount(ts, st[0], st[1], frozen)) return st;
    }
    const path = solveFrom(ts, n, 60000, frozen);
    return path && path.length ? path[0] : null;
  };
  /** Runs a helper; false when it has nothing to do (then it is not used up). */
  const runHelper = (h: HelperId): boolean => {
    if (h === 'reveal') {
      const pr = nextPour();
      if (!pr) {
        // no way found from here: back to the last board on the made solution (a way is known there), free
        const h = history.current;
        let i = h.length - 1;
        while (i >= 0 && h[i].path < 0) i--;
        if (i < 0) { showToast(t('fuNoWay'), 2200); return false; }
        const back = h[i];
        history.current = h.slice(0, i);
        onPath.current = back.path;
        play('helper');
        setSelected(null);
        showToast(t('fuRewind'), 2200);
        commit(back.before);
        return true;
      }
      play('helper');
      startPour(pr[0], pr[1], { mine: false });
      return true;
    }
    if (h === 'undo') {
      const last = history.current[history.current.length - 1];
      if (!last || !last.mine) { showToast(t('fuNoUndo')); return false; }
      history.current.pop();
      // the pour is taken back: it is not counted, and a heart it cost comes back
      const mv = moves.current;
      mv.n = Math.max(0, mv.n - 1);
      if (last.charged) { mv.extra = Math.max(0, mv.extra - 1); heartsRef.current += 1; setHearts(heartsRef.current); }
      onPath.current = last.path;
      play('helper');
      setSelected(null);
      commit(last.before);
      return true;
    }
    // Extra capsule: one more empty capsule, once per board
    if (extraUsed.current) { showToast(t('fuExtraUsed')); return false; }
    extraUsed.current = true;
    play('helper');
    const next = [...tubesRef.current, []];
    history.current = history.current.map((d) => ({ ...d, before: [...d.before, []] }));
    tubesRef.current = next;
    setTubes(next);
    if (hiddenRef.current) { const h = [...hiddenRef.current, 0]; hiddenRef.current = h; setHidden(h); }
    return true;
  };

  /** Stuck: start the board over (pours already made still count; an extra capsule stays). */
  const stuckRestart = () => {
    setSheet(null);
    const start = extraUsed.current ? [...level.tubes, []] : level.tubes;
    history.current = [];
    solRef.current = level.sol;
    onPath.current = 0;
    play('helper');
    setSelected(null);
    commit(start);
    onAction?.({ kind: 'restart' });
  };
  /**
   * Stuck > Shuffle colours (with an ad, Yazan 2026-12-02): the layers of the unfinished capsules are mixed into a new
   * order that has pours and a way to finish (checked by the solver before it is shown; full capsules stay). Pours made
   * still count; Reveal and the teammate follow the new way. The board no longer teaches your speed.
   */
  const shuffle = () => {
    const ts = tubesRef.current;
    const keep = ts.map((t) => isFull(t) || !t.length);
    const open = ts.map((t, i) => (keep[i] ? -1 : t.length)).filter((x) => x >= 0);
    const pool = ts.filter((_, i) => !keep[i]).flat();
    for (let tries = 0; tries < 40; tries++) {
      const p = [...pool];
      for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      let at = 0;
      let o = 0;
      const next = ts.map((t, i) => {
        if (keep[i]) return t;
        const len = open[o++];
        const out = p.slice(at, at + len);
        at += len;
        return out;
      });
      if (!canPour(next, frozen) || isSolved(next)) continue;
      const way = solveFrom(next, n, 30000, frozen);
      if (!way) continue;
      history.current = [];
      // mixed again: what was seen is new, only the tops show
      if (hiddenRef.current) { const h = freshHidden(next); hiddenRef.current = h; setHidden(h); }
      solRef.current = way;
      onPath.current = 0;
      play('helper');
      setSelected(null);
      commit(next);
      onAction?.({ kind: 'restart' });
      return;
    }
    // nothing found (very rare): start over instead
    stuckRestart();
  };

  // teammate help (Co-op): one good pour, free. It never fills the last two capsules for you.
  useEffect(() => {
    if (!assistTick || solvedRef.current || animRef.current) return;
    if (fullColours(tubesRef.current).length >= n - 2) return;
    const pr = nextPour();
    if (!pr) return;
    play('helper');
    startPour(pr[0], pr[1], { mine: false });
  }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const pressHelper = (h: HelperId) => {
    if (solved || locked || animRef.current) return;
    buzz('light');
    // Yazan 2026-12-02: out of moves and hearts, nothing but an ad heart helps (no Undo, no helpers)
    if (!freeMoves && heartsRef.current <= 0) { onOutOfHearts(); return; }
    if (guide) {
      if (guide.helper !== h) { onBlocked?.(); return; }
      if (runHelper(h)) onAction?.({ kind: 'helper', helper: h });
      return;
    }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    if (runHelper(h)) { spendHelper(h); onAction?.({ kind: 'helper', helper: h }); }
  };

  // ---------- layout (same frame as the other games: face row, board, helpers) ----------
  const rowH = 52 * k;
  const helpH = hideHelpers ? 0 : 66 * k;
  const gapV = 20 * k;
  const boardSize = Math.min(W - 12 * k, height - rowH - helpH - gapV * 2, 720);
  const edge = useEdgeGuard();
  const stackH = rowH + helpH + boardSize + gapV * 2;
  const y0 = top + Math.max(0, (height - stackH) / 2.4);
  const rowW = Math.min(boardSize, 360 * k + n * 4 * k);
  const slot = Math.min(36 * k, (rowW - 24 * k) / n - 5 * k);
  const pad = boardPad(k);
  // Pixel effect: the colour under a point of the board (white frame, capsule hull, window, fuel, background)
  const colorAt = (x: number, y: number) => {
    if (x < pad || y < pad || x > boardSize - pad || y > boardSize - pad) return '#FFFFFF';
    const slots = layoutTubes(boardSize, shown.length, k);
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (x < s.x || x > s.x + s.w || y < s.y || y > s.y + s.h) continue;
      const wx = s.x + s.w * 0.1, ww = s.w * 0.8, wy = s.y + s.w * 0.3, wh = s.h - s.w * 0.6;
      if (x < wx || x > wx + ww || y < wy || y > wy + wh) return '#F7EEE0';
      const L = (wh * 0.92) / CAP;
      const layer = Math.floor((wy + wh - y) / L);
      const c = shown[i][layer];
      return c === undefined ? WINDOW : level.colors[c];
    }
    return '#F6EBD9';
  };
  const glowTubes = guide?.pour ? (selected === null ? [guide.pour[0]] : [guide.pour[1]]) : [];
  const helperSet = FUEL_HELPERS;

  return (
    <>
      {/* face row: a face lights up (in its colour) when its colour fills a capsule */}
      <View style={{ position: 'absolute', top: y0, left: (W - rowW) / 2, width: rowW, height: rowH, borderRadius: rowH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 5 * k, boxShadow: `0px ${3 * k}px 0px ${C.shadow}` }}>
        {level.faces.map((f, j) =>
          doneColours.includes(j) && !anim ? (
            <StampPop key={`f${j}`} size={slot} delay={250} sparks={4} ring>
              <View style={{ width: slot, height: slot, borderRadius: slot, backgroundColor: level.colors[j], alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 0px ${2 * k}px #FFFFFF, 0px 0px ${8 * k}px ${level.colors[j]}` }}>
                <Image source={FACES[f]} style={{ width: slot * 0.92, height: slot * 0.92 }} contentFit="contain" transition={0} />
              </View>
            </StampPop>
          ) : (
            <View key={`d${j}`} style={{ width: slot * 0.82, height: slot * 0.82, marginHorizontal: slot * 0.09, borderRadius: slot, backgroundColor: '#E8D3B6' }} />
          ),
        )}
        {level.faces.length && doneColours.length >= level.faces.length && !anim ? <RowGlow key={`g${level.number}`} radius={rowH / 2} delay={500} /> : null}
      </View>

      {/* board */}
      <View ref={edge.ref} onLayout={edge.onLayout} style={{ position: 'absolute', top: y0 + rowH + gapV, left: (W - boardSize) / 2 }}>
        <BoardFx fx={boardFx ?? null} S={boardSize} radius={22 * k} grid={{ n: 6, pad, tile: (boardSize - pad * 2) / 6, gap: 0 }} colorAt={colorAt}>
          <Board
            k={k}
            size={boardSize}
            level={level}
            tubes={maskTubes(tubes, hidden, n)}
            selected={selected}
            anim={anim && hidden ? { ...anim, before: maskTubes(anim.before, hidden, n), after: maskTubes(anim.after, hiddenAfter(anim.after, hidden), n) } : anim}
            mystery={hidden ? n : -1}
            frozen={isFrozen(tubes, frozen, frozen) ? frozen : -1}
            onAnimEnd={onAnimEnd}
            glow={glowTubes}
            shake={shake}
            locked={locked || !!sheet || solved}
            onTap={tap}
          />
        </BoardFx>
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
          {helperSet.map((h) => (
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
      {sheet?.kind === 'stuck' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('fuStuck')}</SheetTitle>
          <BigButton k={k} tone="yellow" label={t('fuShuffle')} icon={<AdBadge k={k} />} onPress={() => setSheet({ kind: 'ad', then: () => { setSheet(null); shuffle(); } })} />
          <BigButton k={k} tone="cream" label={t('undo')} onPress={() => { setSheet(null); pressHelper('undo'); }} />
          <BigButton k={k} tone="cream" label={t('restart')} onPress={stuckRestart} />
        </Sheet>
      ) : null}
      {sheet?.kind === 'ad' ? <AdBreak k={k} onDone={(ok) => (ok ? sheet.then() : setSheet(null))} /> : null}
      <NewThingBanner k={k} tips={tips} things={FUEL_TIPS} />
    </>
  );
}
