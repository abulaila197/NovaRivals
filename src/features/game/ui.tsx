import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { getPrefs, onPrefs, play, setPrefs, type Prefs } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { ALL_HELPERS, type BoxPrize, type HelperId } from './wallet';

export const HELPER_ART: Record<HelperId, number> = {
  reveal: require('../../../assets/helpers/reveal.webp'),
  fix: require('../../../assets/helpers/fix.webp'),
  scan: require('../../../assets/helpers/scan.webp'),
  undo: require('../../../assets/helpers/undo.webp'),
  extra: require('../../../assets/helpers/extra.webp'),
};

export const HEART = 'M12 21C5 15.5 1 12 1 7.2 1 3.8 3.6 1.3 6.8 1.3c2.2 0 4 1.2 5.2 3 1.2-1.8 3-3 5.2-3 3.2 0 5.8 2.5 5.8 5.9C23 12 19 15.5 12 21z';
export const RED = '#E8454F';

/** One heart of the 3. A lost heart shrinks into a pale outline. */
export function HeartIcon({ k, on, size = 30 }: { k: number; on: boolean; size?: number }) {
  const sc = useSharedValue(1);
  const [was, setWas] = useState(on);
  useEffect(() => {
    if (was && !on) sc.value = withSequence(withTiming(1.35, { duration: 120 }), withTiming(0.9, { duration: 180 }), withSpring(1));
    if (!was && on) sc.value = withSequence(withTiming(0.6, { duration: 0 }), withSpring(1, { damping: 7 }));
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
        boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}`, transform: [{ scale: pressed ? 0.94 : 1 }],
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
        <View style={{ height: 50 * k, borderRadius: r, boxShadow: pressed ? `0px ${1 * k}px 0px ${c.ledge}` : `0px ${4 * k}px 0px ${c.ledge}, 0px ${8 * k}px ${14 * k}px rgba(90,52,32,0.14)`, transform: [{ translateY: pressed ? 3 * k : 0 }] }}>
          <View style={{ flex: 1, borderRadius: r, borderWidth: 2.5 * k, borderColor: C.cream, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 * k, paddingHorizontal: 14 * k }}>
            <LinearGradient colors={[c.top, c.bottom]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            {/* the icon sits in its own View so it paints above the gradient (on web an absolute layer covers a bare svg) */}
            {icon ? <View>{icon}</View> : null}
            <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: (lang === 'ar' ? 19 : 20) * k, lineHeight: (lang === 'ar' ? 30 : 26) * k, color: C.brownDark, includeFontPadding: false, marginTop: lang === 'ar' ? 4 * k : 0 }}>{label}</Text>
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

/** Dimmed screen with a cream card in the middle. */
export function Sheet({ k, children, onClose }: { k: number; children: ReactNode; onClose?: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(58,30,16,0.45)', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={onClose} accessible={false} />
      <Animated.View entering={ZoomIn.springify().damping(14)} style={{ width: Math.min(330 * k, 460), backgroundColor: C.cream, borderRadius: 26 * k, padding: 22 * k, gap: 16 * k, boxShadow: `0px ${10 * k}px ${30 * k}px rgba(58,30,16,0.25)` }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

export function SheetTitle({ k, children }: { k: number; children: string }) {
  const { titleFont, lang } = useI18n();
  return <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 26 * k, lineHeight: (lang === 'ar' ? 40 : 32) * k, color: C.brownDark, textAlign: 'center', includeFontPadding: false }}>{children}</Text>;
}

/** Line loader that fills once over `ms` (never a spinner). */
export function BarLoader({ k, ms }: { k: number; ms: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: ms, easing: Easing.linear }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={{ height: 8 * k, borderRadius: 4 * k, backgroundColor: '#EADBC3', overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: 4 * k, backgroundColor: C.brownMid }, st]} />
    </View>
  );
}

/**
 * Stand-in for a rewarded ad until AdMob is connected: a short card with a line loader, then the reward.
 * TODO(ads): swap for the real AdMob rewarded ad.
 */
export function AdStub({ k, onDone }: { k: number; onDone: (ok: boolean) => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const id = setTimeout(() => onDone(true), 1800);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet k={k}>
      <SheetTitle k={k}>{t('adPlaying')}</SheetTitle>
      <BarLoader k={k} ms={1800} />
    </Sheet>
  );
}

function Toggle({ k, on, onPress, label }: { k: number; on: boolean; onPress: () => void; label: string }) {
  const { heavyFont, isRTL, lang } = useI18n();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 * k }}>
      <Text style={{ fontFamily: heavyFont, fontSize: 19 * k, lineHeight: (lang === 'ar' ? 32 : 26) * k, color: C.brown }}>{label}</Text>
      <View style={{ width: 58 * k, height: 32 * k, borderRadius: 16 * k, backgroundColor: on ? '#76B761' : '#D9C7AE', padding: 3 * k, alignItems: on !== isRTL ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 26 * k, height: 26 * k, borderRadius: 13 * k, backgroundColor: '#FFF8EC', boxShadow: `0px ${1 * k}px ${3 * k}px rgba(0,0,0,0.2)` }} />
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
  const { t } = useI18n();
  const p = usePrefs();
  return (
    <Sheet k={k} onClose={onClose}>
      <SheetTitle k={k}>{t('settings')}</SheetTitle>
      <Toggle k={k} label={t('sound')} on={p.sound} onPress={() => { setPrefs({ sound: !p.sound }); if (!p.sound) setTimeout(() => play('tap'), 30); }} />
      <Toggle k={k} label={t('vibration')} on={p.vibrate} onPress={() => setPrefs({ vibrate: !p.vibrate })} />
      <Toggle k={k} label={t('chats')} on={p.chat} onPress={() => setPrefs({ chat: !p.chat })} />
      <BigButton k={k} tone="cream" label={t('close')} onPress={onClose} />
    </Sheet>
  );
}

/** Reward box: a closed chest that bounces, then pops open on tap and shows what is inside. */
export function BoxSheet({ k, prize, onCollect }: { k: number; prize: BoxPrize; onCollect: () => void }) {
  const { t, heavyFont, isRTL } = useI18n();
  const [open, setOpen] = useState(false);
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value = withSequence(withTiming(-8, { duration: 260 }), withSpring(0, { damping: 5 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lid = useSharedValue(0);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value * k }] }));
  const lidSt = useAnimatedStyle(() => ({ transform: [{ translateY: -lid.value * 30 * k }, { rotate: `${-lid.value * 18}deg` }], opacity: 1 - lid.value * 0.15 }));
  const doOpen = () => {
    if (open) return;
    play('box');
    lid.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.back(2)) });
    setTimeout(() => setOpen(true), 260);
  };
  const items: { key: string; art?: number; n: number }[] = [
    ...ALL_HELPERS.filter((h) => (prize.helpers[h] ?? 0) > 0).map((h) => ({ key: h, art: HELPER_ART[h], n: prize.helpers[h] })),
    { key: 'sparks', n: prize.sparks },
  ];
  return (
    <Sheet k={k}>
      <SheetTitle k={k}>{t('rewardBox')}</SheetTitle>
      <Pressable onPress={doOpen} accessibilityRole="button" accessibilityLabel={t('open')} style={{ alignItems: 'center', height: 130 * k, justifyContent: 'flex-end' }}>
        <Animated.View style={[{ width: 150 * k, height: 120 * k }, st]}>
          {/* chest body */}
          <Svg width={150 * k} height={120 * k} viewBox="0 0 150 120" style={{ position: 'absolute' }}>
            <Rect x={18} y={52} width={114} height={62} rx={12} fill="#B9773D" stroke="#5A3420" strokeWidth={4} />
            <Rect x={18} y={74} width={114} height={10} fill="#8E5527" />
            <Rect x={64} y={52} width={22} height={62} fill="#F0C14A" stroke="#5A3420" strokeWidth={3} />
          </Svg>
          {/* lid */}
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 150 * k, height: 70 * k }, lidSt]}>
            <Svg width={150 * k} height={70 * k} viewBox="0 0 150 70">
              <Path d="M14 58V40c0-14 10-24 24-24h74c14 0 24 10 24 24v18z" fill="#D08A47" stroke="#5A3420" strokeWidth={4} strokeLinejoin="round" />
              <Rect x={64} y={16} width={22} height={42} fill="#F0C14A" stroke="#5A3420" strokeWidth={3} />
              <Rect x={68} y={46} width={14} height={16} rx={3} fill="#5A3420" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </Pressable>
      {open ? (
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', gap: 12 * k, flexWrap: 'wrap' }}>
          {items.map((it, i) => (
            <Animated.View key={it.key} entering={ZoomIn.delay(i * 110).springify().damping(11)} style={{ alignItems: 'center', width: 64 * k }}>
              <View style={{ width: 58 * k, height: 58 * k, borderRadius: 16 * k, backgroundColor: '#FFFDF7', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }}>
                {it.art ? (
                  <Image source={it.art} style={{ width: 46 * k, height: 46 * k }} contentFit="contain" />
                ) : (
                  <View style={{ width: 40 * k, height: 40 * k, borderRadius: 20 * k, backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' }}>
                    <Svg width={20 * k} height={23 * k} viewBox="0 0 16 18"><Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} /></Svg>
                  </View>
                )}
              </View>
              <Text style={{ fontFamily: heavyFont, fontSize: 18 * k, lineHeight: 28 * k, color: C.brown }}>{`+${it.n}`}</Text>
            </Animated.View>
          ))}
        </View>
      ) : null}
      {open ? <Animated.View entering={FadeIn.delay(items.length * 110 + 150)}><BigButton k={k} label={t('collect')} onPress={onCollect} /></Animated.View> : <BigButton k={k} tone="yellow" label={t('open')} onPress={doOpen} />}
    </Sheet>
  );
}

