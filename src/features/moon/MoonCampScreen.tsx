import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { FACES } from '@/features/characters/faces';
import { buzz, play } from '@/features/sound';
import { AdBadge, AdStub, BigButton, BoxSheet, HELPER_ART, HeartIcon, RED, RoundButton, SettingsSheet, Sheet, SheetTitle } from '@/features/game/ui';
import { HELPERS, rollBox, useWallet, type BoxPrize, type HelperId } from '@/features/game/wallet';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { Board, type Mistake } from './Board';
import { getLevel } from './levels';
import { scan, wrongXs, type Cell, type Mark } from './logic';
import { useMoonProgress } from './progress';

const BACKDROP = require('../../../assets/images/backdrop.webp');
const HEARTS = 3;
const COG =
  'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z';

type Overlay = null | { kind: 'settings' } | { kind: 'hearts' } | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; then: () => void } | { kind: 'win' } | { kind: 'box'; prize: BoxPrize };

const blank = (n: number): Mark[][] => Array.from({ length: n }, () => new Array<Mark>(n).fill(0));

/** Moon Camp free play: one board after another, forever (500 boards, then they come back turned and recoloured). */
export function MoonCampScreen() {
  const { level, advance } = useMoonProgress();
  if (level === null) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }} />;
  return <MoonCampGame level={level} advance={advance} />;
}

function MoonCampGame({ level, advance }: { level: number; advance: () => void }) {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, titleFont, heavyFont, isRTL, lang } = useI18n();
  const { wallet, spendHelper, addHelper, countGame, claimBox } = useWallet();
  const idx = level;
  const lv = useMemo(() => getLevel(idx), [idx]);
  const { n, reg, sol } = lv;

  const [marks, setMarks] = useState<Mark[][]>(() => blank(n));
  const [order, setOrder] = useState<number[]>([]);
  const [hearts, setHearts] = useState(HEARTS);
  const [mistake, setMistake] = useState<Mistake | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const boxDue = useRef(false);
  const mistakeId = useRef(0);
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const orderRef = useRef(order);
  orderRef.current = order;

  // new level: fresh board
  useEffect(() => {
    setMarks(blank(n));
    setOrder([]);
    setHearts(HEARTS);
    setMistake(null);
  }, [idx, n]);

  const showToast = (text: string) => {
    const id = Date.now();
    setToast({ id, text });
    setTimeout(() => setToast((tt) => (tt && tt.id === id ? null : tt)), 1600);
  };

  const won = order.length === n;
  const winNow = useCallback(() => {
    play('win');
    buzz('success');
    boxDue.current = countGame();
    setTimeout(() => setOverlay({ kind: 'win' }), 650);
  }, [countGame]);

  const placeCorrect = (r: number, c: number) => {
    edit((m) => { m[r][c] = 2; });
    const next = [...orderRef.current, reg[r][c]];
    orderRef.current = next;
    setOrder(next);
    if (next.length === n) winNow();
  };

  /** Board changes go through here so quick events in a row never overwrite each other. */
  const edit = (f: (m: Mark[][]) => void) => {
    const m = marksRef.current.map((row) => [...row]);
    f(m);
    marksRef.current = m;
    setMarks(m);
    return m;
  };
  const onToggle = ([r, c]: Cell) => {
    const m = edit((mm) => { mm[r][c] = mm[r][c] === 1 ? 0 : 1; });
    play(m[r][c] === 1 ? 'mark' : 'tap');
    buzz('light');
  };
  const onPaint = (cells: Cell[], to: 0 | 1) => {
    edit((m) => { for (const [r, c] of cells) if (m[r][c] !== 2) m[r][c] = to; });
    play(to ? 'mark' : 'tap');
  };
  const onPlace = ([r, c]: Cell) => {
    if (sol[r] === c) {
      play('place');
      buzz('medium');
      placeCorrect(r, c);
      return;
    }
    // wrong: little motion + vibration + sound, lose a heart, the tile ends up marked X
    play('wrong');
    buzz('error');
    mistakeId.current += 1;
    setMistake({ id: mistakeId.current, r, c, face: lv.faces[reg[r][c]] });
    const left = hearts - 1;
    setHearts(left);
    setTimeout(() => {
      setMistake(null);
      edit((m) => { if (m[r][c] !== 2) m[r][c] = 1; });
      if (left <= 0) setOverlay({ kind: 'hearts' });
    }, 820);
  };

  /** Runs a helper; returns false when it has nothing to do (then it is not used up). */
  const runHelper = (h: HelperId): boolean => {
    const m = marksRef.current.map((row) => [...row]);
    if (h === 'reveal') {
      const rows = sol.map((c, r) => r).filter((r) => m[r][sol[r]] !== 2);
      if (!rows.length) return false;
      const r = rows[Math.floor(Math.random() * rows.length)];
      play('helper');
      placeCorrect(r, sol[r]);
      return true;
    }
    if (h === 'fix') {
      const wrong = wrongXs(n, sol, m);
      if (!wrong.length) { showToast(t('noWrongX')); return false; }
      const [r, c] = wrong[Math.floor(Math.random() * wrong.length)];
      edit((mm) => { mm[r][c] = 0; });
      play('helper');
      return true;
    }
    const cells = scan(n, reg, sol, m);
    if (!cells.length) return false;
    edit((mm) => { for (const [r, c] of cells) mm[r][c] = 1; });
    play('helper');
    return true;
  };
  const pressHelper = (h: HelperId) => {
    if (won) return;
    buzz('light');
    if (wallet.helpers[h] <= 0) { setOverlay({ kind: 'helperAd', h }); return; }
    if (runHelper(h)) spendHelper(h);
  };

  const restart = () => {
    setMarks(blank(n));
    setOrder([]);
    setHearts(HEARTS);
    setOverlay(null);
  };
  const goNext = () => {
    if (boxDue.current) {
      boxDue.current = false;
      setOverlay({ kind: 'box', prize: rollBox() });
      return;
    }
    setOverlay(null);
    advance();
  };

  // ---------- layout ----------
  const topY = Math.max(34 * k, insets.top + 6 * k);
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  const areaTop = topY + 96 * k;
  const areaH = H - areaTop - bottomPad;
  const rowH = 52 * k;
  const helpH = 92 * k;
  const gapV = 20 * k;
  const boardSize = Math.min(W - 28 * k, areaH - rowH - helpH - gapV * 2, 640);
  const stackH = rowH + helpH + boardSize + gapV * 2;
  const stackTop = areaTop + Math.max(0, (areaH - stackH) / 2.4);
  const rowW = Math.min(boardSize, 360 * k + n * 4 * k);
  const slot = Math.min(36 * k, (rowW - 24 * k) / n - 5 * k);

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />

      {/* header: back, Level N, settings; hearts under the title */}
      <View style={{ position: 'absolute', top: topY, left: 18 * k, right: 18 * k, height: 44 * k, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <RoundButton k={k} label={t('back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Svg width={22 * k} height={22 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownMid} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}>
            <Path d="M15 5l-7 7 7 7" />
          </Svg>
        </RoundButton>
        <RoundButton k={k} label={t('settings')} onPress={() => setOverlay({ kind: 'settings' })}>
          <Svg width={24 * k} height={24 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownMid} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Circle cx={12} cy={12} r={3} />
            <Path d={COG} />
          </Svg>
        </RoundButton>
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', top: topY - 2 * k, left: 70 * k, right: 70 * k, alignItems: 'center' }}>
        <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 30 * k, lineHeight: (lang === 'ar' ? 44 : 40) * k, color: C.brownDark, includeFontPadding: false }}>
          {`${t('level')} ${lv.number}`}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: (lang === 'ar' ? 0 : 4) * k }}>
          {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={i < hearts} size={28} />)}
        </View>
      </View>

      {/* stamp row: fills with a face for each correct stamp */}
      <View style={{ position: 'absolute', top: stackTop, left: (W - rowW) / 2, width: rowW, height: rowH, borderRadius: rowH / 2, backgroundColor: C.cream, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 5 * k, boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
        {Array.from({ length: n }, (_, i) =>
          i < order.length ? (
            <Animated.View key={`f${i}-${order[i]}`} entering={ZoomIn.springify().damping(10)} style={{ width: slot, height: slot }}>
              <Image source={FACES[lv.faces[order[i]]]} style={{ width: slot, height: slot }} contentFit="contain" transition={0} />
            </Animated.View>
          ) : (
            <View key={`d${i}`} style={{ width: slot * 0.82, height: slot * 0.82, marginHorizontal: slot * 0.09, borderRadius: slot, backgroundColor: '#E8D3B6' }} />
          ),
        )}
      </View>

      {/* board */}
      <View style={{ position: 'absolute', top: stackTop + rowH + gapV, left: (W - boardSize) / 2 }}>
        <Board
          k={k}
          size={boardSize}
          n={n}
          reg={reg}
          colors={lv.colors}
          faces={lv.faces}
          marks={marks}
          mistake={mistake}
          locked={!!overlay || won || hearts <= 0}
          onToggle={onToggle}
          onPlace={onPlace}
          onPaint={onPaint}
        />
        {toast ? (
          <Animated.View key={toast.id} entering={FadeIn.duration(150)} exiting={FadeOut.duration(200)} pointerEvents="none" style={{ position: 'absolute', top: -18 * k, alignSelf: 'center', backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 4 * k }}>
            <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 22) * k, color: C.cream }}>{toast.text}</Text>
          </Animated.View>
        ) : null}
      </View>

      {/* helpers */}
      <View style={{ position: 'absolute', top: stackTop + rowH + gapV * 2 + boardSize, left: 0, right: 0, height: helpH, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 28 * k }}>
        {HELPERS.map((h) => (
          <HelperButton key={h} k={k} h={h} count={wallet.helpers[h]} label={t(h)} isRTL={isRTL} onPress={() => pressHelper(h)} />
        ))}
      </View>

      {/* sheets */}
      {overlay?.kind === 'settings' ? <SettingsSheet k={k} onClose={() => setOverlay(null)} /> : null}
      {overlay?.kind === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('heartForAd')} icon={<AdBadge k={k} />} onPress={() => setOverlay({ kind: 'ad', then: () => { play('heart'); setHearts(1); setOverlay(null); } })} />
          <BigButton k={k} tone="cream" label={t('restart')} onPress={restart} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'helperAd' ? (
        <Sheet k={k} onClose={() => setOverlay(null)}>
          <SheetTitle k={k}>{t(overlay.h)}</SheetTitle>
          <Image source={HELPER_ART[overlay.h]} style={{ width: 96 * k, height: 96 * k, alignSelf: 'center' }} contentFit="contain" />
          <BigButton
            k={k}
            tone="yellow"
            label={t('helperForAd')}
            icon={<AdBadge k={k} />}
            onPress={() => {
              const h = overlay.h;
              setOverlay({ kind: 'ad', then: () => { setOverlay(null); if (!runHelper(h)) addHelper(h, 1); } });
            }}
          />
          <BigButton k={k} tone="cream" label={t('close')} onPress={() => setOverlay(null)} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'ad' ? <AdStub k={k} onDone={() => overlay.then()} /> : null}
      {overlay?.kind === 'win' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('campDone')}</SheetTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 * k }}>
            {lv.faces.map((f, i) => (
              <Animated.View key={f} entering={ZoomIn.delay(80 + i * 70).springify().damping(10)}>
                <Image source={FACES[f]} style={{ width: 44 * k, height: 44 * k }} contentFit="contain" />
              </Animated.View>
            ))}
          </View>
          <BigButton k={k} label={t('next')} onPress={goNext} />
        </Sheet>
      ) : null}
      {overlay?.kind === 'box' ? (
        <BoxSheet
          k={k}
          prize={overlay.prize}
          onCollect={() => {
            claimBox(overlay.prize);
            setOverlay(null);
            advance();
          }}
        />
      ) : null}
    </View>
  );
}

function HelperButton({ k, h, count, label, isRTL, onPress }: { k: number; h: HelperId; count: number; label: string; isRTL: boolean; onPress: () => void }) {
  const { lang } = useI18n();
  const size = 76 * k;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${count}`} onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: size, height: size, borderRadius: 24 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
        <Image source={HELPER_ART[h]} style={{ width: size * 0.8, height: size * 0.8 }} contentFit="contain" transition={0} />
      </View>
      <View style={{ position: 'absolute', top: -7 * k, [isRTL ? 'left' : 'right']: -7 * k, minWidth: 28 * k, height: 28 * k, borderRadius: 14 * k, paddingHorizontal: 6 * k, backgroundColor: count > 0 ? RED : C.brownMid, borderWidth: 2.5 * k, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        {count > 0 ? (
          <Text style={{ fontFamily: 'Baloo2_800ExtraBold', fontSize: 15 * k, lineHeight: (lang === 'ar' ? 20 : 20) * k, color: '#FFFFFF', includeFontPadding: false }}>{count}</Text>
        ) : (
          <Svg width={12 * k} height={12 * k} viewBox="0 0 12 12"><Path d="M3 1.5v9l7.5-4.5z" fill="#FFFFFF" /></Svg>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' },
});
