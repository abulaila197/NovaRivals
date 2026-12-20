import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';

import { Stars } from '@/components/Stars';
import { TopBar } from '@/components/TopBar';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { LockBadge, PriceTag, ProgressBar } from './CharactersGrid';
import { CHAR_BY_ID, type CharId } from './data';
import { LOOKS, type Look } from './looks';
import { NameSheet } from './NameSheet';
import { usePlayer } from './store';
import { MissionSheet } from '@/features/quests/MissionSheet';

const BACKDROP = require('../../../assets/images/backdrop.webp');
// small icons as ready-made pictures (Dec 20: each vector shape was its own native view, built on every open/switch)
const SPOT = require('../../../assets/images/ui/spot.png');
const NO_WEAPON = require('../../../assets/images/ui/no-weapon.png');
const SHIELD = require('../../../assets/images/ui/shield.png');
const CHECK_WHITE = require('../../../assets/images/ui/check-white.png');
const PENCIL = require('../../../assets/images/ui/pencil.png');
const CHECK_GREEN = require('../../../assets/images/ui/check-green.png');
type Tab = 'skins' | 'weapons';

/**
 * Characters, step 2: one character's page (preview characters-v1, layout B).
 * Big character on a soft spotlight, nameplate (tap to rename), score, then Skins / Weapons tabs.
 * Skins tab: the character in the picked skin scene. Weapons tab: the picked weapon alone, never in the hand.
 */
export function CharacterDetail({ id }: { id: CharId }) {
  const c = CHAR_BY_ID[id];
  const { k, W, spareH } = useFrame();
  const { t, lang, isRTL, titleFont, heavyFont, bodyFont } = useI18n();
  const { player, charState, update, setMain } = usePlayer();
  const [tab, setTab] = useState<Tab>('skins');
  const [naming, setNaming] = useState(false);
  const [info, setInfo] = useState<{ kind: 'skin' | 'weapon' | 'char'; look: string; paid: boolean } | null>(null);
  const skinScroll = useRef<ScrollView>(null);
  // the page is reused for every character (kept Characters page): a new character starts fresh
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setTab('skins'); setNaming(false); setInfo(null);
    if (isRTL) skinScroll.current?.scrollToEnd({ animated: false }); else skinScroll.current?.scrollTo({ x: 0, animated: false });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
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

  // Skins: Classic = the main picture, then the skin scenes (each its own pose, Flow edits of the main-pose picture
  // whose main art filled 80% of a 1024 square, so 1 canvas px = side/1024 main-art px). Weapons are shown alone (Yazan 2026-11-27).
  const looks = LOOKS[id];
  const skins: Look[] = [{ id: 'classic', label: { en: 'Classic', ar: 'كلاسيك' }, src: c.full, w: c.w, h: c.h, unlock: 'free', bonus: 0 }, ...looks.skins];
  // Equipping a weapon is optional: "No weapon" first and the default (Yazan 2026-11-27)
  const noWeapon: Look = { id: 'none', label: { en: 'No weapon', ar: 'بلا سلاح' }, src: c.full, w: 1, h: 1, unlock: 'free', bonus: 0 };
  const weapons: Look[] = [noWeapon, ...looks.weapons];
  // a look is usable when it is free, or was won by missions / bought (saved per character)
  const has = (it: Look) => it.unlock === 'free' || !!st.looks?.includes(it.id);
  const weapon = weapons.find((x) => x.id === st.weapon && has(x)) ?? noWeapon;
  const skinNow = skins.find((x) => x.id === st.skin && has(x)) ?? skins[0];
  const skin = skinNow;
  const ssc = (sc * Math.max(c.w, c.h)) / 0.8 / 1024;
  const showWeapon = owned && tab === 'weapons' && weapon.id !== 'none';
  const wH = 300 * k;
  const wW = (weapon.w / weapon.h) * wH;

  // No weapon + 3 weapons share the row; the 5 skins scroll sideways so every name fits on one line
  const tiles = (items: Look[], kind: 'skin' | 'weapon') => {
    const cells = items.map((it) => {
        const on = (kind === 'skin' ? skin.id : weapon.id) === it.id;
        const usable = owned && has(it);
        return (
          <Pressable
            key={it.id}
            accessibilityRole="button"
            accessibilityLabel={it.label[lang]}
            onPress={() => {
              if (usable) update(id, kind === 'skin' ? { skin: it.id } : { weapon: it.id });
              else setInfo({ kind, look: it.id, paid: it.unlock === 'paid' });
            }}
            style={{
              ...(kind === 'skin' ? { width: 92 * k } : { flex: 1 }), height: 104 * k, borderRadius: 16 * k, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', gap: 2 * k,
              boxShadow: `0px ${3 * k}px 0px #E2CDB0`, borderWidth: on && owned ? 3 * k : 0, borderColor: '#ECBE47',
            }}
          >
            {it.id === 'none' ? (
              <Image source={NO_WEAPON} style={{ width: 44 * k, height: 54 * k }} contentFit="contain" transition={0} />
            ) : (
              <Image source={it.src} style={{ width: 54 * k, height: 54 * k, opacity: usable ? 1 : 0.55 }} contentFit="contain" transition={0} />
            )}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: (it.label[lang].length > 14 ? 9.5 : it.label[lang].length > 12 ? 10.5 : 12) * k, lineHeight: 16 * k, color: C.brownMid, includeFontPadding: false }}>{it.label[lang]}</Text>
            {usable ? null : it.unlock === 'paid' ? <PriceTag k={k} text={t('shop')} /> : it.unlock === 'mission' ? <PriceTag k={k} text={t('mission')} green /> : null}
            {/* bonus: skins = faster effect-bar refill, weapons = shield against rival effects */}
            {it.bonus > 0 ? (
              <View style={{ position: 'absolute', top: 6 * k, [isRTL ? 'right' : 'left']: 6 * k, flexDirection: row, alignItems: 'center', gap: 2 * k, backgroundColor: kind === 'skin' ? '#F6D470' : '#7FC3E8', borderRadius: 7 * k, paddingHorizontal: 4 * k }}>
                {kind === 'weapon' ? (
                  <Image source={SHIELD} style={{ width: 9 * k, height: 9 * k }} contentFit="contain" transition={0} />
                ) : null}
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 9.5 * k, lineHeight: 14 * k, color: C.brownDark, includeFontPadding: false }}>{kind === 'skin' ? `+${it.bonus}%` : `${it.bonus}%`}</Text>
              </View>
            ) : null}
            {!usable ? (
              <View style={{ position: 'absolute', top: 6 * k, [isRTL ? 'left' : 'right']: 6 * k }}>
                <LockBadge k={k} size={20} />
              </View>
            ) : null}
            {on && owned ? (
              <View style={{ position: 'absolute', top: -7 * k, [isRTL ? 'left' : 'right']: -7 * k, width: 22 * k, height: 22 * k, borderRadius: 11 * k, backgroundColor: '#76B761', borderWidth: 2 * k, borderColor: C.cream, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={CHECK_WHITE} style={{ width: 11 * k, height: 11 * k }} contentFit="contain" transition={0} />
              </View>
            ) : null}
          </Pressable>
        );
      });
    if (kind === 'weapon') return <View style={{ flexDirection: row, gap: 8 * k, paddingTop: 8 * k }}>{cells}</View>;
    return (
      <ScrollView
        ref={skinScroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -side }}
        contentContainerStyle={{ flexDirection: 'row', gap: 8 * k, paddingHorizontal: side, paddingTop: 8 * k, paddingBottom: 6 * k }}
        onContentSizeChange={() => { if (isRTL) skinScroll.current?.scrollToEnd({ animated: false }); }}
      >
        {isRTL ? [...cells].reverse() : cells}
      </ScrollView>
    );
  };

  const skinRow = tiles(skins, 'skin');
  const weaponRow = tiles(weapons, 'weapon');
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />

      {/* soft spotlight under the feet */}
      <View pointerEvents="none" style={{ position: 'absolute', top: feetY - 22 * k, left: W / 2 - 120 * k, width: 240 * k, height: 44 * k }}>
        <Image source={SPOT} style={{ width: '100%', height: '100%' }} contentFit="fill" transition={0} />
      </View>

      {showWeapon ? (
        <Image source={weapon.src} style={{ position: 'absolute', top: feetY - wH, left: (W - wW) / 2, width: wW, height: wH }} contentFit="contain" transition={0} accessibilityLabel={weapon.label[lang]} />
      ) : owned && skin.id !== 'classic' ? (
        <Image source={skin.src} style={{ position: 'absolute', top: feetY - skin.h * ssc, left: (W - skin.w * ssc) / 2, width: skin.w * ssc, height: skin.h * ssc }} contentFit="contain" transition={0} accessibilityLabel={name} />
      ) : (
        <Image
          source={c.full}
          style={{ position: 'absolute', top: imgTop, left: (W - imgW) / 2, width: imgW, height: imgH, opacity: owned || paid ? 1 : 0.9 }}
          contentFit="contain"
          transition={0}
          accessibilityLabel={name}
        />
      )}

      {/* nameplate */}
      <View style={{ position: 'absolute', top: 446 * k + midY, left: 0, right: 0, alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={owned ? `${t('rename')} ${name}` : name}
          disabled={!owned}
          onPress={() => setNaming(true)}
          style={{ flexDirection: row, alignItems: 'center', gap: 8 * k, backgroundColor: C.cream, borderRadius: 16 * k, paddingHorizontal: 16 * k, paddingVertical: 2 * k, boxShadow: `0px ${3 * k}px 0px #E2CDB0` }}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 24 * k, lineHeight: 34 * k, color: C.brownDark, letterSpacing: lang === 'ar' ? 0 : 0.3 * k, includeFontPadding: false }}>{name}</Text>
          {owned ? (
            <Image source={PENCIL} style={{ width: 16 * k, height: 16 * k }} contentFit="contain" transition={0} />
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
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: bodyFont, fontSize: 13 * k, lineHeight: 20 * k, color: C.brownSoft }}>{t('score')}</Text>
              {/* the chip grows with the number, never wraps (Yazan 2026-11-27) */}
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: 20 * k, color: C.brown, flexShrink: 0 }}>{st.score.toLocaleString('en-US')}</Text>
            </View>
            {/* pick the character shown big on the home screen */}
            {player.firstGame && (player.main ?? 'bibo') === id ? (
              <View style={[s.chip, { flexDirection: row, gap: 4 * k, borderRadius: 12 * k, paddingHorizontal: 12 * k, paddingVertical: 3 * k }]}>
                <Image source={CHECK_GREEN} style={{ width: 14 * k, height: 14 * k }} contentFit="contain" transition={0} />
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: '#4F8A40' }}>{t('onHome')}</Text>
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => setMain(id)}
                style={{ borderRadius: 12 * k, paddingHorizontal: 12 * k, paddingVertical: 3 * k, backgroundColor: C.brown, boxShadow: `0px ${2 * k}px 0px ${C.brownDark}` }}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: C.cream }}>{t('useOnHome')}</Text>
              </Pressable>
            )}
          </View>
        ) : paid && c.unlock.kind === 'paid' ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/shop?tab=characters' as never)}
            style={({ pressed }) => ({ height: 36 * k, borderRadius: 12 * k, paddingHorizontal: 22 * k, backgroundColor: '#E46F73', alignItems: 'center', justifyContent: 'center', boxShadow: pressed ? `0px ${1 * k}px 0px #B04C53` : `0px ${3 * k}px 0px #B04C53`, transform: [{ translateY: pressed ? 2 * k : 0 }] })}>
            <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, color: '#fff' }}>{t('shop')}</Text>
          </Pressable>
        ) : c.unlock.kind === 'start' ? (
          // Bibo, before the first How to play (Yazan 2026-12-20, first/taught.ts): his one mission
          <View style={{ alignItems: 'center', gap: 6 * k }}>
            <Text numberOfLines={2} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 20) * k, color: C.brownMid, textAlign: 'center' }}>{t('biboMission')}</Text>
            <ProgressBar k={k} value={0} width={120} />
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setInfo({ kind: 'char', look: '', paid: false })} style={{ alignItems: 'center', gap: 6 * k }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: C.brownMid }}>{t('lockedMission')}</Text>
            <ProgressBar k={k} value={(player.progress[id] ?? 0) / (c.unlock.kind === 'mission' ? c.unlock.steps : 1)} width={120} />
          </Pressable>
        )}
      </View>

      {/* tabs */}
      <View style={{ position: 'absolute', top: 562 * k + midY, left: side, width: contentW, flexDirection: row, backgroundColor: '#EAD6B8', borderRadius: 16 * k, padding: 4 * k, gap: 4 * k }}>
        {(['skins', 'weapons'] as Tab[]).map((x) => (
          <Pressable key={x} accessibilityRole="tab" accessibilityState={{ selected: tab === x }} onPress={() => setTab(x)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 5 * k, borderRadius: 12 * k, backgroundColor: tab === x ? C.brownMid : 'transparent' }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: 22 * k, color: tab === x ? C.cream : C.brownSoft, includeFontPadding: false }}>{t(x)}</Text>
          </Pressable>
        ))}
      </View>

      {/* both rows stay built; the tabs only show one and hide the other (Dec 20: switching rebuilt every tile) */}
      <View pointerEvents={tab === 'skins' ? undefined : 'none'} style={{ position: 'absolute', top: 602 * k + midY, left: side, width: contentW, opacity: tab === 'skins' ? 1 : 0 }}>
        {skinRow}
      </View>
      <View pointerEvents={tab === 'weapons' ? undefined : 'none'} style={{ position: 'absolute', top: 602 * k + midY, left: side, width: contentW, opacity: tab === 'weapons' ? 1 : 0 }}>
        {weaponRow}
      </View>

      <TopBar k={k} title={name} />
      {info ? <MissionSheet k={k} id={id} info={info} onClose={() => setInfo(null)} /> : null}
      <NameSheet k={k} open={naming} initial={st.name ?? ''} onClose={() => setNaming(false)} onSave={(n) => { update(id, { name: n }); setNaming(false); }} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3E5CC' },
  chip: { alignItems: 'center', backgroundColor: 'rgba(255,248,236,0.8)' },
});
