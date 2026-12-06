import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { HelperButton } from '@/features/game/helpers';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { useWallet, type HelperId } from '@/features/game/wallet';
import { CheerPop, useCheer } from '@/features/games/cheers';
import type { GamePlayProps } from '@/features/games/types';
import { barSeconds } from '@/features/rivals/rival';
import { buzz, play, type SoundName } from '@/features/sound';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { bestMove } from './bot';
import { boardPad, CountBadge, CrystalBoard, GoalIcon } from './Board';
import { Engine, type Out } from './engine';
import { CRYSTAL_FORMULA } from './formula';
import { frameOf, type CrystalLevel } from './levels';
import { BANNER_S, firePower, METER_FULL, POWER_OF, type PowerId } from './powers';
import { Board, newResult, T, type Result, type Sp } from './rules';
import { SPR } from './sprites';

/** Crystal Rush's helpers (Yazan 2026-12-02). */
export const CRYSTAL_HELPERS: HelperId[] = ['hammer', 'swap', 'rocket'];
const STREAK_KEY = 'nr.crystal.streak';
/** first-time tips already shown (frozen crystals, goo, countdown meteors, wormholes) */
const TIPS_KEY = 'nr.crystal.tips.v1';
type Tip = 'ice' | 'goo' | 'count' | 'worm';
const TIP: Record<Tip, { spr: string; title: StringKey; line: StringKey }> = {
  ice: { spr: 'g4-f0', title: 'crTipIce', line: 'crTipIceLine' },
  goo: { spr: 'goo', title: 'crTipGoo', line: 'crTipGooLine' },
  count: { spr: 'count', title: 'crTipCount', line: 'crTipCountLine' },
  worm: { spr: 'worm-in', title: 'crTipWorm', line: 'crTipWormLine' },
};
/** the new things on this board, in the order they first open */
function tipsOf(b: Board): Tip[] {
  const out: Tip[] = [];
  if (b.cells.some((x) => x.ice)) out.push('ice');
  if (b.cells.some((x) => x.goo)) out.push('goo');
  if (b.spec.counts) out.push('count');
  if (b.worms.length) out.push('worm');
  return out;
}
/** Free play finale: points for each move left (Yazan 2026-12-02: unused moves fire rockets for a bonus) */
export const FINALE_PTS = 40;

export type CrystalPlayProps = GamePlayProps<CrystalLevel> & {
  hideHelpers?: boolean;
  /** Tutorial guide: only this swap works (both cells glow), or only this cell can be tapped, or only the power */
  guide?: { swap?: [number, number]; tap?: number; power?: boolean; helper?: HelperId } | null;
  onBlocked?: () => void;
  /** tutorial: every action's result once it has played */
  onResult?: (r: Result, board: Board) => void;
  /** tutorial: moves are not counted and cost no hearts */
  freeMoves?: boolean;
  /** tutorial / demo: the power meter starts full */
  meterFull?: boolean;
  /** demo: whose power the meter fires (default: your main character's) */
  powerChar?: CharId;
  /** Co-op: the teammate (every 3rd help is its power) */
  mate?: CharId;
};

type Aim = null | { h: HelperId; first?: number; paid?: boolean };
type SheetT = null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; then: () => void } | { kind: 'tip'; tip: Tip; then: Tip[] };

/** power names, per power */
export const POWER_KEY: Record<PowerId, StringKey> = {
  scan: 'pwScan', zap: 'pwZap', bubbles: 'pwBubbles', repaint: 'pwRepaint', gear: 'pwGear', toolbox: 'pwToolbox', slam: 'pwSlam', gravity: 'pwGravity', gust: 'pwGust',
  claw: 'pwClaw', mind: 'pwMind', disco: 'pwDisco', freeze: 'pwFreeze', decree: 'pwDecree', feathers: 'pwFeathers',
};

/**
 * One Crystal Rush board in play: the goal pill (goals + moves left), the board, your power and the 3 helpers. Used by
 * Free play, How to play and every rival mode, so the rules and controls are the same everywhere.
 * Moves (Yazan 2026-12-02): each board has free moves; every move after them costs a heart (also the one that
 * finishes the board). A swap that slides back, a power, a helper and the teammate's swaps are not moves.
 */
export function CrystalPlayArea(props: CrystalPlayProps) {
  const { k, W, top, height, level, hearts, setHearts, onOutOfHearts, locked, paused, boardFx, onSolved, onBusy, onAction, assistTick, hideHelpers, guide, onBlocked, onResult, freeMoves, meterFull, powerChar, mate, noPower } = props;
  const { t, heavyFont, titleFont, isRTL, lang } = useI18n();
  const { wallet, spendHelper, addHelper } = useWallet();
  const you = useYou();
  const myChar = powerChar ?? you.char;
  const power = POWER_OF[myChar];
  const engine = useMemo(() => {
    const b = new Board(level.spec);
    return new Engine(b, 40);
  }, [level]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = engine.board;
  const [left, setLeft] = useState<number[]>(() => [...b.left]);
  const [used, setUsed] = useState(0);
  const usedRef = useRef(0);
  const extra = useRef(0);
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const [sel, setSel] = useState<number | null>(null);
  const [aim, setAim] = useState<Aim>(null);
  const [sheet, setSheet] = useState<SheetT>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const cheers = useCheer('crystal');
  const [banner, setBanner] = useState<{ id: number; char: CharId; power: PowerId } | null>(null);
  // the power meter: crystals your own swaps pop; a skin fills it faster (like the rival bar)
  const need = Math.round((METER_FULL * barSeconds(CRYSTAL_FORMULA, you)) / CRYSTAL_FORMULA.bar.baseS);
  const [meter, setMeter] = useState(meterFull ? need : 0);
  const solvedRef = useRef(false);
  const finale = useRef(false);
  const actionBusy = useRef(false);
  const pendingCheck = useRef<number | null>(null);
  const helps = useRef(0);
  const moves = level.moves;
  const movesLeft = Math.max(0, moves - used);

  useEffect(() => { onBusy?.(!!sheet); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  // screenshot / video builds only: lets the driver play the board
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrCrystal?: unknown }).__nrCrystal = { engine, swipe: (a: number, c: number) => swipe(a, c), tap: (i: number) => tapCell(i), power: () => pressPower(), helper: (h: HelperId) => pressHelper(h), fill: () => setMeter(need), best: () => bestMove(b), idle: () => !engine.busy() && !actionBusy.current && !banner && !finale.current, solved: () => solvedRef.current };

  const showToast = (text: string, ms = 1500) => {
    const id = Date.now() + Math.random();
    setToast({ id, text });
    setTimeout(() => setToast((x) => (x && x.id === id ? null : x)), ms);
  };

  // ---------- the engine's news ----------
  const onEvents = (ev: Out[]) => {
    let snd: SoundName | null = null;
    for (const e of ev) {
      if (e.type === 'goal') {
        setLeft((l) => { const n = [...l]; n[e.gi] = Math.max(0, e.left); return n; });
        if (!finale.current) onAction?.({ kind: 'place' });
        snd = snd ?? 'matchPop';
      } else if (e.type === 'sound') snd = e.name as SoundName;
      else if (e.type === 'cheer') {
        cheers.big(e.n >= 5 ? 2 : e.n >= 3 ? 1 : 0);
        snd = 'matchPop';
      }
    }
    if (snd) play(snd === 'place' ? 'matchPop' : snd);
  };

  /** plays an action's result and runs what follows when the board is still again */
  const run = (res: Result, opts: { mine?: boolean; then?: () => void } = {}) => {
    if (!res.ok && !res.events.length) return;
    actionBusy.current = true;
    const end = engine.play(res);
    if (opts.mine && res.popped) setMeter((m) => Math.min(need, m + res.popped));
    if (res.events.some((e) => e.type === 'pop' && e.sp)) buzz('medium');
    const ms = Math.max(0, (end - engine.now) * 1000) + 30;
    if (pendingCheck.current) clearTimeout(pendingCheck.current);
    // engine time stops while paused: wait on the engine, not the wall clock
    const wait = () => {
      if (engine.busy()) { pendingCheck.current = setTimeout(wait, 60) as unknown as number; return; }
      actionBusy.current = false;
      onResult?.(res, b);
      opts.then?.();
      if (res.lost && !b.done()) countHit();
      settle();
    };
    pendingCheck.current = setTimeout(wait, ms) as unknown as number;
  };
  useEffect(() => () => { if (pendingCheck.current) clearTimeout(pendingCheck.current); }, []);

  /** after an action: won? out of moves and hearts? */
  const settle = () => {
    if (solvedRef.current) return;
    if (b.done()) {
      solvedRef.current = true;
      setSel(null);
      setAim(null);
      // Free play finale: the moves left fire rockets for points
      const leftMoves = Math.max(0, moves - usedRef.current);
      if (level.free && !freeMoves && leftMoves > 0) { runFinale(leftMoves); return; }
      win(0);
      return;
    }
    if (!freeMoves && heartsRef.current <= 0 && usedRef.current >= moves) outOfHearts();
  };
  const win = (bonus: number) => {
    play('win');
    buzz('success');
    if (!freeMoves && extra.current === 0) showToast(t('slPerfect'), 1400);
    if (level.free && !freeMoves) setStreak((s) => s + 1);
    onSolved({ mistakes: extra.current, bonus });
  };
  const runFinale = (n: number) => {
    finale.current = true;
    showToast(t('crFinale'), 1600);
    let i = 0;
    const step = () => {
      const batch = Math.min(3, n - i);
      if (batch <= 0) { win(n * FINALE_PTS); return; }
      i += batch;
      const res = finaleStep(b, batch);
      if (!res) { win(n * FINALE_PTS); return; }
      setUsed((u) => u + batch);
      run(res, { then: step });
    };
    setTimeout(step, 500);
  };

  // ---------- win streak gift (Free play): 1 win = Rocket, 2 = + Meteor, 3+ = + Drone; a loss resets it ----------
  const [streak, setStreakState] = useState(0);
  const streakRef = useRef(0);
  const setStreak = (f: (s: number) => number) => {
    streakRef.current = f(streakRef.current);
    setStreakState(streakRef.current);
    AsyncStorage.setItem(STREAK_KEY, String(streakRef.current)).catch(() => {});
  };
  useEffect(() => {
    if (!level.free || freeMoves) return;
    let gone = false;
    AsyncStorage.getItem(STREAK_KEY).then((v) => {
      if (gone) return;
      const s = Number(v) || 0;
      streakRef.current = s;
      setStreakState(s);
      if (!s) return;
      const sps: Sp[] = s >= 3 ? ['rh', 'meteor', 'drone'] : s === 2 ? ['rv', 'meteor'] : ['rh'];
      setTimeout(() => { if (!gone) { showToast(t('crGift'), 1600); run(giftResult(b, sps)); } }, 700);
    }).catch(() => {});
    return () => { gone = true; };
  }, [level]); // eslint-disable-line react-hooks/exhaustive-deps
  // out of hearts (the shell shows its sheet): the streak is lost
  const outOfHearts = () => { if (level.free && !freeMoves) setStreak(() => 0); onOutOfHearts(); };
  void streak;

  /** a countdown meteor reached 0: it costs a heart (none left: the out-of-hearts sheet) */
  const countHit = () => {
    if (freeMoves || solvedRef.current) return;
    if (heartsRef.current <= 0) { outOfHearts(); return; }
    heartsRef.current -= 1;
    setHearts(heartsRef.current);
    extra.current += 1;
    play('wrong');
    buzz('error');
    showToast(t('crCountHit'), 1500);
    if (heartsRef.current <= 0 && usedRef.current >= moves) outOfHearts();
  };

  // ---------- first-time tips: each new thing is explained once, the first board it is on ----------
  useEffect(() => {
    if (guide) return;
    const here = tipsOf(b);
    if (!here.length) return;
    let gone = false;
    AsyncStorage.getItem(TIPS_KEY).then((v) => {
      if (gone) return;
      let seen: string[] = [];
      try { seen = JSON.parse(v ?? '[]'); } catch { seen = []; }
      const todo = here.filter((x) => !seen.includes(x));
      if (!todo.length) return;
      AsyncStorage.setItem(TIPS_KEY, JSON.stringify([...seen, ...todo])).catch(() => {});
      setTimeout(() => { if (!gone) setSheet({ kind: 'tip', tip: todo[0], then: todo.slice(1) }); }, 600);
    }).catch(() => {});
    return () => { gone = true; };
  }, [level]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextTip = (rest: Tip[]) => setSheet(rest.length ? { kind: 'tip', tip: rest[0], then: rest.slice(1) } : null);

  // ---------- moves ----------
  const canAct = () => !locked && !sheet && !solvedRef.current && !actionBusy.current && !engine.busy() && !banner;
  /** counts one move; true when the move can go ahead */
  const takeMove = () => {
    if (freeMoves) return true;
    if (usedRef.current >= moves) {
      if (heartsRef.current <= 0) { outOfHearts(); return false; }
      heartsRef.current -= 1;
      setHearts(heartsRef.current);
      extra.current += 1;
      play('wrong');
      buzz('error');
      onAction?.({ kind: 'wrong' });
    }
    usedRef.current += 1;
    setUsed(usedRef.current);
    return true;
  };
  const doMove = (a: number, c: number) => {
    if (a !== c && !b.swapWorks(a, c)) {
      // no line: the two slide there and back, no move counted
      run(b.swap(a, c));
      buzz('light');
      return;
    }
    if (!takeMove()) return;
    onAction?.({ kind: 'slide' });
    run(b.act(a, c), { mine: true });
  };

  const swipe = (a: number, c: number) => {
    if (!canAct()) return;
    if (aim) { tapCell(a); return; }
    if (guide && !(guide.swap && ((guide.swap[0] === a && guide.swap[1] === c) || (guide.swap[0] === c && guide.swap[1] === a)))) { onBlocked?.(); return; }
    setSel(null);
    if (!b.canSwapCells(a, c)) return;
    doMove(a, c);
  };
  const tapCell = (i: number) => {
    if (!canAct()) return;
    const p = b.cells[i].p;
    // a helper aiming
    if (aim) { applyHelper(aim, i); return; }
    if (guide) {
      if (guide.tap === i) { setSel(null); doMove(i, i); return; }
      if (guide.swap && (guide.swap[0] === i || guide.swap[1] === i)) {
        if (sel !== null && sel !== i && ((guide.swap[0] === sel && guide.swap[1] === i) || (guide.swap[1] === sel && guide.swap[0] === i))) { setSel(null); doMove(sel, i); return; }
        setSel(i);
        return;
      }
      onBlocked?.();
      return;
    }
    if (sel === null) {
      if (!p) return;
      setSel(i);
      play('tap');
      return;
    }
    if (sel === i) {
      // a second tap on a special fires it (a move, as in the originals)
      setSel(null);
      if (p?.sp) doMove(i, i);
      return;
    }
    if (b.canSwapCells(sel, i)) { const a = sel; setSel(null); doMove(a, i); return; }
    setSel(p ? i : null);
  };
  useEffect(() => { if (locked || sheet) { setSel(null); } }, [locked, sheet]);

  // ---------- helpers ----------
  const pressHelper = (h: HelperId) => {
    if (solvedRef.current || locked || actionBusy.current || engine.busy()) return;
    buzz('light');
    if (aim?.h === h) { setAim(null); return; }
    if (!freeMoves && heartsRef.current <= 0 && usedRef.current >= moves) { outOfHearts(); return; }
    if (guide) { if (guide.helper !== h) { onBlocked?.(); return; } setAim({ h, paid: true }); showToast(t(h === 'swap' ? 'crAimSwap' : 'crAim'), 1800); return; }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    setSel(null);
    setAim({ h });
    showToast(t(h === 'swap' ? 'crAimSwap' : 'crAim'), 1800);
  };
  /** a helper used on a cell */
  const applyHelper = (a: NonNullable<Aim>, i: number) => {
    let res: Result | null = null;
    if (a.h === 'hammer') res = b.smash(i);
    else if (a.h === 'rocket') res = b.rocketAt(i);
    else if (a.h === 'swap') {
      if (a.first === undefined) { if (!b.cells[i].p) return; setAim({ ...a, first: i }); setSel(i); return; }
      if (a.first === i) { setAim({ h: a.h, paid: a.paid }); setSel(null); return; }
      res = b.freeSwap(a.first, i);
    }
    if (!res?.ok) { buzz('light'); return; }
    setAim(null);
    setSel(null);
    if (!a.paid) spendHelper(a.h);
    play('helper');
    onAction?.({ kind: 'helper', helper: a.h });
    run(res);
  };

  // ---------- your power ----------
  const pressPower = () => {
    if (guide && !guide.power) { onBlocked?.(); return; }
    if (!canAct()) return;
    if (meter < need) { showToast(t('crPowerFill'), 1500); return; }
    setMeter(0);
    firePowerOf(myChar, () => onAction?.({ kind: 'helper' }));
  };
  const firePowerOf = (char: CharId, after?: () => void) => {
    const id = POWER_OF[char];
    actionBusy.current = true;
    setSel(null);
    setAim(null);
    setBanner({ id: Date.now(), char, power: id });
    play('helper');
    buzz('medium');
    setTimeout(() => {
      setBanner(null);
      after?.();
      run(firePower(b, id));
    }, BANNER_S * 1000);
  };

  // teammate help (Co-op): one good swap, free; every 3rd time its power
  useEffect(() => {
    if (!assistTick || solvedRef.current || actionBusy.current || engine.busy()) return;
    helps.current += 1;
    if (mate && helps.current % 3 === 0) { firePowerOf(mate); return; }
    const m = bestMove(b);
    if (!m) return;
    play('helper');
    run(b.act(m[0], m[1]));
  }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- layout: goal pill, board, power + helpers ----------
  const pillH = 58 * k;
  const helpH = hideHelpers ? 0 : 70 * k;
  const gapV = 14 * k;
  const boardSize = Math.min(W - 12 * k, height - pillH - helpH - gapV * 2, 640);
  const stackH = pillH + helpH + boardSize + gapV * 2;
  const y0 = top + Math.max(0, (height - stackH) / 2.4);
  const pillW = Math.min(W - 24 * k, boardSize + 6 * k);
  const glow = useMemo(() => {
    if (sel !== null) return [sel];
    if (guide?.swap) return [...guide.swap];
    if (guide?.tap !== undefined) return [guide.tap];
    return [];
  }, [sel, guide]);
  const running = !paused;
  // goal crystals fly to their icon in the pill (board coordinates: the cells' top-left corner is 0,0)
  const bx = (W - boardSize) / 2 + boardPad(k), by = y0 + pillH + gapV + boardPad(k);
  const pillX = (W - pillW) / 2;
  engine.goalPos = (gi) => [(isRTL ? pillX + pillW - 30 * k - gi * 75 * k : pillX + 30 * k + gi * 75 * k) - bx, y0 + pillH / 2 - by];

  return (
    <>
      {/* goal pill: each goal with what is left, then the moves */}
      <View style={{ position: 'absolute', top: y0, left: (W - pillW) / 2, width: pillW, height: pillH, borderRadius: pillH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 14 * k, gap: 12 * k, boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
        {b.goals.map((g, gi) => (
          <View key={gi} style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 3 * k }}>
            <GoalIcon kind={g.kind} c={g.c} size={32 * k} />
            {left[gi] > 0 ? (
              <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 19 * k, lineHeight: 26 * k, color: C.brownDark }}>{left[gi]}</Text>
            ) : (
              <Animated.View entering={appear()}>
                <Svg width={20 * k} height={20 * k} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={11} fill="#3FA65A" /><Path d="M6.5 12.5l3.5 3.5 7.5-8" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              </Animated.View>
            )}
          </View>
        ))}
        <View style={{ flex: 1 }} />
        {freeMoves ? null : (
          <View style={{ height: 42 * k, minWidth: 62 * k, borderRadius: 21 * k, backgroundColor: movesLeft > 0 ? C.brownDark : '#B8333C', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 * k }}>
            <Text style={{ fontFamily: heavyFont, fontSize: (lang === 'ar' ? 10 : 9.5) * k, lineHeight: (lang === 'ar' ? 15 : 11) * k, color: '#FFE9B8', opacity: 0.85 }}>{t('crMoves')}</Text>
            <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, lineHeight: 23 * k, color: '#FFE9B8' }}>{movesLeft}</Text>
          </View>
        )}
      </View>

      {/* board */}
      <View style={{ position: 'absolute', top: y0 + pillH + gapV, left: (W - boardSize) / 2 }}>
        <CrystalBoard engine={engine} k={k} size={boardSize} running={running} fx={boardFx} glow={glow} onSwipe={swipe} onTap={tapCell} onEvents={onEvents} frame={frameOf(level)}>
          {banner ? <PowerBanner key={banner.id} k={k} size={boardSize} char={banner.char} name={`${CHAR_BY_ID[banner.char].name[lang]}: ${t(POWER_KEY[banner.power])}`} font={titleFont} isRTL={isRTL} /> : null}
          <CheerPop cheer={cheers.cheer} k={k} top={boardSize * 0.4} />
        </CrystalBoard>
        {toast ? (
          <Animated.View key={toast.id} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 8, top: -8 * k, alignSelf: 'center', maxWidth: boardSize - 16 * k, backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k }}>
            <Text numberOfLines={2} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.cream, textAlign: 'center' }}>{toast.text}</Text>
          </Animated.View>
        ) : null}
      </View>

      {/* your power + helpers */}
      {hideHelpers ? null : (
        <View style={{ position: 'absolute', top: y0 + pillH + gapV * 2 + boardSize, left: 0, right: 0, height: helpH, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 20 * k }}>
          {noPower ? null : <PowerButton k={k} char={myChar} fill={need ? meter / need : 0} label={t(POWER_KEY[power])} onPress={pressPower} pulse={!!guide?.power} dim={!!guide && !guide.power} />}
          {CRYSTAL_HELPERS.map((h) => (
            <View key={h} style={{ borderRadius: 20 * k, boxShadow: aim?.h === h ? `0px 0px 0px ${3 * k}px #F6B73C, 0px 0px ${12 * k}px rgba(246,183,60,0.8)` : undefined }}>
              <HelperButton k={k} h={h} count={wallet.helpers[h]} label={t(h)} isRTL={isRTL} onPress={() => pressHelper(h)} pulse={guide?.helper === h} dim={!!guide && guide.helper !== h} />
            </View>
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
              setSheet({ kind: 'ad', then: () => { setSheet(null); addHelper(h, 1); setAim({ h }); showToast(t(h === 'swap' ? 'crAimSwap' : 'crAim'), 1800); } });
            }}
          />
          <BigButton k={k} tone="cream" label={t('close')} onPress={() => setSheet(null)} />
        </Sheet>
      ) : null}
      {sheet?.kind === 'tip' ? (
        <Sheet k={k} onClose={() => nextTip(sheet.then)}>
          <SheetTitle k={k}>{t(TIP[sheet.tip].title)}</SheetTitle>
          <View style={{ width: 104 * k, height: 104 * k, alignSelf: 'center' }}>
            <Image source={SPR[TIP[sheet.tip].spr]} style={{ width: 104 * k, height: 104 * k }} contentFit="contain" />
            {sheet.tip === 'ice' ? <Image source={SPR['ice0']} style={{ position: 'absolute', width: 104 * k, height: 104 * k }} contentFit="contain" /> : null}
            {sheet.tip === 'count' ? <CountBadge n={5} size={104 * k} /> : null}
          </View>
          <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: (lang === 'ar' ? 28 : 22) * k, color: C.brownDark, textAlign: 'center', marginHorizontal: 8 * k }}>{t(TIP[sheet.tip].line)}</Text>
          <BigButton k={k} tone="yellow" label={t('ok')} onPress={() => nextTip(sheet.then)} />
        </Sheet>
      ) : null}
      {sheet?.kind === 'ad' ? <AdBreak k={k} onDone={(ok) => (ok ? sheet.then() : setSheet(null))} /> : null}
    </>
  );
}

/** your character's face; the meter fills it from the bottom, full = it glows and pulses */
export function PowerButton({ k, char, fill, label, onPress, pulse, dim }: { k: number; char: CharId; fill: number; label: string; onPress: () => void; pulse?: boolean; dim?: boolean }) {
  const size = 58 * k;
  const full = fill >= 1;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = full || pulse ? withRepeat(withSequence(withTiming(1, { duration: 520 }), withTiming(0, { duration: 520 })), -1) : withTiming(0, { duration: 150 });
  }, [full, pulse]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 0.07 }] }));
  const fh = useSharedValue(fill);
  useEffect(() => { fh.value = withTiming(Math.min(1, fill), { duration: 350 }); }, [fill]); // eslint-disable-line react-hooks/exhaustive-deps
  const bar = useAnimatedStyle(() => ({ height: (size - 8 * k) * fh.value }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ opacity: dim ? 0.4 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', borderWidth: 3 * k, borderColor: full ? '#F6B73C' : '#E8D3B6', boxShadow: full ? `0px 0px ${14 * k}px rgba(246,183,60,0.9)` : `0px ${3 * k}px ${10 * k}px ${C.shadow}` }, st]}>
        <View style={{ position: 'absolute', left: 1 * k, right: 1 * k, bottom: 1 * k, top: 1 * k, borderRadius: size, overflow: 'hidden', justifyContent: 'flex-end' }}>
          <Animated.View style={[{ width: '100%', backgroundColor: full ? '#FFD86B' : '#FFE7B0' }, bar]} />
        </View>
        <Image source={FACES[char]} style={{ width: size * 0.78, height: size * 0.78 }} contentFit="contain" transition={0} />
      </Animated.View>
    </Pressable>
  );
}

/** the power's banner: your face and the power's name sweep across the board */
export function PowerBanner({ k, size, char, name, font, isRTL }: { k: number; size: number; char: CharId; name: string; font: string; isRTL: boolean }) {
  return (
    <Animated.View entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: size * 0.36, left: 0, width: size, height: 74 * k, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 * k, backgroundColor: 'rgba(58,30,16,0.9)', borderRadius: 37 * k, paddingHorizontal: 18 * k, height: 70 * k, borderWidth: 3 * k, borderColor: '#F6B73C' }}>
        <Image source={FACES[char]} style={{ width: 56 * k, height: 56 * k }} contentFit="contain" transition={0} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: font, fontSize: 22 * k, lineHeight: 32 * k, color: '#FFE9B8' }}>{name}</Text>
      </View>
    </Animated.View>
  );
}

/** Free play finale: `n` crystals become rockets and fire */
function finaleStep(b: Board, n: number): Result | null {
  const pool: number[] = [];
  for (let i = 0; i < b.cells.length; i++) { const p = b.cells[i].p; if (p && p.kind === 'gem' && !p.sp && b.open(i) && !b.locked(i)) pool.push(i); }
  if (!pool.length) return null;
  const res = newResult();
  res.ok = true;
  const cells: number[] = [];
  for (let j = 0; j < n && pool.length; j++) cells.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  cells.forEach((i, j) => {
    const p = b.cells[i].p!;
    p.sp = (i + j) % 2 ? 'rv' : 'rh';
    res.events.push({ t: j * 0.08, type: 'morph', id: p.id, cell: i, sp: p.sp, c: p.c });
  });
  res.events.push({ t: 0, type: 'sound', name: 'helper' });
  const t0 = 0.35 + n * 0.08;
  b.run(res, t0, (w) => cells.forEach((i) => w.hit(i, t0, false)));
  return res;
}
/** Free play win streak gift: some crystals turn into specials at the start */
function giftResult(b: Board, sps: Sp[]): Result {
  const res = newResult();
  res.ok = true;
  const pool: number[] = [];
  for (let i = 0; i < b.cells.length; i++) { const p = b.cells[i].p; if (p && p.kind === 'gem' && !p.sp && b.open(i) && !b.locked(i)) pool.push(i); }
  sps.forEach((sp, j) => {
    if (!pool.length) return;
    const i = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const p = b.cells[i].p!;
    p.sp = sp;
    res.events.push({ t: j * 0.25, type: 'fx', name: 'zapStart', cell: i });
    res.events.push({ t: j * 0.25 + 0.1, type: 'morph', id: p.id, cell: i, sp, c: p.c });
  });
  res.events.push({ t: 0, type: 'sound', name: 'helper' });
  res.end = sps.length * 0.25 + 0.4;
  void T;
  return res;
}
