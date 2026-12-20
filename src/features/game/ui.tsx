import { openMenu } from '@/features/menu/layers';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { router } from 'expo-router';
import { appear, disappear } from '@/theme/motion';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { getPrefs, onPrefs, play, setPrefs, type Prefs } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { DropsRow } from '@/features/albums/DropsRow';
import { useAlbums, type Drop } from '@/features/albums/store';
import { privacyChoicesNeeded, showPrivacyChoices, showRewarded } from '@/lib/ads';
import { useShop } from '@/features/shop/store';
import { shareInvite } from '@/features/social/invite';
import { askNotify, notifyAvailable } from '@/lib/notify';
import { SITE } from '@/features/social/links';
import { ADMIN_TAPS, adminFlags, checkCode } from '@/features/admin/gate';
import { ALL_HELPERS, rollBox, useWallet, type BoxPrize, type HelperId } from './wallet';

export const HELPER_ART: Record<HelperId, number> = {
  reveal: require('../../../assets/helpers/reveal.webp'),
  fix: require('../../../assets/helpers/fix.webp'),
  scan: require('../../../assets/helpers/scan.webp'),
  undo: require('../../../assets/helpers/undo.webp'),
  extra: require('../../../assets/helpers/extra.webp'),
  slow: require('../../../assets/helpers/slow.webp'),
  blast: require('../../../assets/helpers/blast.webp'),
  shield: require('../../../assets/helpers/shield.webp'),
  hammer: require('../../../assets/helpers/hammer.webp'),
  swap: require('../../../assets/helpers/swap.webp'),
  rocket: require('../../../assets/helpers/rocket.webp'),
  spring: require('../../../assets/helpers/spring.webp'),
  jetpack: require('../../../assets/helpers/jetpack.webp'),
  magnet: require('../../../assets/helpers/magnet.webp'),
};

export const HEART = 'M12 21C5 15.5 1 12 1 7.2 1 3.8 3.6 1.3 6.8 1.3c2.2 0 4 1.2 5.2 3 1.2-1.8 3-3 5.2-3 3.2 0 5.8 2.5 5.8 5.9C23 12 19 15.5 12 21z';
export const RED = '#E8454F';

/** One heart of the 3. A lost heart shrinks into a pale outline. */
export function HeartIcon({ k, on, size = 30 }: { k: number; on: boolean; size?: number }) {
  const sc = useSharedValue(1);
  const [was, setWas] = useState(on);
  useEffect(() => {
    if (was && !on) sc.value = withSequence(withTiming(1.35, { duration: 120 }), withTiming(0.9, { duration: 180 }), withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
    if (!was && on) sc.value = withSequence(withTiming(0.6, { duration: 0 }), withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
    setWas(on);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ scale: sc.value }] }));
  return (
    <Animated.View style={st}>
      <Svg width={size * k} height={size * 0.9 * k} viewBox="0 0 24 22">
        {on ? (
          <>
            <Path d={HEART} fill={RED} />
            <Path d="M6.5 4.5c-1.6.3-2.8 1.6-2.8 3.2" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          </>
        ) : (
          <Path d={HEART} fill="#E9D9C2" stroke="#D6BFA0" strokeWidth={1.4} />
        )}
      </Svg>
    </Animated.View>
  );
}

/** Small cream round button (back / settings look). */
export function RoundButton({ k, onPress, label, children }: { k: number; onPress?: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44 * k, height: 44 * k, borderRadius: 14 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center',
        boxShadow: `0px ${2 * k}px 0px ${C.shadow}`, transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      {children}
    </Pressable>
  );
}

const BTN = {
  green: { top: '#95CC80', bottom: '#76B761', ledge: '#4F8A40' },
  yellow: { top: '#F6D470', bottom: '#ECBE47', ledge: '#B88B26' },
  cream: { top: '#FFF8EC', bottom: '#F6E9D2', ledge: '#D9C3A0' },
};
/** Chunky button like the home mode buttons: gradient, cream rim, ledge under it. One line, no subtitle. */
export function BigButton({ k, label, onPress, tone = 'green', icon }: { k: number; label: string; onPress?: () => void; tone?: keyof typeof BTN; icon?: ReactNode }) {
  const { titleFont, lang, isRTL } = useI18n();
  const c = BTN[tone];
  const r = 16 * k;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {({ pressed }) => (
        <View style={{ height: 50 * k, borderRadius: r, boxShadow: pressed ? `0px ${1 * k}px 0px ${c.ledge}` : `0px ${4 * k}px 0px ${c.ledge}`, transform: [{ translateY: pressed ? 3 * k : 0 }] }}>
          <View style={{ flex: 1, borderRadius: r, borderWidth: 2.5 * k, borderColor: C.cream, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 * k, paddingHorizontal: 14 * k }}>
            <LinearGradient colors={[c.top, c.bottom]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            {/* the icon sits in its own View so it paints above the gradient (on web an absolute layer covers a bare svg) */}
            {icon ? <View>{icon}</View> : null}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: (lang === 'ar' ? 19 : 20) * k, lineHeight: (lang === 'ar' ? 30 : 26) * k, color: C.brownDark, includeFontPadding: false, marginTop: lang === 'ar' ? 4 * k : 0 }}>{label}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** Small "ad" badge drawn on buttons that play an ad. */
export function AdBadge({ k }: { k: number }) {
  return (
    <Svg width={26 * k} height={20 * k} viewBox="0 0 26 20">
      <Rect x={1} y={1} width={24} height={18} rx={5} fill={C.brownMid} />
      <Path d="M10 6v8l7-4z" fill="#FFF8EC" />
    </Svg>
  );
}

/** Leave to the mode's games page (Yazan 2026-12-05: every result pop-up needs a way out, e.g. when out of Sparks). */
export const leaveToGames = () => (router.canGoBack() ? router.back() : router.replace('/'));
export function BackToGames({ k, onPress }: { k: number; onPress?: () => void }) {
  const { t } = useI18n();
  return <BigButton k={k} tone="cream" label={t('backToGames')} onPress={() => { if (onPress) onPress(); leaveToGames(); }} />;
}

/** Dimmed screen with a cream card in the middle. */
export function Sheet({ k, children, onClose }: { k: number; children: ReactNode; onClose?: () => void }) {
  useEffect(() => { play('sheetOpen'); return () => play('sheetClose'); }, []);
  return (
    <Animated.View entering={appear()} exiting={disappear()} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.45)', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={onClose} accessible={false} />
      <Animated.View entering={appear()} style={{ width: Math.min(330 * k, 460), backgroundColor: C.cream, borderRadius: 26 * k, padding: 22 * k, gap: 16 * k, boxShadow: `0px ${10 * k}px 0px rgba(58,30,16,0.175)` }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/** Pop-up title: shrinks a little, then wraps to a 2nd line, so it is never cut off (Yazan 2026-12-06). */
export function SheetTitle({ k, children }: { k: number; children: string }) {
  const { titleFont, lang } = useI18n();
  return <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontFamily: titleFont, fontSize: 26 * k, lineHeight: (lang === 'ar' ? 40 : 32) * k, color: C.brownDark, textAlign: 'center', includeFontPadding: false }}>{children}</Text>;
}

/** Line loader that fills once over `ms` (never a spinner). */
export function BarLoader({ k, ms }: { k: number; ms: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: ms, easing: Easing.linear }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  const { isRTL } = useI18n(); // fills from the right in Arabic
  return (
    <View style={{ height: 8 * k, borderRadius: 4 * k, backgroundColor: '#EADBC3', overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
      <Animated.View style={[{ height: '100%', borderRadius: 4 * k, backgroundColor: C.brownMid }, st]} />
    </View>
  );
}

/**
 * Plays one rewarded ad (Unity LevelPlay on phones; a short pretend ad on the web build). A line loader shows while it loads.
 * onDone(true) only when the ad was watched to the end, so the reward is given only then; closed early = false.
 * When no ad can load, the player is told so and onDone(false) follows their OK.
 */
export function AdBreak({ k, onDone }: { k: number; onDone: (ok: boolean) => void }) {
  const { t } = useI18n();
  const [none, setNone] = useState(false);
  useEffect(() => {
    let live = true;
    showRewarded().then((r) => {
      if (!live) return;
      if (r === 'none') setNone(true);
      else onDone(r === 'earned');
    });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (none) {
    return (
      <Sheet k={k} onClose={() => onDone(false)}>
        <SheetTitle k={k}>{t('noAdTitle')}</SheetTitle>
        <BigButton k={k} tone="cream" label={t('ok')} onPress={() => onDone(false)} />
      </Sheet>
    );
  }
  return (
    <Sheet k={k}>
      <SheetTitle k={k}>{t('adPlaying')}</SheetTitle>
      <BarLoader k={k} ms={2200} />
    </Sheet>
  );
}

function Toggle({ k, on, onPress, label }: { k: number; on: boolean; onPress: () => void; label: string }) {
  const { heavyFont, isRTL, lang } = useI18n();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={() => { play(on ? 'toggleOff' : 'toggleOn'); onPress(); }} style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 * k }}>
      <Text style={{ fontFamily: heavyFont, fontSize: 19 * k, lineHeight: (lang === 'ar' ? 32 : 26) * k, color: C.brown }}>{label}</Text>
      <View style={{ width: 58 * k, height: 32 * k, borderRadius: 16 * k, backgroundColor: on ? '#76B761' : '#D9C7AE', padding: 3 * k, alignItems: on !== isRTL ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 26 * k, height: 26 * k, borderRadius: 13 * k, backgroundColor: '#FFF8EC', boxShadow: `0px ${1 * k}px 0px rgba(0,0,0,0.14)` }} />
      </View>
    </Pressable>
  );
}

export function usePrefs() {
  const [p, setP] = useState<Prefs>(getPrefs());
  useEffect(() => onPrefs(setP), []);
  return p;
}

/** Settings: sound, vibration and character chats on/off. */
export function SettingsSheet({ k, onClose }: { k: number; onClose: () => void }) {
  const { t, heavyFont, lang, isRTL } = useI18n();
  const p = usePrefs();
  const shop = useShop();
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // hidden admin door: tap the title 7 times, then the secret code (once opened, the Admin link stays on this phone)
  const [taps, setTaps] = useState(0);
  const [code, setCode] = useState<string | null>(null);
  const [admin, setAdmin] = useState(!!adminFlags().open);
  const tapTitle = () => { const n = taps + 1; setTaps(n); if (n >= ADMIN_TAPS && !admin) setCode(''); };
  const tryCode = async () => {
    if (code && (await checkCode(code))) { setAdmin(true); setCode(null); onClose(); openMenu('admin', '/admin'); } else setCode('');
  };
  const restore = async () => {
    if (busy) return;
    setBusy(true);
    const o = await shop.restore();
    setBusy(false);
    setNote(!shop.live ? t('storeOff') : !o ? t('buyError') : o.ids.length || o.unlimited ? t('restored') : t('restoreNone'));
  };
  const link = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ alignSelf: 'center', paddingVertical: 2 * k }}>
      <Text style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 25 : 21) * k, color: C.brownMid, textDecorationLine: 'underline' }}>{label}</Text>
    </Pressable>
  );
  if (note) {
    return (
      <Sheet k={k} onClose={() => setNote(null)}>
        <SheetTitle k={k}>{note}</SheetTitle>
        <BigButton k={k} tone="cream" label={t('ok')} onPress={() => setNote(null)} />
      </Sheet>
    );
  }
  if (code !== null) {
    return (
      <Sheet k={k} onClose={() => setCode(null)}>
        <SheetTitle k={k}>Code</SheetTitle>
        <TextInput value={code} onChangeText={setCode} onSubmitEditing={tryCode} autoFocus secureTextEntry keyboardType="number-pad" maxLength={12}
          style={{ fontFamily: heavyFont, fontSize: 22 * k, textAlign: 'center', color: C.brownDark, borderWidth: 2, borderColor: C.brownSoft, borderRadius: 14 * k, paddingVertical: 10 * k }} />
        <BigButton k={k} tone="cream" label={t('ok')} onPress={tryCode} />
      </Sheet>
    );
  }
  return (
    <Sheet k={k} onClose={onClose}>
      <Pressable onPress={tapTitle} accessible={false}><SheetTitle k={k}>{t('settings')}</SheetTitle></Pressable>
      <Toggle k={k} label={t('sound')} on={p.sound} onPress={() => { setPrefs({ sound: !p.sound }); if (!p.sound) setTimeout(() => play('toggleOn'), 30); }} />
      <Toggle k={k} label={t('vibration')} on={p.vibrate} onPress={() => setPrefs({ vibrate: !p.vibrate })} />
      <Toggle k={k} label={t('chats')} on={p.chat} onPress={() => setPrefs({ chat: !p.chat })} />
      {notifyAvailable() ? <Toggle k={k} label={t('reminders')} on={p.notify} onPress={() => { const on = !p.notify; setPrefs({ notify: on }); if (on) askNotify(); }} /> : null}
      <View style={{ gap: 4 * k }}>
        {link(t('invite'), () => { shareInvite(t); })}
        {link(t('restore'), restore)}
        {/* only where the law asks for it (EEA / UK): the player can change their ad consent */}
        {privacyChoicesNeeded() ? link(t('privacyChoices'), () => { showPrivacyChoices(); }) : null}
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', gap: 18 * k }}>
          {link(t('termsLink'), () => { Linking.openURL(`${SITE}/terms/`).catch(() => {}); })}
          {link(t('privacyLink'), () => { Linking.openURL(`${SITE}/privacy/`).catch(() => {}); })}
        </View>
        {admin ? link('Admin', () => { onClose(); openMenu('admin', '/admin'); }) : null}
      </View>
      <BigButton k={k} tone="cream" label={t('close')} onPress={onClose} />
    </Sheet>
  );
}

const CHEST_CLOSED = require('../../../assets/images/reward-chest-closed.webp');
const CHEST_OPEN = require('../../../assets/images/reward-chest.webp');
/** Where the sparkles fly when the chest pops (angle in degrees, distance in design px). */
const SPARKS: [number, number][] = [[-160, 84], [-120, 96], [-85, 104], [-50, 98], [-15, 88], [-140, 62], [-65, 70], [-30, 66]];

/** One sparkle of the burst. */
function Spark({ k, burst, a, d }: { k: number; burst: SharedValue<number>; a: number; d: number }) {
  const st = useAnimatedStyle(() => {
    const r = (a * Math.PI) / 180;
    return {
      opacity: burst.value > 0 ? 1 - burst.value : 0,
      transform: [{ translateX: Math.cos(r) * d * k * burst.value }, { translateY: Math.sin(r) * d * k * burst.value }, { scale: 0.4 + burst.value * 0.8 }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 72 * k, left: '50%', marginLeft: -11 * k, width: 22 * k, height: 22 * k }, st]}>
      <Svg width={22 * k} height={22 * k} viewBox="-1 -1 22 22"><Path d="M10 0 12.4 7.6 20 10 12.4 12.4 10 20 7.6 12.4 0 10 7.6 7.6z" fill="#FFC93C" stroke="#E0A019" strokeWidth={1} /></Svg>
    </Animated.View>
  );
}

/** A reward that flies out of the chest into its spot, one after another. */
function RewardOut({ k, i, children }: { k: number; i: number; children: ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(i * 120, withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: p.value }));
  return <Animated.View style={[{ alignItems: 'center', width: 64 * k }, st]}>{children}</Animated.View>;
}

/**
 * Reward box (Yazan 2026-12-02): the closed chest wiggles with a soft glow; a tap squashes it, it hops with the lock
 * shaking, pops open at the top of the hop with a sparkle burst, and the rewards fly out one by one.
 */
export function BoxSheet({ k, prize: first, drops: firstDrops = [], onCollect, more }: {
  k: number; prize: BoxPrize; drops?: Drop[];
  /** the caller collects the first box (`prize`); a second box opened with an ad is collected here */
  onCollect: () => void;
  /** helpers a second box may give: shows "Open another box (ad)" once (Yazan 2026-12-20); left out = no second box */
  more?: HelperId[];
}) {
  const { t, heavyFont, isRTL } = useI18n();
  const { claimBox } = useWallet();
  const { grant } = useAlbums();
  // the second box, once its ad was watched; `ad` = its ad is playing
  const [extra, setExtra] = useState<{ prize: BoxPrize; drops: Drop[] } | null>(null);
  const [ad, setAd] = useState(false);
  const prize = extra?.prize ?? first;
  const drops = extra?.drops ?? firstDrops;
  const [started, setStarted] = useState(false);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const wig = useSharedValue(0);
  const pulse = useSharedValue(0);
  const sqX = useSharedValue(1);
  const sqY = useSharedValue(1);
  const hop = useSharedValue(0);
  const glow = useSharedValue(0);
  const burst = useSharedValue(0);
  useEffect(() => {
    wig.value = withRepeat(withSequence(withTiming(-5, { duration: 90 }), withTiming(5, { duration: 90 }), withTiming(-3, { duration: 80 }), withTiming(0, { duration: 80 }), withDelay(900, withTiming(0, { duration: 1 }))), -1);
    pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${wig.value}deg` }] }));
  const glowSt = useAnimatedStyle(() => ({ opacity: 0.35 + pulse.value * 0.25 + glow.value * 0.4, transform: [{ scale: 0.62 + pulse.value * 0.06 + glow.value * 0.42 }] }));
  const doOpen = () => {
    if (started) return;
    setStarted(true);
    play('box');
    cancelAnimation(wig);
    cancelAnimation(pulse);
    // squash (0.12 s), then hop with the lock shaking (0.2 s), pop open at the top, then land
    sqX.value = withSequence(withTiming(1.08, { duration: 120 }), withTiming(0.96, { duration: 200 }), withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
    sqY.value = withSequence(withTiming(0.88, { duration: 120 }), withTiming(1.06, { duration: 200 }), withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
    wig.value = withDelay(120, withSequence(withTiming(-5, { duration: 50 }), withTiming(5, { duration: 50 }), withTiming(-4, { duration: 50 }), withTiming(0, { duration: 50 })));
    hop.value = withDelay(120, withSequence(withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) })));
    setTimeout(() => {
      setOpen(true);
      glow.value = withTiming(1, { duration: 380 });
      burst.value = withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) });
    }, 320);
    setTimeout(() => setShown(true), 460);
  };
  // the first box is the caller's to collect; a second one is added here first
  const collect = () => { if (extra) claimBox(extra.prize); onCollect(); };
  // a second box: back to a closed, wiggling chest with a new prize (the first box's rewards are kept for Collect)
  const another = () => {
    if (!more) return;
    const p = rollBox(more);
    setExtra({ prize: p, drops: grant(p.pieces) });
    setStarted(false);
    setOpen(false);
    setShown(false);
    glow.value = 0;
    burst.value = 0;
    wig.value = withRepeat(withSequence(withTiming(-5, { duration: 90 }), withTiming(5, { duration: 90 }), withTiming(-3, { duration: 80 }), withTiming(0, { duration: 80 }), withDelay(900, withTiming(0, { duration: 1 }))), -1);
    pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  };
  const items: { key: string; art?: number; n: number }[] = [
    ...ALL_HELPERS.filter((h) => (prize.helpers[h] ?? 0) > 0).map((h) => ({ key: h, art: HELPER_ART[h], n: prize.helpers[h] })),
    { key: 'sparks', n: prize.sparks },
  ];
  return (
    <Sheet k={k}>
      <SheetTitle k={k}>{t('rewardBox')}</SheetTitle>
      <Pressable onPress={doOpen} accessibilityRole="button" accessibilityLabel={t('open')} style={{ alignItems: 'center', height: 160 * k, justifyContent: 'center' }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 18 * k, width: 136 * k, height: 136 * k, borderRadius: 68 * k, backgroundColor: '#FFE7A0', boxShadow: `0px 0px ${22 * k}px ${8 * k}px #FFE7A0` }, glowSt]} />
        <Animated.View style={[{ width: 150 * k, height: 150 * k, transformOrigin: 'bottom' }, st]}>
          {/* both pictures stay mounted, so the swap to the open chest is instant */}
          <Image source={CHEST_CLOSED} style={{ position: 'absolute', width: 150 * k, height: 150 * k, opacity: open ? 0 : 1 }} contentFit="contain" />
          <Image source={CHEST_OPEN} style={{ width: 150 * k, height: 150 * k, opacity: open ? 1 : 0 }} contentFit="contain" />
        </Animated.View>
        {SPARKS.map(([a, d], i) => <Spark key={i} k={k} burst={burst} a={a} d={d} />)}
      </Pressable>
      {shown ? (
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', gap: 12 * k, flexWrap: 'wrap' }}>
          {items.map((it, i) => (
            <RewardOut key={it.key} k={k} i={i}>
              <View style={{ width: 58 * k, height: 58 * k, borderRadius: 16 * k, backgroundColor: '#FFFDF7', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${2 * k}px 0px ${C.shadow}` }}>
                {it.art ? (
                  <Image source={it.art} style={{ width: 46 * k, height: 46 * k }} contentFit="contain" />
                ) : (
                  <View style={{ width: 40 * k, height: 40 * k, borderRadius: 20 * k, backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' }}>
                    <Svg width={20 * k} height={23 * k} viewBox="0 0 16 18"><Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} /></Svg>
                  </View>
                )}
              </View>
              <Text style={{ fontFamily: heavyFont, fontSize: 18 * k, lineHeight: 28 * k, color: C.brown }}>{`+${it.n}`}</Text>
            </RewardOut>
          ))}
        </View>
      ) : null}
      {shown && drops.length ? <Animated.View entering={appear(items.length * 120 + 150)}><DropsRow k={k} drops={drops} /></Animated.View> : null}
      {shown ? <Animated.View entering={appear(items.length * 120 + 250)}><BigButton k={k} label={t('collect')} onPress={collect} /></Animated.View> : <BigButton k={k} tone="yellow" label={t('open')} onPress={doOpen} />}
      {shown && more && !extra ? <Animated.View entering={appear(items.length * 120 + 330)}><BigButton k={k} tone="yellow" label={t('openAnother')} icon={<AdBadge k={k} />} onPress={() => setAd(true)} /></Animated.View> : null}
      {ad ? <AdBreak k={k} onDone={(ok) => { setAd(false); if (ok) another(); }} /> : null}
    </Sheet>
  );
}

