import { LiveView, useLive } from '@/features/engine/live';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path, Rect } from 'react-native-svg';
import { HUD_GAP, HUD_HEARTS_W, HUD_PILL_W } from '@/features/game/GameHeader';
import { HelperButton } from '@/features/game/helpers';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { useWallet, type HelperId } from '@/features/game/wallet';
import type { GamePlayProps } from '@/features/games/types';
import { NewThingBanner, useNewThings } from '@/features/games/NewThing';
import { SkyToast } from '@/features/sky/PlayArea';
import { buzz, play } from '@/features/sound';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import type { JetEvent } from './engine';
import { JetField } from './Field';
import { JetHost, type JetSpec } from './host';
import type { JetLevel } from './levels';
import { JET_REGULAR, JET_TIPS } from './tips';
import { TapHint } from './TapHint';

/** Jet Hop's helpers (Yazan 2026-12-13): Shield (your next crash does nothing), Magnet (6 s: pulls you to the next gap's
 * middle and reaches the speed rings), Slow-mo (5 s: the world slows down). No character powers in Jet Hop. */
export const JET_HELPERS: HelperId[] = ['shield', 'magnet', 'slow'];

/** a new flight; its rules run on the UI thread (host.ts) */
export function useJetHost(make: () => JetSpec, deps: unknown[]) {
  return useMemo(() => new JetHost(make()), deps); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Sounds and buzzes for a batch of engine events (matches, Free play, How to play). */
export function soundOf(ev: JetEvent[]) {
  for (const e of ev) {
    // the new sounds (Yazan 2026-12-14) for the things that had a stand-in sound
    if (e.type === 'tap') play('jetPuff');
    // passing a gate is silent (Dec 20, Yazan: no whoosh between gates)
    else if (e.type === 'ring') { play('jetBoost'); buzz('light'); }
    else if (e.type === 'theme') play('themeChime');
    else if (e.type === 'close') play('jetClose');
    else if (e.type === 'slide') play('gateSlide', e.vol);
    else if (e.type === 'crash') { play('boom'); buzz('error'); }
    else if (e.type === 'knock' || e.type === 'rewind') { play('wrong'); buzz('medium'); }
    else if (e.type === 'saved' || e.type === 'helper') play('helper');
    else if (e.type === 'checkpoint') play('jetCheck');
  }
}

/**
 * The 3 helpers and what they do. Out of one: watch an ad for it. Locked while a rival effect plays.
 */
export function useJetHelpers(engine: JetHost, onUsed: (h: HelperId) => void) {
  const { t } = useI18n();
  const { wallet, spendHelper, addHelper } = useWallet();
  const [sheet, setSheet] = useState<null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; h: HelperId }>(null);
  // new-thing tips: the first time each new thing shows up the flight pauses on its card
  const tips = useNewThings('jet', false, JET_REGULAR);
  const seen = (ev: JetEvent[]) => { const w = ev.flatMap((e) => (e.type === 'seen' ? [e.what as string] : [])); if (w.length) tips.show(w); };
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1700);
    return () => clearTimeout(id);
  }, [toast]);
  const say = (text: string) => setToast({ id: Date.now(), text });
  const run = (h: HelperId): boolean => {
    if (h === 'shield') { if (!engine.shieldOn()) { say(t('msShieldHas')); return false; } say(t('jhShieldOn')); return true; }
    if (h === 'magnet') { if (!engine.magnetOn()) { say(t('jhBusy')); return false; } say(t('jhMagnetOn')); return true; }
    if (!engine.slowOn()) { say(t('jhBusy')); return false; }
    say(t('jhSlowOn'));
    return true;
  };
  const press = (h: HelperId, free = false) => {
    buzz('light');
    if (free) { if (run(h)) onUsed(h); return; }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    if (run(h)) { spendHelper(h); onUsed(h); }
  };
  const sheetEl = (k: number) => (
    <>
      <NewThingBanner k={k} tips={tips} things={JET_TIPS} />
      {sheet?.kind === 'helperAd' ? (
        <Sheet k={k} onClose={() => setSheet(null)}>
          <SheetTitle k={k}>{t(sheet.h)}</SheetTitle>
          <Image source={HELPER_ART[sheet.h]} style={{ width: 96 * k, height: 96 * k, alignSelf: 'center' }} contentFit="contain" />
          <BigButton k={k} tone="yellow" label={t('helperForAd')} icon={<AdBadge k={k} />} onPress={() => setSheet({ kind: 'ad', h: sheet.h })} />
          <BigButton k={k} tone="cream" label={t('close')} onPress={() => setSheet(null)} />
        </Sheet>
      ) : sheet?.kind === 'ad' ? (
        <AdBreak k={k} onDone={(ok) => { const h = sheet.h; setSheet(null); if (!ok) return; if (run(h)) onUsed(h); else addHelper(h, 1); }} />
      ) : null}
    </>
  );
  return { wallet, press, sheet, busy: !!sheet, seen, sheetEl, toast, say };
}

/** The gate pill on the header's hearts line: a little gate icon, "Gate 12 / 40" and a line that fills. */
export function GatePill({ k, W, mid, gate, goal }: { k: number; W: number; mid: number; gate: number; goal: number }) {
  const { t, heavyFont, isRTL, lang } = useI18n();
  const w = HUD_PILL_W * k;
  const h = 30 * k;
  const x = W / 2 - (w + (HUD_GAP + HUD_HEARTS_W) * k) / 2;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: mid - h / 2, [isRTL ? 'right' : 'left']: x, width: w, height: h, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 5 * k }}>
      <Svg width={20 * k} height={20 * k} viewBox="0 0 24 24">
        <Rect x={4} y={2} width={6} height={7} rx={1} fill="#F0907A" stroke="#8A5A32" strokeWidth={1.8} />
        <Rect x={4} y={15} width={6} height={7} rx={1} fill="#F0907A" stroke="#8A5A32" strokeWidth={1.8} />
        <Rect x={14} y={2} width={6} height={4} rx={1} fill="#F0907A" stroke="#8A5A32" strokeWidth={1.8} />
        <Rect x={14} y={12} width={6} height={10} rx={1} fill="#F0907A" stroke="#8A5A32" strokeWidth={1.8} />
        <Path d="M9 12 H17" stroke="#F0A030" strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <View style={{ flex: 1, gap: 2 * k }}>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'baseline', gap: 4 * k }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 10 * k, lineHeight: (lang === 'ar' ? 16 : 13) * k, color: C.brownSoft }}>{t('jhGate')}</Text>
          <View style={{ flexDirection: 'row' }}>
            {[`${Math.min(gate, goal)}`, ' / ', `${goal}`].map((s, i) => <Text key={i} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 13.5 * k, lineHeight: 16 * k, color: C.brownDark }}>{s}</Text>)}
          </View>
        </View>
        <View style={{ height: 5 * k, borderRadius: 3 * k, backgroundColor: 'rgba(120,80,40,0.18)', overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
          <View style={{ width: `${Math.min(100, (100 * gate) / goal)}%`, height: '100%', borderRadius: 3 * k, backgroundColor: '#F0A030' }} />
        </View>
      </View>
    </View>
  );
}

/** Shield, Magnet, Slow-mo in a row on the ground. */
export function JetHelperRow({ k, y, h, isRTL, counts, label, onPress, pulse, dim }: { k: number; y: number; h: number; isRTL: boolean; counts: Record<HelperId, number>; label: (h: HelperId) => string; onPress: (h: HelperId) => void; pulse?: HelperId; dim?: boolean }) {
  return (
    <View style={{ position: 'absolute', top: y, left: 0, right: 0, height: h, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 20 * k }}>
      {JET_HELPERS.map((x) => <HelperButton key={x} k={k} h={x} count={counts[x]} label={label(x)} isRTL={isRTL} onPress={() => onPress(x)} pulse={pulse === x} dim={dim && pulse !== x} />)}
    </View>
  );
}

/** the ground under the band: the helper row sits on it */
export const groundH = (k: number, bottomPad: number) => 72 * k + bottomPad;

/**
 * One Jet Hop round in a match or Co-op: race to the goal gate (Yazan 2026-12-13). The whole screen is the sky; the
 * mode's header sits on top. A crash puts you back to the last checkpoint (every 5 gates); speed rings in the gaps
 * give a short gold-trail boost. Rival effects change the course or the flight, and lock the helpers.
 */
export function JetPlayArea({ k, W, top, hudY, height, level, locked, paused, boardFx, onSolved, onAction, assistTick, onBusy }: GamePlayProps<JetLevel>) {
  const { H } = useFrame();
  const { t, isRTL } = useI18n();
  const you = useYou();
  const engine = useJetHost(() => ({ seed: level.seed, opts: { kind: 'match', start: level.free ? 0 : level.start, goal: level.goal }, waiting: true }), [level]);
  const gate = useLive(0);
  const reached = useRef(0);
  const solved = useRef(false);
  const mistakes = useRef(0);
  const helpers = useJetHelpers(engine, (h) => onAction?.({ kind: 'helper', helper: h }));
  useEffect(() => { onBusy?.(helpers.busy); }, [helpers.busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const [started, setStarted] = useState(false);
  const onEvents = (ev: JetEvent[]) => {
    helpers.seen(ev);
    soundOf(ev);
    for (const e of ev) {
      if (e.type === 'tap' && !started) setStarted(true);
      if (e.type === 'gate' && !solved.current) {
        const add = Math.min(e.best, level.goal) - reached.current;
        for (let i = 0; i < add; i++) onAction?.({ kind: 'place' });
        reached.current = Math.max(reached.current, Math.min(e.best, level.goal));
        gate.set(reached.current);
      } else if (e.type === 'goal' && !solved.current) {
        solved.current = true;
        play('levelDone');
        onSolved({ mistakes: mistakes.current });
      } else if (e.type === 'crash' && !solved.current) {
        // no hearts: the crash itself costs the way back from the last checkpoint
        mistakes.current += 1;
        onAction?.({ kind: 'wrong' });
        helpers.say(t('jhCrashed'));
      } else if (e.type === 'checkpoint') helpers.say(t('jhCheckpoint'));
    }
  };

  // Co-op: the teammate gives you a shield
  useEffect(() => { if (assistTick && !solved.current) engine.shieldOn(); }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const running = !paused && !helpers.busy && !(locked && !boardFx) && !solved.current;
  const canUse = running && !boardFx;
  const helpH = 72 * k;
  const helpY = top + height - helpH;

  return (
    <JetField host={engine} W={W} H={H} top={top + 8 * k} ground={helpY} k={k} char={you.char} running={running} canTap={running} fx={boardFx} onEvents={onEvents}>
      <LiveView live={gate}>{(g) => <GatePill k={k} W={W} mid={hudY ?? top + 20 * k} gate={g} goal={level.goal} />}</LiveView>
      {!started && running ? <TapHint k={k} W={W} H={H} /> : null}
      <SkyToast k={k} W={W} y={top + 4 * k} toast={helpers.toast} />
      <JetHelperRow k={k} y={helpY} h={helpH} isRTL={isRTL} counts={helpers.wallet.helpers} label={(h) => t(h)} onPress={(h) => { if (canUse) helpers.press(h); else if (boardFx) helpers.say(t('skyPowerWait')); }} />
      {helpers.sheetEl(k)}
    </JetField>
  );
}
