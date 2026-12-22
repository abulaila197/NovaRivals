import { tapLog } from '@/lib/tapLog';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path } from 'react-native-svg';
import { useShop } from '@/features/shop/store';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { AdBadge, AdBreak, BigButton, Sheet, SheetTitle } from './ui';
import { AD_SPARKS, GAME_COST, SPARKS_MAX, useWallet } from './wallet';

/**
 * The Sparks gate (Yazan 2026-12-03): every game, in every mode, costs GAME_COST Sparks when it starts; Unlimited
 * Sparks plays free. Without enough Sparks the Sparks sheet opens: the refill countdown, a Sparks ad (+40, 3 a day,
 * and the game starts right after it) and Unlimited Sparks in the Shop. The same sheet opens from the Sparks pill.
 */
type Ctx = {
  /** pays for one game, then runs go (or opens the Sparks sheet and runs go once there are Sparks) */
  pay: (go: () => void) => void;
  /** the Sparks sheet on its own (tap on the Sparks pill) */
  openSparks: () => void;
};
const Gate = createContext<Ctx | null>(null);

/**
 * Whether the Sparks countdown here is on screen. Dec 22 (Yazan's start-up report: one 67-83 ms frame every second):
 * every Sparks pill had its own 1-second timer, and with the menu pages kept ready under Home 6 of them ticked in the
 * same frame. Now there is ONE shared second for the whole app, and a countdown on a hidden page (a kept menu page,
 * Home under one) doesn't follow it. Kept menu layers and Home set this (menu/layers, home/HomeScreen).
 */
export const SparksVisible = createContext(true);
let second = Date.now();
const secSubs = new Set<() => void>();
let secTimer: ReturnType<typeof setTimeout> | null = null;
function tickSecond() {
  second = Date.now();
  secSubs.forEach((f) => f());
  // the next tick on the next whole second, so every countdown changes in step with the clock
  secTimer = setTimeout(tickSecond, 1000 - (Date.now() % 1000) + 5);
}
function subSecond(f: () => void) {
  secSubs.add(f);
  if (!secTimer) { second = Date.now(); secTimer = setTimeout(tickSecond, 1000 - (Date.now() % 1000) + 5); }
  return () => {
    secSubs.delete(f);
    if (!secSubs.size && secTimer) { clearTimeout(secTimer); secTimer = null; }
  };
}
const noSub = () => () => {};
/** the app's one shared second (only while `on`) */
function useSecond(on: boolean) {
  return useSyncExternalStore(on ? subSecond : noSub, () => (on ? second : 0));
}

/** ms until the next refilled Spark (null = bar full or Unlimited) */
export function useNextSpark(): number | null {
  const { wallet, refillMs } = useWallet();
  const { unlimited } = useShop();
  const visible = useContext(SparksVisible);
  const counting = !unlimited && wallet.sparks < SPARKS_MAX && wallet.refillAt !== undefined;
  const tick = useSecond(counting && visible);
  const now = tick || Date.now();
  if (!counting || wallet.refillAt === undefined) return null;
  return Math.max(0, wallet.refillAt + refillMs - now);
}
export function clock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function SparksProvider({ children }: { children: ReactNode }) {
  const { spendSparks, wallet } = useWallet();
  const { unlimited } = useShop();
  const [sheet, setSheet] = useState<null | { go?: () => void }>(null);
  // a game waiting for Sparks (after an ad, it starts as soon as the Sparks land)
  const waiting = useRef<(() => void) | null>(null);
  const pay = useCallback((go: () => void) => {
    if (unlimited) { tapLog('sparks: unlimited, go'); go(); return; }
    if (spendSparks(GAME_COST)) { tapLog('sparks: paid, go'); play('sparkSpend'); go(); return; }
    tapLog('sparks: not enough, sheet');
    play('wrong');
    setSheet({ go });
  }, [unlimited, spendSparks]);
  useEffect(() => {
    const go = waiting.current;
    if (!go || wallet.sparks < GAME_COST) return;
    waiting.current = null;
    if (spendSparks(GAME_COST)) { setSheet(null); go(); }
  }, [wallet.sparks]); // eslint-disable-line react-hooks/exhaustive-deps
  const openSparks = useCallback(() => setSheet({}), []);
  const value = useMemo(() => ({ pay, openSparks }), [pay, openSparks]);
  return (
    <Gate.Provider value={value}>
      {children}
      {sheet ? <SparksSheet go={sheet.go} onAdDone={(go) => { waiting.current = go ?? null; }} onClose={() => { waiting.current = null; setSheet(null); }} /> : null}
    </Gate.Provider>
  );
}

export function useSparks() {
  const v = useContext(Gate);
  if (!v) throw new Error('useSparks outside SparksProvider');
  return v;
}

function Bolt({ s }: { s: number }) {
  return <Svg width={s * 0.9} height={s} viewBox="0 0 16 18"><Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} /></Svg>;
}

function SparksSheet({ go, onAdDone, onClose }: { go?: () => void; onAdDone: (go?: () => void) => void; onClose: () => void }) {
  const { k } = useFrame();
  const { t, bodyFont, heavyFont, lang, isRTL } = useI18n();
  const { wallet, adsLeft, adSparks } = useWallet();
  const { unlimited } = useShop();
  const next = useNextSpark();
  const [ad, setAd] = useState(false);
  if (ad) {
    return <AdBreak k={k} onDone={(ok) => { setAd(false); if (!ok) return; play('sparkGain'); onAdDone(go); adSparks(); }} />;
  }
  const line = (text: string, strong = false) => (
    <Text style={{ fontFamily: strong ? heavyFont : bodyFont, fontSize: (strong ? 16 : 15) * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: strong ? C.brown : C.brownSoft, textAlign: 'center' }}>{text}</Text>
  );
  return (
    <Sheet k={k} onClose={onClose}>
      <SheetTitle k={k}>{go ? t('outOfSparks') : t('sparks')}</SheetTitle>
      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignSelf: 'center', alignItems: 'center', gap: 8 * k, backgroundColor: '#F6E9D2', borderRadius: 20 * k, paddingHorizontal: 16 * k, paddingVertical: 6 * k }}>
        <View style={{ width: 34 * k, height: 34 * k, borderRadius: 17 * k, backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' }}><Bolt s={19 * k} /></View>
        <Text style={{ fontFamily: heavyFont, fontSize: 26 * k, lineHeight: 34 * k, color: C.brown }}>{unlimited ? '∞' : `${wallet.sparks}/${SPARKS_MAX}`}</Text>
      </View>
      <View style={{ gap: 2 * k }}>
        {line(unlimited ? t('unlimitedOn') : next === null ? t('sparksFull') : t('nextSpark').replace('{t}', clock(next)), true)}
        {unlimited ? null : line(t('gameCost').replace('{n}', String(GAME_COST)))}
        {unlimited ? null : line(adsLeft > 0 ? t('adsLeftToday').replace('{n}', String(adsLeft)) : t('noAdsLeft'))}
      </View>
      {!unlimited && adsLeft > 0 ? <BigButton k={k} tone="yellow" label={t('adSparks').replace('{n}', String(AD_SPARKS))} icon={<AdBadge k={k} />} onPress={() => setAd(true)} /> : null}
      {unlimited ? null : <BigButton k={k} label={t('unlimitedSparks')} onPress={() => { onClose(); router.push('/shop?tab=sparks' as never); }} />}
      <BigButton k={k} tone="cream" label={t('close')} onPress={onClose} />
    </Sheet>
  );
}
