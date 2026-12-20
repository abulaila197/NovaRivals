import { Staged } from '@/components/Staged';
import { useMenuTab, usePageExit } from '@/features/menu/layers';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { LockBadge, ProgressBar } from '@/features/characters/CharactersGrid';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { listWidth, useFrame, WIDE_W } from '@/theme/scale';
import { ALBUMS, PHOTO_AR, pieceCount, type PhotoDef } from './data';
import { CardHolder } from './CardHolder';
import { PieceIcon } from './DropsRow';
import { Board } from './PieceArt';
import { useAlbums } from './store';

const BACKDROP = require('../../../assets/images/backdrop.webp');
const EMPTY: number[] = [];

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
            style={{ flex: 1, height: 38 * k, borderRadius: 14 * k, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.cream : 'transparent', boxShadow: on ? `0px ${2 * k}px 0px ${C.shadow}` : undefined }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: on ? C.brownDark : C.brownSoft }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A photo in an album: finished = the full photo; started (or next in line) = its board so far; later = blurred and locked.
 * Light to draw (Yazan 2026-12-14, the page lagged on open): a flat border instead of a blurred shadow, and every text
 * at a size worked out here (no fit-to-width measuring, which lays each text out twice).
 */
const PhotoTile = memo(function PhotoTile({ k, photo, w, state, placed, waiting }: { k: number; photo: PhotoDef; w: number; state: 'done' | 'open' | 'locked'; placed: number[]; waiting: number }) {
  const layer = usePageExit() !== null;
  const { t, heavyFont, lang } = useI18n();
  const h = w / PHOTO_AR;
  const total = pieceCount(photo);
  const name = photo.name[lang];
  const ar = lang === 'ar';
  // long titles (three rivals) shrink to stay on one line
  const nameSize = Math.max(9.5 * k, Math.min(13 * k, w / (name.length * (ar ? 0.5 : 0.58))));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={() => (state === 'locked' ? play('wrong') : router.push({ pathname: '/albums/[photo]', params: layer ? { photo: photo.id, l: '1' } : { photo: photo.id } }))}
      style={({ pressed }) => ({ width: w, alignItems: 'center', gap: 4 * k, transform: [{ scale: pressed ? 0.96 : 1 }] })}
    >
      <View style={{ width: w, height: h, borderRadius: 12 * k, padding: 3 * k, backgroundColor: C.cream, borderWidth: 1.5 * k, borderColor: '#E0C9A6' }}>
        <View style={{ flex: 1, borderRadius: 9 * k, overflow: 'hidden' }}>
          {state === 'done' ? (
            <Image source={photo.thumb} style={{ flex: 1 }} contentFit="cover" transition={0} />
          ) : state === 'open' ? (
            <Board photo={photo} width={w - 6 * k} placed={placed} />
          ) : (
            <>
              <Image source={photo.blur} style={{ flex: 1 }} contentFit="cover" transition={0} />
              <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(243,229,204,0.55)', alignItems: 'center', justifyContent: 'center', gap: 6 * k }}>
                <LockBadge k={k} size={30} />
                <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: Math.min(13 * k, w / 7.5), lineHeight: Math.min(13 * k, w / 7.5) * (ar ? 1.7 : 1.4), color: C.brownMid }}>{t('albumPieces').replace('{n}', String(total))}</Text>
              </View>
            </>
          )}
        </View>
        {waiting > 0 ? (
          <View style={{ position: 'absolute', top: -7 * k, right: -7 * k, minWidth: 26 * k, height: 26 * k, borderRadius: 13 * k, paddingHorizontal: 5 * k, backgroundColor: '#E46F73', borderWidth: 2.5 * k, borderColor: C.cream, alignItems: 'center', justifyContent: 'center' }}>
            <Text numberOfLines={1} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: (waiting > 99 ? 11 : 13) * k, lineHeight: 16 * k, color: '#FFFFFF', includeFontPadding: false }}>{waiting > 99 ? '99+' : waiting}</Text>
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: nameSize, lineHeight: nameSize * (ar ? 1.7 : 1.4), color: state === 'locked' ? C.brownSoft : C.brownMid, maxWidth: w }}>{name}</Text>
      {state === 'open' ? (
        <View style={{ alignItems: 'center', gap: 2 * k }}>
          <ProgressBar k={k} value={placed.length / total} width={Math.min(70, w / k - 16)} />
          <Text style={{ fontFamily: heavyFont, fontSize: 11.5 * k, lineHeight: 16 * k, color: C.brownSoft }}>{`${placed.length}/${total}`}</Text>
        </View>
      ) : null}
    </Pressable>
  );
});

/**
 * Albums (replaces Signatures, Yazan 2026-12-03). Albums tab: every photo of every album in order; new pieces always go
 * to the first photo not fully collected, the rest wait locked. Card holder tab: the finished photos.
 */
export function AlbumsScreen() {
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, titleFont, heavyFont, lang, isRTL } = useI18n();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTabNow] = useState<Tab>(params.tab === 'holder' ? 'holder' : 'albums');
  const list = useRef<FlatList<(typeof ALBUMS)[number]>>(null);
  // the card holder shows under the tabs at the top: the list goes back to the top first
  const setTab = useCallback((t: Tab) => { if (t === 'holder') list.current?.scrollToOffset({ offset: 0, animated: false }); setTabNow(t); }, []);
  // kept-alive (Home layer): the photo screen's "card holder" button switches this page's tab
  const inLayer = usePageExit() !== null;
  useMenuTab('albums', useCallback((t: string) => setTab(t === 'holder' ? 'holder' : 'albums'), [setTab]), inLayer);
  const { save, current } = useAlbums();
  const ar = lang === 'ar';
  const top = Math.max(34 * k, insets.top + 6 * k) + 56 * k;
  const listW = listWidth(k, W);
  const side = (W - listW) / 2;
  const wide = W >= WIDE_W;
  const gap = 14 * k;
  const cols = wide ? 5 : 3;
  const tileW = (listW - gap * (cols - 1)) / cols;
  const finished = ALBUMS.flatMap((a) => a.photos).filter((p) => save.done.includes(p.id) || (save.placed[p.id]?.length ?? 0) >= pieceCount(p));
  const stateOf = (p: PhotoDef): 'done' | 'open' | 'locked' => {
    if ((save.placed[p.id]?.length ?? 0) >= pieceCount(p)) return 'done';
    return (save.got[p.id]?.length ?? 0) > 0 || current?.id === p.id ? 'open' : 'locked';
  };
  const row = isRTL ? 'row-reverse' : 'row';
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      {/* one row per album, drawn as it scrolls near (Yazan 2026-12-14: opening drew every photo at once) */}
      {/* Dec 20 (Yazan's REC: switching Albums / Card holder dropped to 28 fps): the tab used to empty the list, so every
          switch back built all album rows again. Both tabs now stay built: the album rows are only hidden on the card
          holder tab, and the card holder (built with the page, under the splash) is only hidden on the albums tab. */}
      <FlatList
        ref={list}
        data={ALBUMS}
        extraData={tab}
        scrollEnabled={tab === 'albums'}
        keyExtractor={(a) => a.id}
        initialNumToRender={1}
        maxToRenderPerBatch={1}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={{ paddingTop: top + 14 * k, paddingBottom: insets.bottom + 30 * k, paddingHorizontal: side }}
        ListHeaderComponent={<View style={{ marginBottom: 18 * k }}><Tabs k={k} tab={tab} setTab={setTab} w={listW} /></View>}
        ItemSeparatorComponent={() => <View style={{ height: 22 * k }} />}
        renderItem={({ item: a }) => {
          const n = a.photos.filter((p) => stateOf(p) === 'done').length;
          return (
            <View style={{ gap: 12 * k, opacity: tab === 'albums' ? 1 : 0 }} pointerEvents={tab === 'albums' ? undefined : 'none'}>
              <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
                <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: titleFont, fontSize: 22 * k, lineHeight: (ar ? 38 : 30) * k, color: C.brownDark }}>{a.name[lang]}</Text>
                <Text style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (ar ? 26 : 21) * k, color: C.brownSoft }}>{`${n}/${a.photos.length}`}</Text>
              </View>
              <View style={{ flexDirection: row, flexWrap: 'wrap', columnGap: gap, rowGap: 16 * k }}>
                {/* the first rows at once, then a row a frame (Dec 20 no-hitch plan: opening built every tile in one go) */}
                <Staged first={cols * 2} per={cols}>
                  {a.photos.map((p) => {
                    const placed = save.placed[p.id] ?? EMPTY;
                    const waiting = (save.got[p.id]?.length ?? 0) - placed.length;
                    return <PhotoTile key={p.id} k={k} photo={p} w={tileW} state={stateOf(p)} placed={placed} waiting={waiting} />;
                  })}
                </Staged>
              </View>
            </View>
          );
        }}
      />
      {tab === 'holder' && !finished.length ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: top + 14 * k + 46 * k + 18 * k, alignItems: 'center', gap: 12 * k, paddingTop: 60 * k }}>
          <PieceIcon size={70 * k} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 17 * k, lineHeight: (ar ? 30 : 24) * k, color: C.brownSoft }}>{t('holderEmpty')}</Text>
        </View>
      ) : null}
      {finished.length ? (
        <View pointerEvents={tab === 'holder' ? undefined : 'none'} style={{ position: 'absolute', left: 0, width: W, top: top + 14 * k + 46 * k + 16 * k, height: H - (top + 76 * k) - insets.bottom - 18 * k, opacity: tab === 'holder' ? 1 : 0 }}>
          <CardHolder k={k} W={W} top={0} height={H - (top + 76 * k) - insets.bottom - 18 * k} photos={finished} />
        </View>
      ) : null}
      <TopBar k={k} title={t('albums')} band />
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
