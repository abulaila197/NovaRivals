import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { BigButton } from '@/features/game/ui';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { ALBUMS, PHOTO_AR, type PhotoDef } from './data';
import { usePhotoShare } from './share';

/**
 * The photo sealed in a clear glass card saver (Yazan 2026-12-03, like MedNova's card savers): a frosted rim, an open
 * lip with a thumb notch at the top, and a soft diagonal glare across the photo.
 */
export function GlassCard({ photo, photoW }: { photo: PhotoDef; photoW: number }) {
  const photoH = photoW / PHOTO_AR;
  const side = photoW * 0.06;
  const lip = photoW * 0.11;
  const w = photoW + 2 * side;
  const h = photoH + side + lip;
  const r = side * 1.4;
  const nw = w * 0.22; // thumb notch
  const nd = lip * 0.55;
  // outline of the saver with the thumb notch cut into the top edge
  const outline = `M${r} 0 H${(w - nw) / 2} C${(w - nw) / 2 + nw * 0.15} 0 ${(w - nw) / 2 + nw * 0.1} ${nd} ${w / 2} ${nd} C${(w + nw) / 2 - nw * 0.1} ${nd} ${(w + nw) / 2 - nw * 0.15} 0 ${(w + nw) / 2} 0 H${w - r} Q${w} 0 ${w} ${r} V${h - r} Q${w} ${h} ${w - r} ${h} H${r} Q0 ${h} 0 ${h - r} V${r} Q0 0 ${r} 0 Z`;
  return (
    <View style={{ width: w, height: h, boxShadow: `0px ${w * 0.04}px ${w * 0.09}px rgba(58,30,16,0.28)`, borderRadius: r }}>
      {/* the frosted body behind the photo */}
      <Svg width={w} height={h} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="gcBody" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.75} />
            <Stop offset="0.5" stopColor="#EAF6FF" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.65} />
          </LinearGradient>
        </Defs>
        <Path d={outline} fill="url(#gcBody)" />
      </Svg>
      <View style={{ position: 'absolute', left: side, top: lip, width: photoW, height: photoH, borderRadius: side * 0.5, overflow: 'hidden', backgroundColor: C.cream }}>
        <Image source={photo.src} style={{ width: photoW, height: photoH }} contentFit="cover" transition={0} />
      </View>
      {/* glass on top: rim, inner edge, glare streaks */}
      <Svg width={w} height={h} style={{ position: 'absolute' }} pointerEvents="none">
        <Defs>
          <LinearGradient id="gcGlare" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.34} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={`M${w * 0.18} ${h} L${w * 0.62} 0 H${w * 0.86} L${w * 0.42} ${h} Z`} fill="url(#gcGlare)" />
        <Path d={`M${w * 0.5} ${h} L${w * 0.94} 0 H${w * 1.0} L${w * 0.56} ${h} Z`} fill="url(#gcGlare)" opacity={0.6} />
        <Rect x={side} y={lip} width={photoW} height={photoH} rx={side * 0.5} fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.5} />
        <Path d={outline} fill="none" stroke="#FFFFFF" strokeOpacity={0.95} strokeWidth={2.5} />
        <Path d={outline} fill="none" stroke="#9FB8C8" strokeOpacity={0.55} strokeWidth={1} />
        <Path d={`M${r * 0.9} ${side * 0.55} H${(w - nw) / 2 - side * 0.3}`} stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

function Arrow({ k, dir, off, onPress, label }: { k: number; dir: 1 | -1; off: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={onPress}
      style={({ pressed }) => ({ width: 54 * k, height: 54 * k, borderRadius: 27 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1, boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}`, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <Svg width={24 * k} height={24 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownMid} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <Path d={dir > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
      </Svg>
    </Pressable>
  );
}

/**
 * Card holder: one finished photo at a time, big, in its glass saver; arrows step through them (Yazan 2026-12-03).
 * `top`/`bottom` are the free space on screen.
 */
export function CardHolder({ k, W, top, height, photos }: { k: number; W: number; top: number; height: number; photos: PhotoDef[] }) {
  const { t, lang, titleFont, heavyFont, isRTL } = useI18n();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const { share, host } = usePhotoShare();
  const idx = Math.min(Math.max(0, i), photos.length - 1);
  const photo = photos[idx];
  const ar = lang === 'ar';
  // controls under the card: name, album, arrows + counter, share
  const controls = 34 * k + 22 * k + 54 * k + 54 * k + 3 * 12 * k;
  const cardH = height - controls - 12 * k;
  // the saver adds 12 % of the photo width on the sides and 17 % top + bottom
  const photoW = Math.min(cardH / (1 / PHOTO_AR + 0.17), (W - 40 * k) / 1.12);
  const go = (d: 1 | -1) => {
    // arrows follow reading direction: in Arabic the right arrow goes back
    const step = isRTL ? -d : d;
    const n = idx + step;
    if (n < 0 || n >= photos.length) return;
    play('tap');
    setDir(d);
    setI(n);
  };
  const album = ALBUMS.find((a) => a.photos.includes(photo));
  const atStart = isRTL ? idx >= photos.length - 1 : idx <= 0;
  const atEnd = isRTL ? idx <= 0 : idx >= photos.length - 1;
  return (
    <View style={{ position: 'absolute', top, left: 0, width: W, height, alignItems: 'center', gap: 12 * k }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View key={photo.id} entering={appear()}>
          <GlassCard photo={photo} photoW={photoW} />
        </Animated.View>
      </View>
      <Animated.View key={`n${photo.id}`} entering={appear()} style={{ alignItems: 'center' }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 26 * k, lineHeight: (ar ? 42 : 34) * k, color: C.brownDark }}>{photo.name[lang]}</Text>
        {album ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (ar ? 24 : 20) * k, color: C.brownSoft }}>{album.name[lang]}</Text> : null}
      </Animated.View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 * k }}>
        <Arrow k={k} dir={-1} off={atStart} onPress={() => go(-1)} label={t(isRTL ? 'next' : 'back')} />
        <Text style={{ fontFamily: titleFont, fontSize: 20 * k, lineHeight: 28 * k, color: C.brownMid, minWidth: 70 * k, textAlign: 'center' }}>{`${idx + 1}/${photos.length}`}</Text>
        <Arrow k={k} dir={1} off={atEnd} onPress={() => go(1)} label={t(isRTL ? 'back' : 'next')} />
      </View>
      <View style={{ width: Math.min(W - 60 * k, 360 * k) }}>
        <BigButton k={k} tone="cream" label={t('share')} onPress={() => share(photo)} />
      </View>
      {host}
    </View>
  );
}
