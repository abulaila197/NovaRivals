import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useWallet } from '@/features/game/wallet';
import { play } from '@/features/sound';
import { C } from '@/theme/colors';
import { F } from '@/theme/fonts';

type Id = 'youtube' | 'tiktok' | 'instagram' | 'facebook';
const LINKS: Record<Id, string> = {
  youtube: 'https://www.youtube.com/@nova_verse4',
  tiktok: 'https://www.tiktok.com/@nova_verse9',
  instagram: 'https://www.instagram.com/nova_verse4',
  facebook: 'https://www.facebook.com/share/19dfKYrn9e/',
};
const BRAND: Record<Id, string> = { youtube: '#E5362E', tiktok: '#1E1A1A', instagram: '#D6457A', facebook: '#3A68C9' };
const ORDER: Id[] = ['youtube', 'tiktok', 'instagram', 'facebook'];

/**
 * Follow gift (Yazan 2026-12-03): the first tap on each page gives Sparks once. It rewards opening the page only (never
 * a follow, a rating or a review) and nothing in the game waits on it, so it fits both stores' rules.
 */
export const FOLLOW_GIFT = 10;
const GIFT_KEY = 'nr.follow.v1';

function Glyph({ id, s, fg, bg }: { id: Id; s: number; fg: string; bg: string }) {
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      {id === 'youtube' ? (<><Rect x={2} y={5} width={20} height={14} rx={4.5} fill={fg} /><Path d="M10 8.8 L15.6 12 L10 15.2 Z" fill={bg} /></>) : null}
      {id === 'instagram' ? (<><Rect x={3.2} y={3.2} width={17.6} height={17.6} rx={5.2} stroke={fg} strokeWidth={2.2} fill="none" /><Circle cx={12} cy={12} r={4} stroke={fg} strokeWidth={2.2} fill="none" /><Circle cx={17.2} cy={6.8} r={1.3} fill={fg} /></>) : null}
      {id === 'facebook' ? <Path d="M13.6 21v-7.2h2.5l.4-3h-2.9V9c0-.9.3-1.5 1.5-1.5h1.6V4.8c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H8.1v3h2.5V21z" fill={fg} /> : null}
      {id === 'tiktok' ? <Path d="M13.4 3h3c.3 2.1 1.7 3.6 3.8 3.8v3c-1.4 0-2.7-.4-3.8-1.1v6.4a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.1a2.5 2.5 0 1 0 1.7 2.4z" fill={fg} /> : null}
    </Svg>
  );
}

/**
 * Nova Verse socials at the bottom of Home, kept above the phone's own buttons / gesture bar (bottom from insets).
 * Each icon in its own brand colour (Yazan 2026-12-02).
 */
export function Socials({ k, bottom }: { k: number; bottom: number }) {
  const d = Math.max(30, 32 * k);
  const { addSparks } = useWallet();
  // pages already visited (no gift left); null = not read yet (no badges until then)
  const [got, setGot] = useState<Id[] | null>(null);
  const [pop, setPop] = useState<{ id: Id; at: number } | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(GIFT_KEY)
      .then((v) => { try { const a = v ? JSON.parse(v) : []; setGot(Array.isArray(a) ? a : []); } catch { setGot([]); } })
      .catch(() => setGot([]));
  }, []);
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(null), 1400);
    return () => clearTimeout(t);
  }, [pop]);
  const open = (id: Id) => {
    if (got && !got.includes(id)) {
      const next = [...got, id];
      setGot(next);
      AsyncStorage.setItem(GIFT_KEY, JSON.stringify(next)).catch(() => {});
      addSparks(FOLLOW_GIFT);
      play('sparkGain');
      setPop({ id, at: Date.now() });
      // the Sparks land first, then the page opens
      setTimeout(() => Linking.openURL(LINKS[id]).catch(() => {}), 650);
      return;
    }
    Linking.openURL(LINKS[id]).catch(() => {});
  };
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom, flexDirection: 'row', justifyContent: 'center', gap: 16 * k }}>
      {ORDER.map((id) => {
        const bg = BRAND[id];
        const gift = !!got && !got.includes(id);
        return (
          <View key={id}>
            <Pressable accessibilityRole="link" accessibilityLabel={id} onPress={() => open(id)}
              style={({ pressed }) => ({ width: d, height: d, borderRadius: d / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }],
                shadowColor: '#5A3418', shadowOpacity: 0.18, shadowRadius: 4 * k, shadowOffset: { width: 0, height: 2 * k }, elevation: 2 })}>
              <Glyph id={id} s={d * 0.5} fg="#FFFFFF" bg={bg} />
            </Pressable>
            {gift ? <GiftBadge k={k} d={d} /> : null}
            {pop?.id === id ? (
              <Animated.View key={pop.at} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', bottom: d + 6 * k, left: -30 * k, right: -30 * k, alignItems: 'center' }}>
                <SparkAmount k={k} n={FOLLOW_GIFT} size={16} />
              </Animated.View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function Bolt({ k, s }: { k: number; s: number }) {
  return (
    <Svg width={s * 0.8 * k} height={s * k} viewBox="0 0 16 18">
      <Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} />
    </Svg>
  );
}

/** "+10" with a bolt (numbers read left to right in both languages) */
function SparkAmount({ k, n, size }: { k: number; n: number; size: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 * k, backgroundColor: C.brownDark, borderRadius: 12 * k, paddingHorizontal: 7 * k, paddingVertical: 2 * k }}>
      <Text style={{ fontFamily: F.title, fontSize: size * k, lineHeight: size * 1.35 * k, color: '#FFFFFF' }}>+{n}</Text>
      <Bolt k={k} s={size * 0.9} />
    </View>
  );
}

/**
 * the gift still waiting on an icon: a compact "+10 bolt" tag centred on the icon's top edge, no wider than the icon
 * (Yazan 2026-12-03). Its text never drops under 9 px so it stays readable on the smallest phones.
 */
function GiftBadge({ k, d }: { k: number; d: number }) {
  const fs = Math.max(9, 9 * k);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -fs * 0.75, left: 0, right: 0, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1, maxWidth: d + 4, backgroundColor: C.brownDark, borderRadius: fs, paddingHorizontal: fs * 0.4, borderWidth: 1.5, borderColor: '#FFF8EC' }}>
        <Text style={{ fontFamily: F.title, fontSize: fs, lineHeight: fs * 1.3, color: '#FFFFFF' }}>+{FOLLOW_GIFT}</Text>
        <Svg width={fs * 0.62} height={fs * 0.78} viewBox="0 0 16 18"><Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} /></Svg>
      </View>
    </View>
  );
}
