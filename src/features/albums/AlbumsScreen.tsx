import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { CHAR_BY_ID } from '@/features/characters/data';
import { LockBadge, ProgressBar } from '@/features/characters/CharactersGrid';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { listWidth, useFrame, WIDE_W } from '@/theme/scale';
import { ALBUMS, PHOTO_AR, pieceCount, type PhotoDef } from './data';
import { PieceIcon } from './DropsRow';
import { Board } from './PieceArt';
import { useAlbums } from './store';

const BACKDROP = require('../../../assets/images/backdrop.webp');

type Tab = 'albums' | 'holder';

/** Albums / Card holder switch under the top bar */
function Tabs({ k, tab, setTab, w }: { k: number; tab: Tab; setTab: (t: Tab) => void; w: number }) {
  const { t, heavyFont, lang, isRTL } = useI18n();
  const items: { key: Tab; label: string }[] = [{ key: 'albums', label: t('albums') }, { key: 'holder', label: t('cardHolder') }];
  return (
    <View style={{ width: w, flexDirection: isRTL ? 'row-reverse' : 'row', backgroundColor: '#E8D3B6', borderRadius: 18 * k, padding: 4 * k }}>
      {items.map((it) => {
        const on = it.key === tab;
        return (
          <Pressable key={it.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { play('tap'); setTab(it.key); }}
            style={{ flex: 1, height: 38 * k, borderRadius: 14 * k, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.cream : 'transparent', boxShadow: on ? `0px ${2 * k}px ${6 * k}px ${C.shadow}` : undefined }}>
            <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: on ? C.brownDark : C.brownSoft }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A photo in an album: finished = the full photo; started (or next in line) = its board so far; later = blurred and locked. */
function PhotoTile({ k, photo, w, state, placed, waiting }: { k: number; photo: PhotoDef; w: number; state: 'done' | 'open' | 'locked'; placed: number[]; waiting: number }) {
  const { t, heavyFont, lang } = useI18n();
  const h = w / PHOTO_AR;
  const total = pieceCount(photo);
  const name = CHAR_BY_ID[photo.char].name[lang];
  const ar = lang === 'ar';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={() => (state === 'locked' ? play('wrong') : router.push({ pathname: '/albums/[photo]', params: { photo: photo.id } }))}
      style={({ pressed }) => ({ width: w, alignItems: 'center', gap: 4 * k, transform: [{ scale: pressed ? 0.96 : 1 }] })}
    >
      <View style={{ width: w, height: h, borderRadius: 12 * k, padding: 3 * k, backgroundColor: C.cream, boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}` }}>
        <View style={{ flex: 1, borderRadius: 9 * k, overflow: 'hidden' }}>
          {state === 'done' ? (
            <Image source={photo.src} style={{ flex: 1 }} contentFit="cover" transition={0} />
          ) : state === 'open' ? (
            <Board photo={photo} width={w - 6 * k} placed={placed} ghost={0.22} />
          ) : (
            <>
              <Image source={photo.src} style={{ flex: 1 }} contentFit="cover" blurRadius={18} transition={0} />
              <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(243,229,204,0.55)', alignItems: 'center', justifyContent: 'center', gap: 6 * k }}>
                <LockBadge k={k} size={30} />
                <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: (ar ? 22 : 18) * k, color: C.brownMid }}>{t('albumPieces').replace('{n}', String(total))}</Text>
              </View>
            </>
          )}
        </View>
        {waiting > 0 ? (
          <View style={{ position: 'absolute', top: -7 * k, right: -7 * k, minWidth: 26 * k, height: 26 * k, borderRadius: 13 * k, paddingHorizontal: 5 * k, backgroundColor: '#E46F73', borderWidth: 2.5 * k, borderColor: C.cream, alignItems: 'center', justifyContent: 'center' }}>
            <Text numberOfLines={1} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 13 * k, lineHeight: 16 * k, color: '#FFFFFF', includeFontPadding: false }}>{waiting > 99 ? '99+' : waiting}</Text>
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: (ar ? 22 : 18) * k, color: state === 'locked' ? C.brownSoft : C.brownMid, maxWidth: w }}>{name}</Text>
      {state === 'open' ? (
        <View style={{ alignItems: 'center', gap: 2 * k }}>
          <ProgressBar k={k} value={placed.length / total} width={Math.min(70, w / k - 16)} />
          <Text style={{ fontFamily: heavyFont, fontSize: 11.5 * k, lineHeight: 16 * k, color: C.brownSoft }}>{`${placed.length}/${total}`}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A finished photo kept in the card holder, like a collectible card. */
function HolderCard({ k, photo, w }: { k: number; photo: PhotoDef; w: number }) {
  const { titleFont, lang } = useI18n();
  const name = CHAR_BY_ID[photo.char].name[lang];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => router.push({ pathname: '/albums/[photo]', params: { photo: photo.id } })}
      style={({ pressed }) => ({ width: w, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <View style={{ width: w, borderRadius: 16 * k, padding: 6 * k, paddingBottom: 0, backgroundColor: '#FFFFFF', boxShadow: `0px ${4 * k}px ${12 * k}px rgba(58,30,16,0.18)` }}>
        <Image source={photo.src} style={{ width: w - 12 * k, height: (w - 12 * k) / PHOTO_AR, borderRadius: 11 * k }} contentFit="cover" transition={0} />
        <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 17 * k, lineHeight: (lang === 'ar' ? 32 : 26) * k, color: C.brownDark, textAlign: 'center', paddingVertical: 3 * k }}>{name}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Albums (replaces Signatures, Yazan 2026-12-03). Albums tab: every photo of every album in order; new pieces always go
 * to the first photo not fully collected, the rest wait locked. Card holder tab: the finished photos.
 */
export function AlbumsScreen() {
  const { k, W } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, titleFont, heavyFont, lang, isRTL } = useI18n();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'holder' ? 'holder' : 'albums');
  const { save, current } = useAlbums();
  const ar = lang === 'ar';
  const top = Math.max(34 * k, insets.top + 6 * k) + 56 * k;
  const listW = listWidth(k, W);
  const side = (W - listW) / 2;
  const wide = W >= WIDE_W;
  const gap = 14 * k;
  const cols = wide ? 5 : 3;
  const tileW = (listW - gap * (cols - 1)) / cols;
  const hcols = wide ? 4 : 2;
  const cardW = (listW - gap * (hcols - 1)) / hcols;
  const finished = ALBUMS.flatMap((a) => a.photos).filter((p) => save.done.includes(p.id) || (save.placed[p.id]?.length ?? 0) >= pieceCount(p));
  const stateOf = (p: PhotoDef): 'done' | 'open' | 'locked' => {
    if ((save.placed[p.id]?.length ?? 0) >= pieceCount(p)) return 'done';
    return (save.got[p.id]?.length ?? 0) > 0 || current?.id === p.id ? 'open' : 'locked';
  };
  const row = isRTL ? 'row-reverse' : 'row';
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <ScrollView contentContainerStyle={{ paddingTop: top + 14 * k, paddingBottom: insets.bottom + 30 * k, paddingHorizontal: side, gap: 18 * k }}>
        <Tabs k={k} tab={tab} setTab={setTab} w={listW} />
        {tab === 'albums' ? (
          <View style={{ gap: 22 * k }}>
            {ALBUMS.map((a) => {
              const n = a.photos.filter((p) => stateOf(p) === 'done').length;
              return (
                <View key={a.id} style={{ gap: 12 * k }}>
                  <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 22 * k, lineHeight: (ar ? 38 : 30) * k, color: C.brownDark }}>{a.name[lang]}</Text>
                    <Text style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (ar ? 26 : 21) * k, color: C.brownSoft }}>{`${n}/${a.photos.length}`}</Text>
                  </View>
                  <View style={{ flexDirection: row, flexWrap: 'wrap', columnGap: gap, rowGap: 16 * k }}>
                    {a.photos.map((p) => {
                      const placed = save.placed[p.id] ?? [];
                      const waiting = (save.got[p.id]?.length ?? 0) - placed.length;
                      return <PhotoTile key={p.id} k={k} photo={p} w={tileW} state={stateOf(p)} placed={placed} waiting={waiting} />;
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        ) : finished.length ? (
          <View style={{ flexDirection: row, flexWrap: 'wrap', columnGap: gap, rowGap: 18 * k }}>
            {finished.map((p) => <HolderCard key={p.id} k={k} photo={p} w={cardW} />)}
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 12 * k, paddingTop: 60 * k }}>
            <PieceIcon size={70 * k} />
            <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (ar ? 30 : 24) * k, color: C.brownSoft }}>{t('holderEmpty')}</Text>
          </View>
        )}
      </ScrollView>
      <TopBar k={k} title={t('albums')} band />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
