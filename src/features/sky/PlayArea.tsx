import { LiveView, useLive } from '@/features/engine/live';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { CharId } from '@/features/characters/data';
import { HUD_GAP, HUD_HEARTS_W, HUD_PILL_W } from '@/features/game/GameHeader';
import { HelperButton } from '@/features/game/helpers';
import { AdBadge, AdBreak, BigButton, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { useWallet, type HelperId } from '@/features/game/wallet';
import type { GamePlayProps } from '@/features/games/types';
import { LOOKS } from '@/features/characters/looks';
import { buzz, play } from '@/features/sound';
import { useYou } from '@/features/versus/you';
import { NewThingBanner, useNewThings } from '@/features/games/NewThing';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { POWER_OF, type EngineEvent, type PowerId } from './engine';
import { SkyHost, type SkySpec } from './host';
import { Field } from './Field';
import { startD, type SkyLevel } from './levels';
import { POWER_LOOK } from './powerFx';
import { SKY_REGULAR, SKY_TIPS } from './tips';

/** Sky Tower's helpers (Yazan 2026-12-02): Spring boots, Jetpack, Shield. */
export const SKY_HELPERS: HelperId[] = ['spring', 'jetpack', 'shield'];
const STAMP: Record<CharId, number> = {
  argo: require('../../../assets/characters/stamps/argo.webp'),
  bibo: require('../../../assets/characters/stamps/bibo.webp'),
  bloop: require('../../../assets/characters/stamps/bloop.webp'),
  bulwark: require('../../../assets/characters/stamps/bulwark.webp'),
  cortex: require('../../../assets/characters/stamps/cortex.webp'),
  ember: require('../../../assets/characters/stamps/ember.webp'),
  halo: require('../../../assets/characters/stamps/halo.webp'),
  kit: require('../../../assets/characters/stamps/kit.webp'),
  linky: require('../../../assets/characters/stamps/linky.webp'),
  nimbus: require('../../../assets/characters/stamps/nimbus.webp'),
  pixel: require('../../../assets/characters/stamps/pixel.webp'),
  sovereign: require('../../../assets/characters/stamps/sovereign.webp'),
  sprocket: require('../../../assets/characters/stamps/sprocket.webp'),
  vex: require('../../../assets/characters/stamps/vex.webp'),
  zenith: require('../../../assets/characters/stamps/zenith.webp'),
};
export const POWER_KEY: Record<PowerId, string> = {
  visor: 'spVisor', zap: 'spZap', bubble: 'spBubble', bridge: 'spBridge', gear: 'spGear', claw: 'spClaw', wall: 'spWall', zerog: 'spZerog',
  tailwind: 'spTailwind', rocket: 'spRocket', auto: 'spAuto', warp: 'spWarp', timefreeze: 'spTimefreeze', stairs: 'spStairs', wings: 'spWings',
};

/** a new climb for this player (its rules run on the UI thread, host.ts): your main character's power, your skin
 * fills its meter faster */
export function useSkyHost(make: () => SkySpec, deps: unknown[]) {
  const you = useYou();
  return useMemo(() => new SkyHost({
    ...make(),
    power: POWER_OF[you.char],
    meterRate: 1 + (LOOKS[you.char]?.skins.find((x) => x.id === you.skin)?.bonus ?? 0) / 100,
  }), deps); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Sounds and buzzes for a batch of engine events (matches, Free play, How to play). */
export function soundOf(ev: EngineEvent[]) {
  for (const e of ev) {
    if (e.type === 'combo') { play('skyClick'); buzz('light'); }
    // the new sounds (Yazan 2026-12-14) for the things that had a stand-in sound
    else if (e.type === 'spring') play('skyBoing');
    else if (e.type === 'ring') play('skyRing');
    else if (e.type === 'stomp') { play('land'); play('droneClank', 0.6); }
    else if (e.type === 'break') play('skyCrack');
    else if (e.type === 'land' && e.kind === 'once') play('skyPop');
    else if (e.type === 'knock') { play('droneClank'); play('wrong', 0.6); }
    else if (e.type === 'stun') play('wrong');
    else if (e.type === 'zap') { play('laserZap'); buzz('medium'); }
    else if (e.type === 'meteor') { play('wrong'); buzz('medium'); }
    else if (e.type === 'laserOn') play('laserBuzz', e.vol);
    else if (e.type === 'drop') play('meteorFall', e.vol);
    else if (e.type === 'mark') play(e.theme ? 'themeChime' : 'milestone');
    else if (e.type === 'fall') { play('boom'); buzz('error'); }
    else if (e.type === 'saved' || e.type === 'power' || e.type === 'helper') play('helper');
  }
}

/**
 * The 3 helpers and what they do: Spring boots (next 5 bounces much higher), Jetpack (fly up 15 floors), Shield (your
 * next fall or drone hit does nothing). Out of one: watch an ad for it. Locked while a rival effect plays.
 */
export function useSkyHelpers(engine: SkyHost, onUsed: (h: HelperId) => void) {
  const { t } = useI18n();
  const { wallet, spendHelper, addHelper } = useWallet();
  const [sheet, setSheet] = useState<null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; h: HelperId }>(null);
  // new-thing tips: the first time each new thing shows up the game pauses on its card (Yazan 2026-12-06)
  const tips = useNewThings('sky', false, SKY_REGULAR);
  const seen = (ev: EngineEvent[]) => { const w = ev.flatMap((e) => (e.type === 'seen' ? [e.what as string] : [])); if (w.length) tips.show(w); };
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1700);
    return () => clearTimeout(id);
  }, [toast]);
  const say = (text: string) => setToast({ id: Date.now(), text });
  const run = (h: HelperId): boolean => {
    if (h === 'spring') { engine.springBoots(); return true; }
    if (h === 'jetpack') { if (!engine.jetpack()) { say(t('skyJetBusy')); return false; } return true; }
    if (!engine.shieldOn()) { say(t('msShieldHas')); return false; }
    say(t('skyShieldOn'));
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
      <NewThingBanner k={k} tips={tips} things={SKY_TIPS} />
      {    sheet?.kind === 'helperAd' ? (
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

/** a toast line under the header */
export function SkyToast({ k, W, y, toast }: { k: number; W: number; y: number; toast: { id: number; text: string } | null }) {
  const { heavyFont, lang } = useI18n();
  if (!toast) return null;
  return (
    <Animated.View key={toast.id} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: y, left: 24 * k, right: 24 * k, alignItems: 'center' }}>
      <View style={{ maxWidth: W - 48 * k, backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k }}>
        <Text numberOfLines={2} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.cream, textAlign: 'center' }}>{toast.text}</Text>
      </View>
    </Animated.View>
  );
}

/** The floor pill on the header's hearts line: a little tower icon, "Floor 23 / 70" and a line that fills. */
export function FloorPill({ k, W, mid, floor, goal }: { k: number; W: number; mid: number; floor: number; goal: number }) {
  const { t, heavyFont, isRTL, lang } = useI18n();
  const w = HUD_PILL_W * k;
  const h = 30 * k;
  const x = W / 2 - (w + (HUD_GAP + HUD_HEARTS_W) * k) / 2;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: mid - h / 2, [isRTL ? 'right' : 'left']: x, width: w, height: h, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 5 * k }}>
      <Svg width={20 * k} height={20 * k} viewBox="0 0 24 24">
        <Path d="M4 21h16M6 21V9l6-6 6 6v12M10 21v-5h4v5M9 11h6" stroke="#8A5A32" strokeWidth={2} fill="#F5C98E" strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
      <View style={{ flex: 1, gap: 2 * k }}>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'baseline', gap: 4 * k }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 10 * k, lineHeight: (lang === 'ar' ? 16 : 13) * k, color: C.brownSoft }}>{t('floor')}</Text>
          <View style={{ flexDirection: 'row' }}>
            {[`${Math.min(floor, goal)}`, ' / ', `${goal}`].map((s, i) => <Text key={i} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 13.5 * k, lineHeight: 16 * k, color: C.brownDark }}>{s}</Text>)}
          </View>
        </View>
        <View style={{ height: 5 * k, borderRadius: 3 * k, backgroundColor: 'rgba(120,80,40,0.18)', overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
          <View style={{ width: `${Math.min(100, (100 * floor) / goal)}%`, height: '100%', borderRadius: 3 * k, backgroundColor: '#F0A030' }} />
        </View>
      </View>
    </View>
  );
}

/** Your power button: your character's face in a ring that fills with combo jumps; full = it glows, tap to fire. */
export function PowerButton({ k, char, meter, live, onPress }: { k: number; char: CharId; meter: number; live: boolean; onPress: () => void }) {
  const size = 60 * k;
  const L = POWER_LOOK[POWER_OF[char]];
  const full = meter >= 1;
  const glow = useSharedValue(0);
  useEffect(() => { glow.value = full ? withRepeat(withTiming(1, { duration: 520 }), -1, true) : withTiming(0, { duration: 150 }); }, [full]); // eslint-disable-line react-hooks/exhaustive-deps
  const gst = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 1 + glow.value * 0.1 }] }));
  const R = 27;
  const c = 2 * Math.PI * R;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.93 : 1 }], opacity: live ? 0.6 : 1 })}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -6 * k, top: -6 * k, width: size + 12 * k, height: size + 12 * k, borderRadius: size, borderWidth: 3.5 * k, borderColor: L.b, boxShadow: `0px 0px ${14 * k}px ${L.b}` }, gst]} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px 0px ${C.shadow}` }}>
        <Image source={STAMP[char]} style={{ width: size * 0.78, height: size * 0.78, borderRadius: size }} contentFit="cover" transition={0} />
        <Svg width={size} height={size} viewBox="0 0 60 60" style={{ position: 'absolute', left: 0, top: 0, transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={30} cy={30} r={R} stroke="rgba(120,80,40,0.18)" strokeWidth={5} fill="none" />
          <Circle cx={30} cy={30} r={R} stroke={L.b === '#FFFFFF' ? L.a : L.b} strokeWidth={5} fill="none" strokeDasharray={`${c * Math.min(1, meter)} ${c}`} strokeLinecap="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

/** Spring boots, Jetpack, Shield and your power, in a row at the bottom of the screen. */
export function HelperRow({ k, y, h, isRTL, counts, label, onPress, pulse, dim, power }: { k: number; y: number; h: number; isRTL: boolean; counts: Record<HelperId, number>; label: (h: HelperId) => string; onPress: (h: HelperId) => void; pulse?: HelperId; dim?: boolean; power?: React.ReactNode }) {
  return (
    <View style={{ position: 'absolute', top: y, left: 0, right: 0, height: h, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 20 * k }}>
      {SKY_HELPERS.map((x) => <HelperButton key={x} k={k} h={x} count={counts[x]} label={label(x)} isRTL={isRTL} onPress={() => onPress(x)} pulse={pulse === x} dim={dim && pulse !== x} />)}
      {power}
    </View>
  );
}

/** the power banner: your face and the power's name, a moment when you fire it */
export function PowerBanner({ k, W, y, char, name }: { k: number; W: number; y: number; char: CharId; name: string }) {
  const { titleFont, isRTL } = useI18n();
  const L = POWER_LOOK[POWER_OF[char]];
  return (
    <Animated.View entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: y, left: 0, width: W, alignItems: 'center' }}>
      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 * k, backgroundColor: C.cream, borderRadius: 30 * k, paddingLeft: (isRTL ? 16 : 6) * k, paddingRight: (isRTL ? 6 : 16) * k, paddingVertical: 5 * k, borderWidth: 3 * k, borderColor: L.b === '#FFFFFF' ? L.a : L.b }}>
        <Image source={STAMP[char]} style={{ width: 40 * k, height: 40 * k, borderRadius: 20 * k }} contentFit="cover" transition={0} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 22 * k, lineHeight: 32 * k, color: C.brownDark }}>{name}</Text>
      </View>
    </Animated.View>
  );
}

/** the live power state for a screen: meter (0..1), whether a power plays, the banner, and firing */
export function useSkyPower(engine: SkyHost, blocked: boolean, say: (s: string) => void) {
  const { t } = useI18n();
  const you = useYou();
  // the meter fills many times a climb: only the power button redraws (engine/live)
  const meter = useLive(0);
  const [live, setLive] = useState(false);
  const [banner, setBanner] = useState<number | null>(null);
  useEffect(() => { if (banner === null) return; const id = setTimeout(() => setBanner(null), 1300); return () => clearTimeout(id); }, [banner]);
  const onEvent = (e: EngineEvent) => {
    if (e.type === 'meter') meter.set(e.v);
    else if (e.type === 'power') { setLive(true); setBanner(Date.now()); setTimeout(() => setLive(false), 600); }
  };
  const fire = () => {
    if (engine.hex) { say(t('skyPowerWait')); return; }
    if (!engine.meterFull) { say(t('skyPowerFill')); return; }
    if (blocked) return;
    engine.firePower();
  };
  const name = t(POWER_KEY[POWER_OF[you.char]] as never);
  return { meter, live, banner, onEvent, fire, name, char: you.char };
}

/**
 * One Sky Tower round in a match or Co-op: race to the tower's goal floor (Yazan 2026-12-02). The whole screen is the
 * field; the mode's header sits on top. A fall costs 5 floors (no hearts). Rival effects change the physics for their
 * time (never only a picture), and lock your power and helpers.
 */
export function SkyPlayArea({ k, W, top, hudY, height, level, locked, paused, boardFx, onSolved, onAction, assistTick, onBusy }: GamePlayProps<SkyLevel>) {
  const { H } = useFrame();
  const { t, isRTL } = useI18n();
  const you = useYou();
  const engine = useSkyHost(() => ({ seed: level.seed, opts: { kind: 'match', n: level.n, goal: level.goal }, D0: startD(level) }), [level]);
  const floor = useLive(0);
  const reached = useRef(0);
  const solved = useRef(false);
  const mistakes = useRef(0);
  const helpers = useSkyHelpers(engine, (h) => onAction?.({ kind: 'helper', helper: h }));
  useEffect(() => { onBusy?.(helpers.busy); }, [helpers.busy]); // eslint-disable-line react-hooks/exhaustive-deps
  const power = useSkyPower(engine, !!boardFx, helpers.say);

  const onEvents = (ev: EngineEvent[]) => {
    helpers.seen(ev);
    soundOf(ev);
    for (const e of ev) {
      power.onEvent(e);
      if (e.type === 'floor' && !solved.current) {
        const add = Math.min(e.best, level.goal) - reached.current;
        for (let i = 0; i < add; i++) onAction?.({ kind: 'place' });
        reached.current = Math.max(reached.current, Math.min(e.best, level.goal));
        floor.set(reached.current);
      } else if (e.type === 'goal' && !solved.current) {
        solved.current = true;
        play('levelDone');
        onSolved({ mistakes: mistakes.current });
      } else if (e.type === 'fall' && !solved.current) {
        // no hearts (Yazan 2026-12-06): the fall itself costs the time of 5 floors
        mistakes.current += 1;
        onAction?.({ kind: 'wrong' });
        helpers.say(t('skyFell'));
      }
    }
  };

  // Co-op: the teammate drops a spring under you
  useEffect(() => { if (assistTick && !solved.current) engine.mateSpring(); }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const running = !paused && !helpers.busy && !(locked && !boardFx) && !solved.current;
  const canUse = running && !boardFx;
  const helpH = 72 * k;
  const helpY = top + height - helpH;

  return (
    <Field host={engine} W={W} H={H} oy={top} k={k} char={you.char} running={running} canSteer={running} fx={boardFx} onEvents={onEvents}>
      <LiveView live={floor}>{(f) => <FloorPill k={k} W={W} mid={hudY ?? top + 20 * k} floor={f} goal={level.goal} />}</LiveView>
      <SkyToast k={k} W={W} y={top + 4 * k} toast={helpers.toast} />
      {power.banner ? <PowerBanner key={power.banner} k={k} W={W} y={top + 50 * k} char={power.char} name={power.name} /> : null}
      <HelperRow k={k} y={helpY} h={helpH} isRTL={isRTL} counts={helpers.wallet.helpers} label={(h) => t(h)} onPress={(h) => { if (canUse) helpers.press(h); else if (boardFx) helpers.say(t('skyPowerWait')); }}
        power={<LiveView live={power.meter}>{(m) => <PowerButton k={k} char={power.char} meter={m} live={power.live} onPress={() => { if (running) power.fire(); }} />}</LiveView>} />
      {helpers.sheetEl(k)}
    </Field>
  );
}
