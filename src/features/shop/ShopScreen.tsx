import { KeptTab } from '@/features/menu/layers';
import { Staged } from '@/components/Staged';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Stars } from '@/components/Stars';
import { TopBar } from '@/components/TopBar';
import { CHAR_BY_ID, effectTimeBonus } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import { usePlayer } from '@/features/characters/store';
import { clock, useNextSpark } from '@/features/game/sparks';
import { AdBadge, AdBreak, BigButton, Sheet, SheetTitle } from '@/features/game/ui';
import { AD_SPARKS, GAME_COST, useWallet } from '@/features/game/wallet';
import { SITE } from '@/features/social/links';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { listWidth, useFrame } from '@/theme/scale';
import { CHAR_PRODUCTS, SKIN_PRODUCTS, SUB_PRODUCT, type Product } from './products';
import { useShop } from './store';

const BACKDROP = require('../../../assets/images/backdrop.webp');
type Tab = 'characters' | 'skins' | 'sparks';
const TABS: Tab[] = ['characters', 'skins', 'sparks'];

/**
 * Shop (home side button, Yazan 2026-12-03): Characters (Sovereign and Halo, 5 $ each), Skins (the paid skins, 2 $
 * each) and Sparks (Unlimited Sparks 3 $ a month, plus the free Sparks ad). Prices are the store's own, in the
 * player's currency. Restore purchases sits at the bottom of every tab.
 */
export function ShopScreen() {
  const { k, W } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, isRTL, heavyFont, lang, titleFont } = useI18n();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.includes(params.tab as Tab) ? (params.tab as Tab) : 'characters');
  const shop = useShop();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const w = listWidth(k, W);
  const row = isRTL ? 'row-reverse' : 'row';
  const top = Math.max(34 * k, insets.top + 6 * k) + 62 * k;
  // the tab bar: text line + its padding + the bar's padding
  const barH = (lang === 'ar' ? 25 : 22) * k + 12 * k + 8 * k;

  const buy = async (p: Product) => {
    if (busy) return;
    play('tap');
    setBusy(true);
    const r = await shop.buy(p);
    setBusy(false);
    if (r === 'ok') { play('win'); setNote(t('thanks')); }
    else if (r === 'error') setNote(t('buyError'));
    else if (r === 'off') setNote(t('storeOff'));
  };
  const restore = async () => {
    if (busy) return;
    setBusy(true);
    const o = await shop.restore();
    setBusy(false);
    setNote(!shop.live ? t('storeOff') : !o ? t('buyError') : o.ids.length || o.unlimited ? t('restored') : t('restoreNone'));
  };
  const buyButton = (p: Product, label?: string) =>
    shop.has(p) ? <OwnedChip k={k} /> : <BigButton k={k} tone="yellow" label={label ?? shop.price(p)} onPress={() => buy(p)} />;

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      {/* Dec 20 (Yazan's REC: swapping Shop tabs dropped frames): each tab used to be built again on every switch.
          All three now stay built, each in its own list under the tab bar; switching only shows one and hides the
          others. The tab bar stays in place at the top. */}
      <View style={{ position: 'absolute', top, left: 0, right: 0, alignItems: 'center', zIndex: 5 }}>
        <View style={{ width: w }}>
          {/* tabs */}
          <View style={{ flexDirection: row, backgroundColor: '#EAD6B8', borderRadius: 16 * k, padding: 4 * k, gap: 4 * k }}>
            {TABS.map((x) => (
              <Pressable key={x} accessibilityRole="tab" accessibilityState={{ selected: tab === x }} onPress={() => { play('tap'); setTab(x); }}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 6 * k, borderRadius: 12 * k, backgroundColor: tab === x ? C.brownMid : 'transparent' }}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 25 : 22) * k, color: tab === x ? C.cream : C.brownSoft, includeFontPadding: false }}>{t(x)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      {TABS.map((x) => (
        <KeptTab key={x} on={tab === x}><ScrollView style={StyleSheet.absoluteFill}
          contentContainerStyle={{ paddingTop: top + barH + 12 * k, paddingBottom: Math.max(30 * k, insets.bottom + 20 * k), alignItems: 'center' }}>
          <View style={{ width: w, gap: 12 * k }}>
            {x === 'characters' ? <>
          {CHAR_PRODUCTS.map((p) => p.kind === 'char' ? (
            <Card key={p.id} k={k}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 14 * k }}>
                <View style={{ width: 110 * k, height: 130 * k, borderRadius: 16 * k, backgroundColor: '#F6E9D2', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
                  <Image source={CHAR_BY_ID[p.char].full} style={{ width: 104 * k, height: 124 * k }} contentFit="contain" contentPosition="bottom" transition={0} />
                </View>
                <View style={{ flex: 1, gap: 6 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 26 * k, lineHeight: (lang === 'ar' ? 46 : 32) * k, color: C.brownDark }}>{CHAR_BY_ID[p.char].name[lang]}</Text>
                  <Stars n={CHAR_BY_ID[p.char].stars} size={14} k={k} />
                  <Perk k={k} text={t('effectTime').replace('{n}', String(effectTimeBonus(p.char)))} />
                </View>
              </View>
              {buyButton(p)}
            </Card>
          ) : null)}
            </> : null}
            {x === 'skins' ? (
                      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 12 * k }}>
              {/* the first rows at once, then a row a frame (Dec 20 no-hitch plan) */}
              <Staged first={4} per={2}>
                {SKIN_PRODUCTS.map((p) => p.kind === 'skin' ? <SkinCard key={p.id} k={k} w={(w - 12 * k) / 2} p={p} buy={buyButton(p)} /> : null)}
              </Staged>
            </View>
            ) : null}
            {x === 'sparks' ? <>
          <SparksTab k={k} buy={buyButton(SUB_PRODUCT, t('perMonth').replace('{p}', shop.price(SUB_PRODUCT)))} />
            </> : null}
          <View style={{ alignItems: 'center', marginTop: 4 * k }}>
            <Pressable accessibilityRole="button" onPress={restore} style={{ paddingHorizontal: 14 * k, paddingVertical: 8 * k }}>
              <Text style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 25 : 21) * k, color: C.brownMid, textDecorationLine: 'underline' }}>{t('restore')}</Text>
            </Pressable>
          </View>
          </View>
        </ScrollView></KeptTab>
      ))}
      <TopBar k={k} title={t('shop')} band />
      {busy ? <View style={[StyleSheet.absoluteFill, { zIndex: 90 }]} /> : null}
      {note ? (
        <Sheet k={k} onClose={() => setNote(null)}>
          <SheetTitle k={k}>{note}</SheetTitle>
          <BigButton k={k} tone="cream" label={t('ok')} onPress={() => setNote(null)} />
        </Sheet>
      ) : null}
    </View>
  );
}

function Card({ k, children }: { k: number; children: React.ReactNode }) {
  return <View style={{ backgroundColor: C.cream, borderRadius: 20 * k, padding: 14 * k, gap: 12 * k, boxShadow: `0px ${3 * k}px 0px #E2CDB0` }}>{children}</View>;
}

function Perk({ k, text }: { k: number; text: string }) {
  const { heavyFont, lang } = useI18n();
  return (
    <View style={{ backgroundColor: '#FFF1C9', borderRadius: 10 * k, paddingHorizontal: 8 * k, paddingVertical: 1 * k }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: (lang === 'ar' ? 22 : 19) * k, color: C.brown }}>{text}</Text>
    </View>
  );
}

function OwnedChip({ k }: { k: number }) {
  const { t, heavyFont, isRTL, lang } = useI18n();
  return (
    <View style={{ height: 50 * k, borderRadius: 16 * k, backgroundColor: '#E4F1DC', flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 6 * k }}>
      <Svg width={18 * k} height={18 * k} viewBox="0 0 24 24" fill="none" stroke="#4F8A40" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
      <Text style={{ fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 28 : 24) * k, color: '#4F8A40' }}>{t('owned')}</Text>
    </View>
  );
}

function SkinCard({ k, w, p, buy }: { k: number; w: number; p: Extract<Product, { kind: 'skin' }>; buy: React.ReactNode }) {
  const { t, lang, heavyFont, isRTL, titleFont } = useI18n();
  const { player } = usePlayer();
  const look = LOOKS[p.char].skins.find((x) => x.id === p.look);
  const c = CHAR_BY_ID[p.char];
  const ownsChar = player.owned.includes(p.char);
  return (
    <View style={{ width: w, backgroundColor: C.cream, borderRadius: 20 * k, padding: 10 * k, gap: 8 * k, boxShadow: `0px ${3 * k}px 0px #E2CDB0` }}>
      <View style={{ height: 130 * k, borderRadius: 14 * k, backgroundColor: '#F6E9D2', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
        {look ? <Image source={look.src} style={{ width: w - 28 * k, height: 124 * k }} contentFit="contain" contentPosition="bottom" transition={0} /> : null}
        <Image source={c.stamp} style={{ position: 'absolute', top: 6 * k, [isRTL ? 'right' : 'left']: 6 * k, width: 30 * k, height: 30 * k }} contentFit="contain" transition={0} />
      </View>
      <View style={{ gap: 4 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 18 * k, lineHeight: (lang === 'ar' ? 33 : 23) * k, color: C.brownDark }}>{look?.label[lang] ?? ''}</Text>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 4 * k }}>
          {/* a skin of a character still locked: it is worn once that character is unlocked */}
          {ownsChar ? null : <Svg width={12 * k} height={12 * k} viewBox="0 0 24 24"><Path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2 0h6V7a3 3 0 0 0-6 0z" fill={C.brownSoft} /></Svg>}
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 12.5 * k, lineHeight: (lang === 'ar' ? 21 : 17) * k, color: C.brownSoft }}>{c.name[lang]}</Text>
        </View>
        <Perk k={k} text={t('skinBonus').replace('{n}', String(look?.bonus ?? 50))} />
      </View>
      <View style={{ transform: [{ scale: 0.86 }], marginHorizontal: -8 * k, marginVertical: -4 * k }}>{buy}</View>
    </View>
  );
}

/** a drawn ∞ (the font's own looks like a pair of rings at this size) */
export function Infinity({ s }: { s: number }) {
  const d = 'M12 12c-2.2-2.7-4.2-4.2-6.2-4.2a4.2 4.2 0 0 0 0 8.4c2 0 4-1.5 6.2-4.2s4.2-4.2 6.2-4.2a4.2 4.2 0 0 1 0 8.4c-2 0-4-1.5-6.2-4.2z';
  return (
    <Svg width={s} height={s * 0.5} viewBox="0 6 24 12">
      <Path d={d} fill="none" stroke={C.brownMid} strokeWidth={3.6} strokeLinecap="round" transform="translate(0 0.6)" />
      <Path d={d} fill="none" stroke="#ECBE47" strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

function SparksTab({ k, buy }: { k: number; buy: React.ReactNode }) {
  const { t, lang, bodyFont, heavyFont, titleFont } = useI18n();
  const { wallet, adsLeft, adSparks } = useWallet();
  const { unlimited } = useShop();
  const next = useNextSpark();
  const [ad, setAd] = useState(false);
  const center = (text: string, strong = false, size = 15) => (
    <Text style={{ fontFamily: strong ? heavyFont : bodyFont, fontSize: size * k, lineHeight: size * (lang === 'ar' ? 1.7 : 1.4) * k, color: strong ? C.brown : C.brownSoft, textAlign: 'center' }}>{text}</Text>
  );
  return (
    <>
      <Card k={k}>
        <Text style={{ fontFamily: titleFont, fontSize: 26 * k, lineHeight: (lang === 'ar' ? 46 : 32) * k, color: C.brownDark, textAlign: 'center' }}>{t('unlimitedSparks')}</Text>
        <View style={{ alignItems: 'center' }}><Infinity s={86 * k} /></View>
        {center(unlimited ? t('unlimitedOn') : t('unlimitedPerk'), true, 16)}
        {buy}
        {center(t('subTerms'), false, 12)}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 * k }}>
          <Pressable onPress={() => Linking.openURL(`${SITE}/terms/`).catch(() => {})}><Text style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: 20 * k, color: C.brownMid, textDecorationLine: 'underline' }}>{t('termsLink')}</Text></Pressable>
          <Pressable onPress={() => Linking.openURL(`${SITE}/privacy/`).catch(() => {})}><Text style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: 20 * k, color: C.brownMid, textDecorationLine: 'underline' }}>{t('privacyLink')}</Text></Pressable>
        </View>
      </Card>
      {unlimited ? null : (
        <Card k={k}>
          <Text style={{ fontFamily: titleFont, fontSize: 22 * k, lineHeight: (lang === 'ar' ? 41 : 28) * k, color: C.brownDark, textAlign: 'center' }}>{`${t('sparks')}: ${wallet.sparks}`}</Text>
          {center(next === null ? t('sparksFull') : t('nextSpark').replace('{t}', clock(next)), true)}
          {center(t('gameCost').replace('{n}', String(GAME_COST)))}
          {center(adsLeft > 0 ? t('adsLeftToday').replace('{n}', String(adsLeft)) : t('noAdsLeft'))}
          {adsLeft > 0 ? <BigButton k={k} tone="yellow" label={t('adSparks').replace('{n}', String(AD_SPARKS))} icon={<AdBadge k={k} />} onPress={() => setAd(true)} /> : null}
        </Card>
      )}
      {ad ? <AdBreak k={k} onDone={(ok) => { setAd(false); if (ok) { play('sparkGain'); adSparks(); } }} /> : null}
    </>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
