import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeIn, SlideInLeft, SlideInRight, ZoomIn } from 'react-native-reanimated';
import { BigButton } from '@/features/game/ui';
import type { Rival } from '@/features/rivals/rival';
import { play } from '@/features/sound';
import { fitArts } from '@/features/versus/art';
import { VsLine } from '@/features/versus/VsLine';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

const PANEL_COLORS = [['#F7B26D', '#E9844A'], ['#7FC6E8', '#4E95CC'], ['#95CC80', '#5FA34B'], ['#E38CC6', '#C4609F'], ['#F6D470', '#E0A93A'], ['#B79BE6', '#8C6BD0'], ['#F2908F', '#D65F66'], ['#8FD3CC', '#3FA9A2']] as const;

/**
 * 8-way face-off (League and Tournament start, Yazan 2026-11-27): the screen splits into 8 panels, one per player,
 * that slam in one after another with zigzag edges, then a big VS.
 */
export function FaceOff({ k, W, H, sides, youIndex, title, onDone }: { k: number; W: number; H: number; sides: Rival[]; youIndex: number; title: string; onDone: () => void }) {
  const { t, lang, titleFont } = useI18n();
  const cols = 2;
  const rows = 4;
  const top = H * 0.1;
  const bottom = H * 0.13;
  const pw = W / cols;
  const ph = (H - top - bottom) / rows;
  // every character at the same height (times its own size), centred in its box
  const arts = fitArts(sides, ph * 1.35);
  useEffect(() => {
    const ids = sides.map((_, i) => setTimeout(() => play('tap'), 120 + i * 110));
    const v = setTimeout(() => play('place'), 120 + sides.length * 110 + 100);
    return () => { ids.forEach(clearTimeout); clearTimeout(v); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View entering={FadeIn} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: '#3A1E10', zIndex: 95 }}>
      <View style={{ position: 'absolute', top: H * 0.035, left: 0, right: 0, alignItems: 'center' }}>
        <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 46 : 38) * k, color: '#FFF8EC' }}>{title}</Text>
      </View>
      {sides.map((sd, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const art = arts[i];
        const Enter = col === 0 ? SlideInLeft : SlideInRight;
        return (
          <Animated.View key={i} entering={Enter.delay(100 + i * 110).springify().damping(16)} style={{ position: 'absolute', left: col * pw, top: top + row * ph, width: pw, height: ph, overflow: 'hidden', borderWidth: 2, borderColor: '#3A1E10' }}>
            <LinearGradient colors={PANEL_COLORS[i % PANEL_COLORS.length]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
            <Image source={art.src} style={{ position: 'absolute', width: art.w, height: art.h, top: ph * 0.08, left: (pw - art.w) / 2 }} contentFit="contain" transition={0} />
            <View style={{ position: 'absolute', bottom: 6 * k, [col === 0 ? 'left' : 'right']: 8 * k, backgroundColor: i === youIndex ? '#FFD23F' : C.cream, borderRadius: 10 * k, paddingHorizontal: 8 * k, paddingVertical: 1 * k }}>
              <Text numberOfLines={1} style={{ fontFamily: lang === 'ar' ? 'BalooBhaijaan2_800ExtraBold' : 'Baloo2_800ExtraBold', fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: C.brownDark, maxWidth: pw * 0.6 }}>{i === youIndex ? t('you') : sd.name[lang]}</Text>
            </View>
          </Animated.View>
        );
      })}
      {/* straight glowing seams */}
      {[1, 2, 3].map((r) => <VsLine key={r} k={k} x={0} y={top + r * ph} len={W} vertical={false} delay={60 + r * 60} sparks={4} />)}
      <VsLine k={k} x={W / 2} y={top} len={H - top - bottom} sparks={10} />
      <Animated.View entering={ZoomIn.delay(150 + sides.length * 110).springify().damping(8)} style={{ position: 'absolute', left: W / 2 - 44 * k, top: top + 2 * ph - 44 * k, width: 88 * k, height: 88 * k, borderRadius: 44 * k, backgroundColor: C.cream, borderWidth: 4 * k, borderColor: '#F6D470', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${6 * k}px 0px #B88B26` }}>
        <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 38 * k, lineHeight: 44 * k, color: '#C0573F' }}>VS</Text>
      </Animated.View>
      <Animated.View entering={FadeIn.delay(500 + sides.length * 110)} style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: Math.max(18 * k, bottom * 0.2) }}>
        <BigButton k={k} tone="yellow" label={t('continue')} onPress={onDone} />
      </Animated.View>
    </Animated.View>
  );
}

