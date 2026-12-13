import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { appear } from '@/theme/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { TopBar } from '@/components/TopBar';
import { BigButton, Sheet, SheetTitle } from '@/features/game/ui';
import { buzz, play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { listWidth, useFrame } from '@/theme/scale';
import { finishSparks, PHOTO_AR, pieceCount, type PhotoDef } from './data';
import { cellXY, cutOf, VW } from './jigsaw';
import { Board, Piece } from './PieceArt';
import { usePhotoShare } from './share';
import { useAlbums } from './store';

const BACKDROP = require('../../../assets/images/backdrop.webp');

type Slot = { index: number; cx: number; cy: number };

/** One piece in the tray: drag it onto the board; near its own spot it snaps in, anywhere else it flies back. */
/** made once on the JS side: a gesture worklet must not call Easing.out itself */
const EASE_BACK = Easing.out(Easing.cubic);

function TrayPiece({ photo, slot, bs, rest, target, tol, lift, onPlace, onMiss }: {
  photo: PhotoDef; slot: Slot; bs: number; rest: number; target: { x: number; y: number }; tol: number; lift: number;
  onPlace: (i: number) => void; onMiss: () => void;
}) {
  const cut = cutOf(photo);
  const vw = (cut.cw + 2 * cut.pad) * bs;
  const vh = (cut.ch + 2 * cut.pad) * bs;
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const sc = useSharedValue(rest);
  const up = useSharedValue(0);
  useEffect(() => { if (!up.value) sc.value = rest; }, [rest]); // eslint-disable-line react-hooks/exhaustive-deps
  const { cx, cy, index } = slot;
  const pan = Gesture.Pan()
    .onStart(() => {
      up.value = 1;
      sc.value = withTiming(1, { duration: 120 });
    })
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY - lift;
    })
    .onEnd(() => {
      const dx = cx + x.value - target.x;
      const dy = cy + y.value - target.y;
      if (dx * dx + dy * dy < tol * tol) {
        x.value = withTiming(target.x - cx, { duration: 110 });
        y.value = withTiming(target.y - cy, { duration: 110 }, (done) => { if (done) scheduleOnRN(onPlace, index); });
      } else {
        x.value = withTiming(0, { duration: 220, easing: EASE_BACK });
        y.value = withTiming(0, { duration: 220, easing: EASE_BACK });
        sc.value = withTiming(rest, { duration: 180 });
        up.value = 0;
        scheduleOnRN(onMiss);
      }
    });
  const st = useAnimatedStyle(() => ({ zIndex: up.value ? 60 : 2, transform: [{ translateX: x.value }, { translateY: y.value }, { scale: sc.value }] }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ position: 'absolute', left: cx - vw / 2, top: cy - vh / 2, width: vw, height: vh }, st]}>
        <Piece photo={photo} index={index} scale={bs} />
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * One photo's jigsaw (Yazan 2026-12-03): the board is blank with the empty spots outlined; the
 * pieces you won wait in the tray under it. Finishing the photo pays its Sparks once and it moves to the card holder.
 */
export function PuzzleScreen({ photo }: { photo: PhotoDef }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, heavyFont, titleFont, isRTL } = useI18n();
  const { save, place, claim } = useAlbums();
  const { share, host } = usePhotoShare();
  const total = pieceCount(photo);
  const got = save.got[photo.id] ?? [];
  const placed = save.placed[photo.id] ?? [];
  const done = save.done.includes(photo.id);
  const full = placed.length >= total;
  const waiting = got.filter((i) => !placed.includes(i));
  const [sheet, setSheet] = useState<null | 'finish' | 'paid'>(null);
  const [paid, setPaid] = useState(0);

  // finishing the last piece opens the reward (once; a finished photo you come back to just shows the buttons)
  useEffect(() => {
    if (full && !done) {
      const id = setTimeout(() => { play('win'); buzz('success'); setSheet('finish'); }, 550);
      return () => clearTimeout(id);
    }
  }, [full, done]);

  // layout: top bar, count pill, the board, then the tray (or the share buttons once finished)
  const barBottom = Math.max(34 * k, insets.top + 6 * k) + 44 * k;
  const pillY = barBottom + 10 * k;
  const boardTop = pillY + 42 * k;
  const trayH = 196 * k;
  const bottom = insets.bottom + 16 * k;
  const availH = H - boardTop - 16 * k - trayH - bottom;
  const boardW = Math.min(W - 36 * k, availH * PHOTO_AR);
  const boardH = boardW / PHOTO_AR;
  const boardX = (W - boardW) / 2;
  const bs = boardW / VW;
  const trayW = listWidth(k, W);
  const trayX = (W - trayW) / 2;
  const trayY = boardTop + boardH + 16 * k;

  // tray slots: two rows of equal squares
  const cut = cutOf(photo);
  const labelH = 34 * k;
  const innerW = trayW - 20 * k;
  const innerH = trayH - labelH - 12 * k;
  const slotS = Math.min(innerH / 2, 80 * k);
  const cols = Math.max(1, Math.floor(innerW / slotS));
  const shown = waiting.slice(0, cols * 2);
  const more = waiting.length - shown.length;
  const gridW = cols * slotS;
  // a resting piece's cell fills about 2/3 of its slot (its tabs reach into the gap)
  const rest = (slotS * 0.66) / Math.max(cut.cw, cut.ch) / bs;
  const slots: Slot[] = shown.map((index, n) => {
    const col = n % cols;
    const row = Math.floor(n / cols);
    const vcol = isRTL ? cols - 1 - col : col;
    return { index, cx: trayX + (trayW - gridW) / 2 + (vcol + 0.5) * slotS, cy: trayY + labelH + (row + 0.5) * slotS };
  });
  const targetOf = (i: number) => {
    const { x, y } = cellXY(cut, i);
    return { x: boardX + (x + cut.cw / 2) * bs, y: boardTop + (y + cut.ch / 2) * bs };
  };
  // forgiving drop: about half a piece, never under 22 dp
  const tol = Math.max(22 * k, Math.min(cut.cw, cut.ch) * bs * 0.55);
  const lift = Math.min(36 * k, cut.ch * bs * 0.6);
  const name = photo.name[lang];
  const ar = lang === 'ar';

  const onPlace = (i: number) => { place(photo.id, i); play('place'); buzz('light'); };
  const onMiss = () => play('wrong');
  const toHolder = () => router.replace({ pathname: '/albums', params: { tab: 'holder' } });
  // Back (Yazan 2026-12-13): to the page this photo was opened from (a game's win sheet or the album)
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/albums'));

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <TopBar k={k} title={name} />
      <View style={{ position: 'absolute', top: pillY, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ backgroundColor: C.cream, borderRadius: 16 * k, paddingHorizontal: 14 * k, minWidth: 74 * k, alignItems: 'center', boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }}>
          <Text style={{ fontFamily: titleFont, fontSize: 18 * k, lineHeight: (ar ? 30 : 26) * k, color: C.brownDark }}>{`${placed.length}/${total}`}</Text>
        </View>
      </View>

      <View style={{ position: 'absolute', left: boardX - 6 * k, top: boardTop - 6 * k, width: boardW + 12 * k, height: boardH + 12 * k, borderRadius: 14 * k, backgroundColor: C.cream, boxShadow: `0px ${4 * k}px ${14 * k}px rgba(58,30,16,0.18)` }} />
      <View style={{ position: 'absolute', left: boardX, top: boardTop, width: boardW, height: boardH, borderRadius: 8 * k, overflow: 'hidden' }}>
        <Board photo={photo} width={boardW} placed={placed} />
      </View>

      {full ? (
        <Animated.View entering={appear(200)} style={{ position: 'absolute', left: trayX, width: trayW, top: trayY + 20 * k, gap: 12 * k }}>
          <BigButton k={k} tone="cream" label={t('share')} onPress={() => share(photo)} />
          <BigButton k={k} label={t('cardHolder')} onPress={toHolder} />
          <BigButton k={k} tone="cream" label={t('back')} onPress={goBack} />
        </Animated.View>
      ) : (
        <>
          <View style={{ position: 'absolute', left: trayX, top: trayY, width: trayW, height: trayH, borderRadius: 22 * k, backgroundColor: 'rgba(255,248,236,0.9)', borderWidth: 2.5 * k, borderColor: '#D9BC94' }}>
            <View style={{ height: labelH, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 * k }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (ar ? 26 : 21) * k, color: C.brownMid }}>{waiting.length ? t('dragPieces') : t('newPieces')}</Text>
              {more > 0 ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (ar ? 24 : 20) * k, color: C.brownSoft }}>{t('morePieces').replace('{n}', String(more))}</Text> : null}
            </View>
            {waiting.length ? null : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 12 * k }}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: (ar ? 28 : 22) * k, color: C.brownSoft }}>{t('winForPieces')}</Text>
              </View>
            )}
          </View>
          {slots.map((sl) => (
            <TrayPiece key={`${photo.id}-${sl.index}`} photo={photo} slot={sl} bs={bs} rest={rest} target={targetOf(sl.index)} tol={tol} lift={lift} onPlace={onPlace} onMiss={onMiss} />
          ))}
        </>
      )}

      {sheet === 'finish' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('photoDone')}</SheetTitle>
          <Animated.View entering={appear(120)} style={{ alignSelf: 'center', padding: 5 * k, backgroundColor: '#FFFFFF', borderRadius: 12 * k, boxShadow: `0px ${4 * k}px ${12 * k}px ${C.shadow}` }}>
            <Image source={photo.src} style={{ width: 132 * k, height: (132 * k) / PHOTO_AR, borderRadius: 8 * k }} contentFit="cover" transition={0} />
          </Animated.View>
          <BigButton k={k} tone="yellow" label={`${t('collect')}  +${finishSparks(photo)}`} icon={<SparkBolt k={k} />} onPress={() => { const n = claim(photo.id); play('box'); setPaid(n); setSheet('paid'); }} />
        </Sheet>
      ) : null}
      {sheet === 'paid' ? (
        <Sheet k={k} onClose={() => setSheet(null)}>
          <SheetTitle k={k}>{t('photoDone')}</SheetTitle>
          <Animated.View entering={appear()} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 * k }}>
            <SparkBolt k={k} size={40} />
            <Text style={{ fontFamily: titleFont, fontSize: 34 * k, lineHeight: 42 * k, color: C.brownDark }}>{`+${paid}`}</Text>
          </Animated.View>
          <BigButton k={k} tone="cream" label={t('share')} onPress={() => share(photo)} />
          <BigButton k={k} label={t('cardHolder')} onPress={toHolder} />
          <BigButton k={k} tone="cream" label={t('back')} onPress={goBack} />
        </Sheet>
      ) : null}
      {host}
    </View>
  );
}

function SparkBolt({ k, size = 26 }: { k: number; size?: number }) {
  return (
    <View style={{ width: size * k, height: size * k, borderRadius: (size / 2) * k, backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size * 0.5 * k} height={size * 0.58 * k} viewBox="0 0 16 18"><Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} /></Svg>
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
