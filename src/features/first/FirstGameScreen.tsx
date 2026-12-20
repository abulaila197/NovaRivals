import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CHAR_BY_ID } from '@/features/characters/data';
import { NameSheet } from '@/features/characters/NameSheet';
import { usePlayer } from '@/features/characters/store';
import { BigButton } from '@/features/game/ui';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../../assets/images/backdrop.webp');

/**
 * Your first character: right after your first How to play in any game, finished or skipped (Yazan 2026-12-20,
 * first/taught.ts), Bibo jumps in, you name it (finishFirstGame), and you go back to the same game.
 */
export function FirstGameScreen() {
  const { k, W, H } = useFrame();
  const { t, titleFont, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const { finishFirstGame, update } = usePlayer();
  const [naming, setNaming] = useState(false);
  const c = CHAR_BY_ID.bibo;
  const h = Math.min(H * 0.45, 380 * k);
  const w = (c.w / c.h) * h;
  const spin = useSharedValue(0);
  useEffect(() => {
    play('box');
    spin.value = withRepeat(withTiming(360, { duration: 12000, easing: Easing.linear }), -1, false);
    const id = setTimeout(() => setNaming(true), 1600);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const raySt = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  // leaving by the phone's Back still gives Bibo (named later on Characters)
  const finished = useRef(false);
  useEffect(() => () => { if (!finished.current) finishFirstGame(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const done = (name?: string) => {
    finished.current = true;
    finishFirstGame();
    if (name) update('bibo', { name });
    if (router.canGoBack()) router.back(); else router.replace('/');
  };
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <Animated.View style={[{ position: 'absolute', left: W / 2 - H * 0.4, top: H * 0.42 - H * 0.4, width: H * 0.8, height: H * 0.8 }, raySt]}>
        <Svg width={H * 0.8} height={H * 0.8} viewBox="0 0 100 100">
          {Array.from({ length: 14 }, (_, i) => <Path key={i} d="M50 50 L47 0 L53 0 Z" fill="#FFE7A8" opacity={0.7} transform={`rotate(${i * (360 / 14)} 50 50)`} />)}
        </Svg>
      </Animated.View>
      <Animated.Text maxFontSizeMultiplier={1} entering={appear(200)} style={{ position: 'absolute', top: Math.max(60 * k, insets.top + 40 * k), left: 0, right: 0, textAlign: 'center', fontFamily: titleFont, fontSize: 32 * k, lineHeight: (lang === 'ar' ? 50 : 40) * k, color: C.brownDark }}>{t('newCharacter')}</Animated.Text>
      <Animated.View entering={appear(300)} style={{ position: 'absolute', left: (W - w) / 2, top: H * 0.42 - h / 2, width: w, height: h }}>
        <Image source={c.full} style={{ width: w, height: h }} contentFit="contain" />
      </Animated.View>
      <Animated.Text maxFontSizeMultiplier={1} entering={appear(700)} style={{ position: 'absolute', top: H * 0.42 + h / 2 + 8 * k, left: 0, right: 0, textAlign: 'center', fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 46 : 38) * k, color: C.brownDark }}>{c.name[lang]}</Animated.Text>
      <View style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: Math.max(28 * k, insets.bottom + 16 * k) }}>
        <BigButton k={k} tone="yellow" label={t('nameTitle')} onPress={() => setNaming(true)} />
      </View>
      <NameSheet k={k} open={naming} initial="" onSave={(n) => { setNaming(false); done(n); }} onClose={() => { setNaming(false); done(); }} />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
