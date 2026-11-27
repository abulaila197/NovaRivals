import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModeButton } from '@/components/ModeButton';
import { SettingsButton } from '@/components/SettingsButton';
import { SparksPill } from '@/components/SparksPill';
import { StampButton } from '@/components/StampButton';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/strings';
import type { ModeKey } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../../assets/images/backdrop.jpg');
const LOGO = require('../../../assets/images/logo-shadow.png');
const HERO = require('../../../assets/images/hero-sovereign.png');
const STAMPS = {
  characters: require('../../../assets/stamps/bibo-shadow.png'),
  quests: require('../../../assets/stamps/quests-shadow.png'),
  shop: require('../../../assets/stamps/shop-shadow.png'),
  signatures: require('../../../assets/stamps/signatures-shadow.png'),
};

// Picture ratios
const LOGO_AR = 806 / 837; // logo with its baked shadow (16 dp padding around a 148 dp logo)
const HERO_AR = 534 / 767;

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
  const { k, colW, colX, spareH } = useFrame();
  const { t, isRTL } = useI18n();
  const insets = useSafeAreaInsets();

  const topY = Math.max(34 * k, insets.top + 6 * k);
  const topShift = topY - 34 * k;
  const midY = spareH / 2; // added to every middle-group y
  const bottomY = Math.max(88 * k, insets.bottom + 40 * k);

  // Side margin for the stamps: 14 on the phone frame, a little more air on wide screens.
  const sideX = Math.max(14 * k, colW * 0.035);
  // Mode buttons: full width on phones (350 of 390), about 72% of the width on tablets.
  const btnW = Math.min(colW - 40 * k, Math.max(350 * k, colW * 0.72));

  const logoW = 180 * k;
  const heroH = 336 * k;
  const heroW = heroH * HERO_AR;

  const leftStamps = [
    { key: 'characters' as const, label: t('characters') },
    { key: 'quests' as const, label: t('quests') },
  ];
  const rightStamps = [
    { key: 'shop' as const, label: t('shop') },
    { key: 'signatures' as const, label: t('signatures') },
  ];
  // Arabic mirrors the screen: the two stamp columns swap sides.
  const [startCol, endCol] = isRTL ? [rightStamps, leftStamps] : [leftStamps, rightStamps];

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />

      <View style={[s.col, { left: colX, width: colW }]}>
        {/* hero character (fade into the buttons is baked into the picture) */}
        <Image
          source={HERO}
          style={{ position: 'absolute', top: 258 * k + midY, left: (colW - heroW) / 2, width: heroW, height: heroH }}
          contentFit="contain"
          transition={0}
          accessibilityIgnoresInvertColors
        />

        {/* logo */}
        <Image
          source={LOGO}
          style={{ position: 'absolute', top: (70 - 16) * k + topShift, left: (colW - logoW) / 2, width: logoW, height: logoW * LOGO_AR }}
          contentFit="contain"
          transition={0}
          accessibilityLabel="Nova Rivals"
        />

        {/* top row: Sparks + settings */}
        <View style={[s.topRow, { top: topY, left: 18 * k, right: 18 * k, flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <SparksPill value={85} max={100} k={k} />
          <SettingsButton k={k} />
        </View>

        {/* side stamps */}
        <View style={[s.side, { top: 226 * k + midY, left: sideX, gap: 18 * k }]}>
          {startCol.map((b) => (
            <StampButton key={b.key} k={k} source={STAMPS[b.key]} label={b.label} />
          ))}
        </View>
        <View style={[s.side, { top: 226 * k + midY, right: sideX, gap: 18 * k }]}>
          {endCol.map((b) => (
            <StampButton key={b.key} k={k} source={STAMPS[b.key]} label={b.label} />
          ))}
        </View>

        {/* mode buttons */}
        <View style={[s.modes, { bottom: bottomY, left: (colW - btnW) / 2, width: btnW, gap: 10 * k }]}>
          {MODES.map((m) => (
            <ModeButton key={m.key} k={k} mode={m.key} label={t(m.label)} />
          ))}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3E5CC' },
  col: { position: 'absolute', top: 0, bottom: 0 },
  topRow: { position: 'absolute', justifyContent: 'space-between', alignItems: 'center', zIndex: 9 },
  side: { position: 'absolute', zIndex: 7 },
  modes: { position: 'absolute', zIndex: 8 },
});
