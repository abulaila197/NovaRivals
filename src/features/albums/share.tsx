import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { Text } from '@/components/AppText';
import { captureRef } from 'react-native-view-shot';
import { FACES } from '@/features/characters/faces';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { F } from '@/theme/fonts';
import { ALBUMS, type PhotoDef } from './data';

const LOGO = require('../../../assets/images/logo.webp');

/** The share picture of a finished photo (9:16, drawn at 360 x 640, saved at 1080 x 1920). */
export function PhotoCard({ photo, char, name }: { photo: PhotoDef; char: keyof typeof FACES; name: string }) {
  const { lang, titleFont, heavyFont, isRTL } = useI18n();
  const ar = lang === 'ar';
  const album = ALBUMS.find((a) => a.photos.includes(photo));
  return (
    <View style={{ width: 360, height: 640, backgroundColor: C.cream, overflow: 'hidden' }}>
      <Image source={photo.src} style={{ position: 'absolute', top: 0, left: 0, width: 360, height: 645 }} contentFit="cover" transition={0} />
      <View style={{ position: 'absolute', top: 16, left: 0, right: 0, alignItems: 'center' }}>
        <Image source={LOGO} style={{ width: 74, height: 71 }} contentFit="contain" transition={0} />
      </View>
      <View style={{ position: 'absolute', left: 18, right: 18, bottom: 46, backgroundColor: 'rgba(255,248,236,0.94)', borderRadius: 18, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', gap: 2 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 24, lineHeight: ar ? 40 : 30, color: C.brownDark }}>{photo.name[lang]}</Text>
        {album ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14, lineHeight: ar ? 24 : 19, color: C.brownSoft }}>{album.name[lang]}</Text> : null}
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <Image source={FACES[char]} style={{ width: 34, height: 34 }} contentFit="contain" transition={0} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 16, lineHeight: ar ? 28 : 22, color: C.brownDark }}>{name}</Text>
        </View>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 32, backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.bodyHeavy, fontSize: 13, lineHeight: 18, color: '#FFE7B8' }}>@nova_verse4</Text>
      </View>
    </View>
  );
}

/** Share a finished photo as a picture through the phone's share menu (Yazan 2026-12-03: picture only). */
export function usePhotoShare() {
  const { t, lang } = useI18n();
  const you = useYou();
  const ref = useRef<View>(null);
  const [photo, setPhoto] = useState<PhotoDef | null>(null);
  const busy = useRef(false);
  const share = async (p: PhotoDef) => {
    if (busy.current) return;
    busy.current = true;
    const msg = t('photoShareMsg').replace('{name}', p.name[lang]);
    try {
      if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
        await Share.share({ message: msg });
        return;
      }
      setPhoto(p);
      await new Promise((r) => setTimeout(r, 350));
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, height: 1920, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('share'), UTI: 'public.png' });
    } catch {
      // the share menu closed or the picture failed: nothing to do
    } finally {
      setPhoto(null);
      busy.current = false;
    }
  };
  const host = photo ? (
    <View pointerEvents="none" style={{ position: 'absolute', left: -2000, top: 0 }}>
      <View ref={ref} collapsable={false}>
        <PhotoCard photo={photo} char={you.char} name={you.name[lang]} />
      </View>
    </View>
  ) : null;
  return { share, host };
}
