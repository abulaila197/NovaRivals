import { MODE_ROUTE, openMode } from '@/features/loading/ModeLoading';
import { Socials } from './Socials';
import { MenuLayers, openMenu, type MenuName } from '@/features/menu/layers';
import { CharactersGrid } from '@/features/characters/CharactersGrid';
import { AlbumsScreen } from '@/features/albums/AlbumsScreen';
import { AdminScreen } from '@/features/admin/AdminScreen';
import { ShopScreen } from '@/features/shop/ShopScreen';
import { QuestsScreen } from '@/features/quests/QuestsScreen';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated, { Easing, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModeButton } from '@/components/ModeButton';
import { SettingsButton } from '@/components/SettingsButton';
import { SparksPill } from '@/components/SparksPill';
import { LevelBadge, LevelSheet } from '@/features/level/LevelBadge';
import { LangButton } from '@/components/LangButton';
import { STAMP_W, StampButton } from '@/components/StampButton';
import { CHAR_BY_ID } from '@/features/characters/data';
import { useQuests } from '@/features/quests/store';
import { useAlbums } from '@/features/albums/store';
import { usePlayer } from '@/features/characters/store';
import { SettingsSheet } from '@/features/game/ui';
import { useGameProgress } from '@/features/games/progress';
import { play } from '@/features/sound';
import { splashUp, useBootDone } from '@/features/start/boot';
import { SparksVisible } from '@/features/game/sparks';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import type { ModeKey } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { HEROES } from './heroes';
import { EASE, IntroFx, T, useProgress, useReduceMotion, type LogoPlace } from './intro';

const BACKDROP = require('../../../assets/images/backdrop.webp');
const LOGO = require('../../../assets/images/logo-shadow.webp');
const STAMPS = {
  characters: require('../../../assets/stamps/bibo-shadow.webp'),
  quests: require('../../../assets/stamps/quests-shadow.webp'),
  shop: require('../../../assets/stamps/shop-shadow.webp'),
  albums: require('../../../assets/stamps/albums-shadow.webp'),
};

/** Where each side stamp leads. */
const OPEN: Partial<Record<keyof typeof STAMPS, () => void>> = {
  characters: () => openMenu('characters', '/characters'),
  albums: () => openMenu('albums', '/albums'),
  quests: () => openMenu('quests', '/quests'),
  shop: () => openMenu('shop', '/shop'),
};


// Picture ratios
const LOGO_AR = 806 / 837; // logo with its baked shadow (16 dp padding around a 148 dp logo)
/** The logo is this much bigger in the middle of the screen during the intro than at its home spot. */
const INTRO_SCALE = 260 / 148;

/** the menu pages Home keeps built (features/menu/layers): fixed render functions, so a page never redraws because
 *  a layer opened or closed */
const PAGES: Record<MenuName, () => ReactNode> = {
  characters: () => <CharactersGrid />,
  albums: () => <AlbumsScreen />,
  shop: () => <ShopScreen />,
  quests: () => <QuestsScreen />,
  admin: () => <AdminScreen />,
};

const MODES: { key: ModeKey; label: StringKey }[] = [
  { key: 'free', label: 'modeFree' },
  { key: 'league', label: 'modeLeague' },
  { key: 'tournament', label: 'modeTournament' },
  { key: 'race', label: 'modeRace' },
];

/**
 * Home (approved preview v8). Laid out on a 390 x 844 frame in three groups:
 * top (Sparks, settings, logo) sticks to the top, the middle (hero + side stamps) takes half of any spare height,
 * and the mode buttons stick to the bottom. On tablets everything spreads to the real screen edges (Yazan 2026-11-27):
 * corners and side stamps sit at the edges, logo and hero grow with the height, the mode buttons stay stacked but wider.
 */
export function HomeScreen() {
  // a kept menu page fully over Home: Home is hidden under it, so the phone does not draw both
  const [covered, setCovered] = useState(false);
  const { k, colW, colX, spareH } = useFrame();
  const { t, isRTL, heavyFont, lang } = useI18n();
  const insets = useSafeAreaInsets();

  // Intro A plays the moment the NOVA splash leaves (Dec 22, Yazan: the splash has no fade in or out); reduce-motion skips it.
  const bootDone = useBootDone();
  const reduce = useReduceMotion();
  const skip = reduce === true;
  const run = bootDone && reduce === false;
  // reduce motion: no intro, so the splash leaves as soon as start-up is done
  useEffect(() => { if (bootDone && skip) splashUp.value = 0; }, [bootDone, skip]);
  const slam = useProgress(run, T.slam, T.slamDur, EASE.slam, skip);
  const shake = useProgress(run, T.shake, 320, Easing.linear, skip);
  const shine = useProgress(run, T.shine, 1100, Easing.linear, skip);
  const glide = useProgress(run, T.glide, T.glideDur, EASE.inOut, skip);
  const uiTop = useProgress(run, T.ui, 420, EASE.out, skip);
  const uiHero = useProgress(run, T.ui + 80, 560, EASE.out, skip);
  const uiSide = useProgress(run, T.ui + 180, 480, EASE.out, skip);
  const uiM0 = useProgress(run, T.ui + 240, 460, EASE.out, skip);
  const uiM1 = useProgress(run, T.ui + 310, 460, EASE.out, skip);
  const uiM2 = useProgress(run, T.ui + 380, 460, EASE.out, skip);
  const uiM3 = useProgress(run, T.ui + 450, 460, EASE.out, skip);
  const uiModes = [uiM0, uiM1, uiM2, uiM3];
  const [done, setDone] = useState(false);
  const [settings, setSettings] = useState(false);
  const [levelOpen, setLevelOpen] = useState(false);
  useEffect(() => {
    if (skip) setDone(true);
    if (!run) return;
    const id = setTimeout(() => setDone(true), T.ui + 950);
    return () => clearTimeout(id);
  }, [run, skip]);

  const topY = Math.max(34 * k, insets.top + 6 * k);
  const topShift = topY - 34 * k;
  const midY = spareH / 2; // added to every middle-group y
  // social icons sit just above the phone's own buttons / gesture bar, the mode buttons above them
  const socialsY = Math.max(14 * k, insets.bottom + 6 * k);
  const bottomY = Math.max(88 * k, insets.bottom + 40 * k, socialsY + 52 * k);

  // Side margin for the stamps: 14 on the phone frame, a little more air on wide screens.
  const sideX = Math.max(14 * k, colW * 0.035);
  // Mode buttons reach to the middle of the side stamp columns (Yazan 2026-11-27), on every screen size.
  const btnW = colW - 2 * (sideX + (STAMP_W / 2) * k);

  const logoW = 180 * k;
  const logoH = logoW * LOGO_AR;
  const logoTop = (70 - 16) * k + topShift;
  // The player's main character, from its full art with the fade into the buttons baked in (tools/make_heroes.py).
  // Every character stands on the same feet line at its agreed height, so big ones (Bulwark) stay big.
  const { player, ready, charState } = usePlayer();
  // before the first game home shows Sovereign; after it, the player's main (Bibo first) (Yazan 2026-11-27)
  const mainId = !player.firstGame ? 'sovereign' : player.main && player.main in CHAR_BY_ID ? player.main : 'bibo';
  // shown in its picked skin (Classic = the main photo), never with a weapon (Yazan 2026-11-27)
  const skinId = player.firstGame ? charState(mainId).skin : 'classic';
  // League, Tournament and Co-op open after 5 Free play levels (Yazan 2026-11-28); How to play now lives in each game
  const { level: moonLevel } = useGameProgress('moon-camp');
  const modesOpen = (moonLevel ?? 0) >= 5;
  const [lockNote, setLockNote] = useState(0);
  useEffect(() => {
    if (!lockNote) return;
    const id = setTimeout(() => setLockNote(0), 2200);
    return () => clearTimeout(id);
  }, [lockNote]);

  const hero = HEROES[`${mainId}-${skinId}`] ?? HEROES[mainId];
  const heroW = hero.w * hero.s * k;
  const heroH = hero.h * hero.s * k;
  // where the sabers cross and the logo slams in (design y 430 / 414, moved with the middle group)
  const crossY = 430 * k + midY;
  const introDY = 414 * k + midY - (logoTop + logoH / 2);

  const logoSt = useAnimatedStyle(() => {
    const sc = interpolate(slam.value, [0, 0.42, 0.7, 1], [2.3, 0.9, 1.05, 1]);
    return {
      opacity: interpolate(slam.value, [0, 0.42], [0, 1], 'clamp'),
      transform: [{ translateY: introDY * (1 - glide.value) }, { scale: (INTRO_SCALE + (1 - INTRO_SCALE) * glide.value) * sc }],
    };
  });
  const shakeSt = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(shake.value, [0, 0.2, 0.4, 0.6, 0.8, 1], [0, -5, 5, -3, 2, 0]) * k },
      { translateY: interpolate(shake.value, [0, 0.2, 0.4, 0.6, 0.8, 1], [0, 4, -3, 2, -1, 0]) * k },
    ],
  }));
  // the logo light (Yazan 2026-12-20: a sweep kept inside the logo + 2 small rings behind it) is drawn by IntroFx
  const logoPlace = useMemo<LogoPlace>(
    () => ({ cx: colX + colW / 2, cy: logoTop + logoH / 2, w: logoW, h: logoH, dy: introDY, s0: INTRO_SCALE, slam, glide, shine }),
    [colX, colW, logoTop, logoH, logoW, introDY, slam, glide, shine],
  );
  const topSt = useAnimatedStyle(() => ({ opacity: uiTop.value }));
  const heroSt = useAnimatedStyle(() => ({ opacity: uiHero.value }));
  const startSideSt = useAnimatedStyle(() => ({ opacity: Math.min(1, uiSide.value) }));
  const endSideSt = useAnimatedStyle(() => ({ opacity: Math.min(1, uiSide.value) }));
  // Once the intro is over, Home's final look is plain React styles (Dec 22, Yazan's screenshot: after leaving the app and
  // coming back, Home showed only the social buttons): Android can rebuild the screen's views from React's own styles,
  // which still held the intro's first frame (everything at opacity 0), so a finished intro must not live only in
  // animated values.
  const fin = done ? SETTLED : null;

  const { waiting } = useAlbums();
  const { claimable } = useQuests();
  const badgeOf = (key: string) => (key === 'albums' ? waiting : key === 'quests' ? claimable : undefined);
  const leftStamps = [
    { key: 'characters' as const, label: t('characters') },
    { key: 'quests' as const, label: t('quests') },
  ];
  const rightStamps = [
    { key: 'shop' as const, label: t('shop') },
    { key: 'albums' as const, label: t('albums') },
  ];
  // Arabic mirrors the screen: the two stamp columns swap sides.
  const [startCol, endCol] = isRTL ? [rightStamps, leftStamps] : [leftStamps, rightStamps];

  return (
    <View style={s.root}>
      <View style={[StyleSheet.absoluteFill, covered ? { opacity: 0 } : null]} pointerEvents={covered ? 'none' : 'box-none'}>
      <Animated.View style={[{ position: 'absolute', top: -8 * k, bottom: -8 * k, left: -8 * k, right: -8 * k }, fin ?? shakeSt]}>
        <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      </Animated.View>

      <View style={[s.col, { left: colX, width: colW }]} pointerEvents={done ? 'auto' : 'none'}>
        {/* hero = the player's main character (fade into the buttons is baked into each picture); waits for the saved pick */}
        {ready ? (
          <Animated.View style={[{ position: 'absolute', top: hero.top * k + midY, left: colW / 2 - hero.cx * hero.s * k, width: heroW, height: heroH }, fin ?? heroSt]}>
            <Image source={hero.src} style={{ width: heroW, height: heroH }} contentFit="fill" transition={0} accessibilityIgnoresInvertColors />
          </Animated.View>
        ) : null}

        {/* logo */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: logoTop, left: (colW - logoW) / 2, width: logoW, height: logoH, zIndex: 20 }, fin ?? logoSt]}>
          <Image source={LOGO} style={{ width: logoW, height: logoH }} contentFit="contain" transition={0} accessibilityLabel="Nova Rivals" />
        </Animated.View>

        {/* top row: Sparks + settings */}
        <Animated.View style={[s.topRow, { top: topY, left: 18 * k, right: 18 * k, flexDirection: isRTL ? 'row-reverse' : 'row' }, fin ?? topSt]}>
          <SparksVisible.Provider value={!covered}><SparksPill k={k} /></SparksVisible.Provider>
          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 * k }}>
            <LevelBadge k={k} onPress={() => setLevelOpen(true)} />
            <LangButton k={k} />
            <SettingsButton k={k} onPress={() => setSettings(true)} />
          </View>
        </Animated.View>

        {/* side stamps */}
        <Animated.View style={[s.side, { top: 226 * k + midY, left: sideX, gap: 18 * k }, fin ?? startSideSt]}>
          {startCol.map((b) => (
            <StampButton key={b.key} k={k} source={STAMPS[b.key]} label={b.label} onPress={OPEN[b.key]} badge={badgeOf(b.key)} />
          ))}
        </Animated.View>
        <Animated.View style={[s.side, { top: 226 * k + midY, right: sideX, gap: 18 * k }, fin ?? endSideSt]}>
          {endCol.map((b) => (
            <StampButton key={b.key} k={k} source={STAMPS[b.key]} label={b.label} onPress={OPEN[b.key]} badge={badgeOf(b.key)} />
          ))}
        </Animated.View>

        {/* mode buttons */}
        <View style={[s.modes, { bottom: bottomY, left: (colW - btnW) / 2, width: btnW, gap: 10 * k }]}>
          {lockNote ? (
            <Animated.View key={lockNote} entering={appear()} exiting={disappear()} style={{ position: 'absolute', bottom: '100%', left: 0, right: 0, alignItems: 'center', marginBottom: 10 * k }}>
              <View style={{ backgroundColor: 'rgba(58,30,16,0.88)', borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 6 * k }}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: '#FFF8EC' }}>{t('modesLocked')}</Text>
              </View>
            </Animated.View>
          ) : null}
          {MODES.map((m, i) => {
            const locked = m.key !== 'free' && !modesOpen;
            return (
              <ModeRise key={m.key} p={uiModes[i]} k={k} done={done}>
                <ModeButton k={k} h={52} mode={m.key} label={t(m.label)} locked={locked} onPress={() => { if (locked) { play('wrong'); setLockNote(Date.now()); } else openMode(m.key, () => router.push(MODE_ROUTE[m.key] as never)); }} />
              </ModeRise>
            );
          })}
        </View>
        <Socials k={k} bottom={socialsY} />
      </View>
      {/* mounted under the splash (it warms its drawing there), plays when the intro runs */}
      {!done ? <IntroFx k={k} cx={colX + colW / 2} cy={crossY} run={run} logo={logoPlace} /> : null}
      {settings ? <SettingsSheet k={k} onClose={() => setSettings(false)} /> : null}
      {levelOpen ? <LevelSheet k={k} onClose={() => setLevelOpen(false)} /> : null}
      </View>
      <MenuLayers pages={PAGES} onCover={setCovered} />
    </View>
  );
}

function ModeRise({ p, k, done, children }: { p: SharedValue<number>; k: number; done: boolean; children: ReactNode }) {
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) }));
  return <Animated.View style={done ? SETTLED : st}>{children}</Animated.View>;
}

/** Home's look once the intro is over (see HomeScreen: fin) */
const SETTLED = { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3E5CC' },
  col: { position: 'absolute', top: 0, bottom: 0 },
  topRow: { position: 'absolute', justifyContent: 'space-between', alignItems: 'center', zIndex: 9 },
  side: { position: 'absolute', zIndex: 7 },
  modes: { position: 'absolute', zIndex: 8 },
});
