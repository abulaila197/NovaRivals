import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

import { Stars } from '@/components/Stars';
import { TopBar } from '@/components/TopBar';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { LockBadge, PriceTag, ProgressBar } from './CharactersGrid';
import { CHAR_BY_ID, COLOURS, SKINS, WEAPONS, type CharId, type LookItem } from './data';
import { NameSheet } from './NameSheet';
import { usePlayer } from './store';
import { WeaponArt } from './WeaponArt';

const BACKDROP = require('../../../assets/images/backdrop.jpg');
const tintOf = (i: number) => (i > 0 ? COLOURS[i] : undefined);
type Tab = 'skins' | 'weapons' | 'colours';

/**
 * Characters, step 2: one character's page (preview characters-v1, layout B).
 * Big character on a soft spotlight, nameplate (tap to rename), score, then Skins / Weapons / Colours tabs.
 * Skins and weapons are placeholders until the Flow art; colour recolouring comes with the colour masks.
 */
export function CharacterDetail({ id }: { id: CharId }) {
  const c = CHAR_BY_ID[id];
  const { k, W, spareH } = useFrame();
  const { t, lang, isRTL, titleFont, heavyFont, bodyFont } = useI18n();
  const { player, charState, update, setMain } = usePlayer();
  const [tab, setTab] = useState<Tab>('weapons');
  const [naming, setNaming] = useState(false);
  if (!c) return null;

  const owned = player.owned.includes(id);
  const paid = !owned && c.unlock.kind === 'paid';
  const st = charState(id);
  const name = (owned && st.name) || c.name[lang];
  const midY = spareH / 2;

  // stand every character at the same body height (head to feet), feet on one line
  const feetY = 430 * k + midY;
  const bodyH = 270 * k * c.mult;
  const sc = bodyH / (c.feet - c.head);
  const imgW = c.w * sc;
  const imgH = c.h * sc;
  const imgTop = feetY - c.feet * sc;
  const side = 20 * k;
  const contentW = W - 2 * side;
  const row = isRTL ? 'row-reverse' : 'row';

  const tiles = (items: LookItem[], kind: 'skin' | 'weapon') => (
    <View style={{ flexDirection: row, gap: 10 * k }}>
      {items.map((it) => {
        const on = (kind === 'skin' ? st.skin : st.weapon) === it.id;
        const free = it.unlock === 'free';
        const usable = owned && free;
        return (
          <Pressable
            key={it.id}
            accessibilityRole="button"
            accessibilityLabel={it.label[lang]}
            disabled={!usable}
            onPress={() => update(id, kind === 'skin' ? { skin: it.id } : { weapon: it.id })}
            style={{
              flex: 1, height: 104 * k, borderRadius: 16 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', gap: 2 * k,
              boxShadow: `0px ${3 * k}px 0px #E2CDB0`, borderWidth: on && owned ? 3 * k : 0, borderColor: '#ECBE47',
            }}
          >
            {kind === 'skin' ? (
              <Image source={free ? c.stamp : c.grey} style={{ width: 52 * k, height: 52 * k }} contentFit="contain" transition={0} />
            ) : (
              <View style={{ opacity: usable ? 1 : 0.55 }}>
                <WeaponArt id={it.id} size={48 * k} tint={owned ? tintOf(st.weaponColour) : undefined} />
              </View>
            )}
            <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 12 * k, lineHeight: 16 * k, color: C.brownMid, includeFontPadding: false }}>{it.label[lang]}</Text>
            {it.unlock === 'paid' && it.price ? <PriceTag k={k} text={it.price} /> : it.unlock === 'mission' ? <PriceTag k={k} text={t('mission')} green /> : null}
            {!usable ? (
              <View style={{ position: 'absolute', top: 6 * k, [isRTL ? 'left' : 'right']: 6 * k }}>
                <LockBadge k={k} size={20} />
              </View>
            ) : null}
            {on && owned ? (
              <View style={{ position: 'absolute', top: -7 * k, [isRTL ? 'left' : 'right']: -7 * k, width: 22 * k, height: 22 * k, borderRadius: 11 * k, backgroundColor: '#76B761', borderWidth: 2 * k, borderColor: C.cream, alignItems: 'center', justifyContent: 'center' }}>
                <Svg width={11 * k} height={11 * k} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12l5 5 9-10" /></Svg>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />

      {/* soft spotlight under the feet */}
      <View pointerEvents="none" style={{ position: 'absolute', top: feetY - 22 * k, left: W / 2 - 120 * k, width: 240 * k, height: 44 * k }}>
        <Svg width="100%" height="100%" viewBox="0 0 240 44">
          <Defs>
            <RadialGradient id="spot" cx="120" cy="22" rx="120" ry="22" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFF8E6" stopOpacity={0.95} />
              <Stop offset="1" stopColor="#FFF8E6" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={120} cy={22} rx={120} ry={22} fill="url(#spot)" />
        </Svg>
      </View>

      {/* weapon (placeholder: floats beside the character until the fist-pose art arrives) */}
      {owned ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: feetY - bodyH * 0.62, left: W / 2 + imgW * 0.32, transform: [{ rotate: '-12deg' }], zIndex: 3 }}>
          <WeaponArt id={st.weapon} size={64 * k} tint={tintOf(st.weaponColour)} />
        </View>
      ) : null}

      <Image
        source={c.full}
        style={{ position: 'absolute', top: imgTop, left: (W - imgW) / 2, width: imgW, height: imgH, opacity: owned || paid ? 1 : 0.9 }}
        contentFit="contain"
        transition={0}
        accessibilityLabel={name}
      />

      {/* nameplate */}
      <View style={{ position: 'absolute', top: 446 * k + midY, left: 0, right: 0, alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={owned ? `${t('rename')} ${name}` : name}
          disabled={!owned}
          onPress={() => setNaming(true)}
          style={{ flexDirection: row, alignItems: 'center', gap: 8 * k, backgroundColor: C.cream, borderRadius: 16 * k, paddingHorizontal: 16 * k, paddingVertical: 2 * k, boxShadow: `0px ${3 * k}px 0px #E2CDB0, 0px ${6 * k}px ${12 * k}px rgba(90,52,32,0.12)` }}
        >
          <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 24 * k, lineHeight: 34 * k, color: C.brownDark, letterSpacing: lang === 'ar' ? 0 : 0.3 * k, includeFontPadding: false }}>{name}</Text>
          {owned ? (
            <Svg width={16 * k} height={16 * k} viewBox="0 0 24 24" fill="none" stroke={C.brownSoft} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M12 20h9" />
              <Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </Svg>
          ) : (
            <LockBadge k={k} size={22} />
          )}
        </Pressable>
      </View>

      {/* power stars */}
      <View style={{ position: 'absolute', top: 488 * k + midY, left: 0, right: 0, alignItems: 'center' }}>
        <Stars n={c.stars} size={16} k={k} />
      </View>

      {/* score, or how to unlock */}
      <View style={{ position: 'absolute', top: 512 * k + midY, left: side, right: side, alignItems: 'center' }}>
        {owned ? (
          <View style={{ flexDirection: row, gap: 8 * k, alignItems: 'center' }}>
            <View style={[s.chip, { flexDirection: row, gap: 6 * k, borderRadius: 12 * k, paddingHorizontal: 12 * k, paddingVertical: 3 * k }]}>
              <Text style={{ fontFamily: bodyFont, fontSize: 13 * k, lineHeight: 20 * k, color: C.brownSoft }}>{t('score')}</Text>
              <Text style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: 20 * k, color: C.brown }}>{st.score.toLocaleString('en-US')}</Text>
            </View>
            {/* pick the character shown big on the home screen */}
            {(player.main ?? 'bibo') === id ? (
              <View style={[s.chip, { flexDirection: row, gap: 4 * k, borderRadius: 12 * k, paddingHorizontal: 12 * k, paddingVertical: 3 * k }]}>
                <Svg width={14 * k} height={14 * k} viewBox="0 0 24 24" fill="none" stroke="#4F8A40" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
                <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: '#4F8A40' }}>{t('onHome')}</Text>
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => setMain(id)}
                style={{ borderRadius: 12 * k, paddingHorizontal: 12 * k, paddingVertical: 3 * k, backgroundColor: C.brown, boxShadow: `0px ${2 * k}px 0px ${C.brownDark}` }}>
                <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: C.cream }}>{t('useOnHome')}</Text>
              </Pressable>
            )}
          </View>
        ) : paid && c.unlock.kind === 'paid' ? (
          <View style={{ height: 36 * k, borderRadius: 12 * k, paddingHorizontal: 22 * k, backgroundColor: '#E46F73', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px 0px #B04C53` }}>
            <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, color: '#fff' }}>{c.unlock.price}</Text>
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 6 * k }}>
            <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: C.brownMid }}>{t('lockedMission')}</Text>
            <ProgressBar k={k} value={(player.progress[id] ?? 0) / (c.unlock.kind === 'mission' ? c.unlock.steps : 1)} width={120} />
          </View>
        )}
      </View>

      {/* tabs */}
      <View style={{ position: 'absolute', top: 562 * k + midY, left: side, width: contentW, flexDirection: row, backgroundColor: '#EAD6B8', borderRadius: 16 * k, padding: 4 * k, gap: 4 * k }}>
        {(['skins', 'weapons', 'colours'] as Tab[]).map((x) => (
          <Pressable key={x} accessibilityRole="tab" accessibilityState={{ selected: tab === x }} onPress={() => setTab(x)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 5 * k, borderRadius: 12 * k, backgroundColor: tab === x ? C.brownMid : 'transparent' }}>
            <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: 22 * k, color: tab === x ? C.cream : C.brownSoft, includeFontPadding: false }}>{t(x)}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ position: 'absolute', top: 610 * k + midY, left: side, width: contentW }}>
        {tab === 'skins' ? tiles(SKINS, 'skin') : tab === 'weapons' ? tiles(WEAPONS, 'weapon') : (
          <View style={{ gap: 14 * k, paddingTop: 2 * k }}>
            {([['outfitColour', 'colour'], ['weaponColour', 'weaponColour']] as const).map(([label, key]) => (
              <View key={key} style={{ flexDirection: row, alignItems: 'center', gap: 10 * k }}>
                <Text numberOfLines={1} style={{ width: 70 * k, fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: C.brownMid, textAlign: isRTL ? 'right' : 'left' }}>{t(label)}</Text>
                <View style={{ flex: 1, flexDirection: row, justifyContent: 'space-between' }}>
                  {COLOURS.map((col, i) => {
                    const on = st[key] === i && owned;
                    const d = 38 * k;
                    return (
                      <Pressable key={col} accessibilityRole="button" accessibilityLabel={`${t(label)} ${i + 1}`} disabled={!owned} onPress={() => update(id, { [key]: i })}
                        style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: col === 'original' ? C.cream : col, borderWidth: 3 * k, borderColor: C.cream, alignItems: 'center', justifyContent: 'center', overflow: 'visible',
                          boxShadow: on ? `0px 0px 0px ${3 * k}px #ECBE47` : `0px ${2 * k}px ${5 * k}px rgba(90,52,32,0.2)`, opacity: owned ? 1 : 0.5 }}>
                        {col === 'original' ? (key === 'colour'
                          ? <Image source={c.stamp} style={{ width: d - 4 * k, height: d - 4 * k }} contentFit="contain" transition={0} />
                          : <WeaponArt id={st.weapon} size={24 * k} />) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      <TopBar k={k} title={name} />
      <NameSheet k={k} open={naming} initial={st.name ?? ''} onClose={() => setNaming(false)} onSave={(n) => { update(id, { name: n }); setNaming(false); }} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3E5CC' },
  chip: { alignItems: 'center', backgroundColor: 'rgba(255,248,236,0.8)' },
});
