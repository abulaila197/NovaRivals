import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stars } from '@/components/Stars';
import { TopBar } from '@/components/TopBar';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { usePageExit, SubLayer } from '@/features/menu/layers';
import { CharacterDetail } from './CharacterDetail';
import { CHARACTERS, type CharDef, type CharId } from './data';
import { usePlayer } from './store';

// the grid hiding/showing under it must not redraw the character page
const Detail = memo(CharacterDetail);

const BACKDROP = require('../../../assets/images/backdrop.webp');
// the lock glyph as a ready-made picture (Dec 20: one vector view per locked tile was costly to build)
const LOCK = require('../../../assets/images/ui/lock.png');

export function LockBadge({ k, size = 24 }: { k: number; size?: number }) {
  return (
    <View style={{ width: size * k, height: size * k, borderRadius: (size / 2) * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${1 * k}px 0px rgba(90,52,32,0.175)` }}>
      <Image source={LOCK} style={{ width: 13 * k, height: 15 * k }} contentFit="contain" transition={0} />
    </View>
  );
}

export function PriceTag({ k, text, green }: { k: number; text: string; green?: boolean }) {
  const { heavyFont } = useI18n();
  return (
    <View style={{ backgroundColor: green ? '#76B761' : '#E46F73', borderRadius: 8 * k, paddingHorizontal: 6 * k }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 10.5 * k, lineHeight: 16 * k, color: '#fff', includeFontPadding: false }}>{text}</Text>
    </View>
  );
}

export function ProgressBar({ k, value, width = 46 }: { k: number; value: number; width?: number }) {
  const { isRTL } = useI18n(); // fills from the right in Arabic
  return (
    <View style={{ width: width * k, height: 6 * k, borderRadius: 3 * k, backgroundColor: '#E2CDB0', overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
      <View style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, height: '100%', backgroundColor: '#76B761' }} />
    </View>
  );
}

const Cell = memo(function Cell({ c, k, w, onOpen }: { c: CharDef; k: number; w: number; onOpen?: (id: CharId) => void }) {
  const { t, lang, heavyFont } = useI18n();
  const { player, charState } = usePlayer();
  const owned = player.owned.includes(c.id);
  const paid = !owned && c.unlock.kind === 'paid';
  const locked = !owned && !paid;
  const label = (owned && charState(c.id).name) || c.name[lang];
  const steps = c.unlock.kind === 'mission' ? c.unlock.steps : 1;
  const d = 76 * k;
  const pad = 8 * k; // baked shadow padding
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => (onOpen ? onOpen(c.id) : router.push({ pathname: '/characters/[id]', params: { id: c.id } }))}
      style={({ pressed }) => ({ width: w, alignItems: 'center', gap: 3 * k, transform: [{ scale: pressed ? 0.95 : 1 }] })}
    >
      <View style={{ width: d, height: d }}>
        <Image source={locked ? c.grey : c.stamp} style={{ width: d + 2 * pad, height: d + 2 * pad, margin: -pad }} contentFit="contain" transition={0} />
        {locked ? (
          <View style={{ position: 'absolute', right: -2 * k, bottom: -2 * k }}>
            <LockBadge k={k} />
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: 18 * k, color: locked ? C.brownSoft : C.brownMid, includeFontPadding: false, maxWidth: w - 4 * k }}>{label}</Text>
      <Stars n={c.stars} size={11} k={k} />
      {locked ? <ProgressBar k={k} value={(player.progress[c.id] ?? 0) / steps} /> : null}
      {paid && c.unlock.kind === 'paid' ? <PriceTag k={k} text={t('shop')} /> : null}
    </Pressable>
  );
});

/** Characters, step 1 (Yazan picked "grid first, then detail" 2026-11-27): all 13 stamps in a grid. */
export function CharactersGrid() {
  const { k, W } = useFrame();
  const { t, isRTL } = useI18n();
  const insets = useSafeAreaInsets();
  const { H } = useFrame();
  // One row per star rank (1 to 5), weakest at the top.
  const tiers = [1, 2, 3, 4, 5].map((n) => CHARACTERS.filter((c) => c.stars === n)).filter((r) => r.length);
  const cols = Math.max(3, ...tiers.map((r) => r.length));
  const side = 18 * k;
  const cellW = (W - 2 * side) / cols;
  const top = Math.max(34 * k, insets.top + 6 * k) + 72 * k;
  // Shrink the stamps so all ranks fit on one screen without scrolling.
  const ROW = 146; // design height of one row incl. gap
  const avail = H - top - insets.bottom - 16 * k;
  const g = Math.max(0.6, Math.min(avail / (tiers.length * ROW * k), cellW / (100 * k), 0.86));
  const kc = k * g;
  // Kept page (Home's Characters layer): ONE character page stays built under the grid and is reused for every
  // character (Dec 20: opening each one built a whole new page). Built ahead with the Home character.
  const inLayer = !!usePageExit();
  const { player } = usePlayer();
  const [detail, setDetail] = useState<CharId>((player.main ?? 'bibo') as CharId);
  const [shown, setShown] = useState(false);
  const [gridHidden, setGridHidden] = useState(false);
  const openDetail = useCallback((id: CharId) => {
    setDetail(id);
    // fade in once the new character's page is on screen (two frames), so the fade never waits on the switch
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  }, []);
  const closeDetail = useCallback(() => setShown(false), []);
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <View style={[StyleSheet.absoluteFill, { opacity: gridHidden ? 0 : 1 }]}>
      <ScrollView contentContainerStyle={{ paddingTop: top, paddingBottom: insets.bottom + 30 * k, paddingHorizontal: side }}>
        <View style={{ gap: 16 * kc }}>
          {tiers.map((row, i) => (
            <View key={i} style={{ flexDirection: isRTL ? 'row-reverse' : 'row' }}>
              {row.map((c) => (
                <Cell key={c.id} c={c} k={kc} w={cellW} onOpen={inLayer ? openDetail : undefined} />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
      <TopBar k={k} title={t('characters')} band />
      </View>
      {inLayer ? (
        <SubLayer shown={shown} onClose={closeDetail} onShown={setGridHidden}>
          <Detail id={detail} />
        </SubLayer>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
