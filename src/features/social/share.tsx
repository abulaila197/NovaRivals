import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import type { CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { BigButton } from '@/features/game/ui';
import type { GameDef } from '@/features/games/types';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { F } from '@/theme/fonts';
import { track } from '@/features/quests/bus';
import { challengeUrl, clockText, type Challenge } from './links';

const LOGO = require('../../../assets/images/logo.webp');

/** what the picture shows: the game, a small line (Level 58) and the big number (1:23 or a score) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CardInfo = { game: GameDef<any>; line: string; big: string };

/** The share picture (4:5, drawn at 360 x 450 and saved at 1080 x 1350). */
export function ShareCard({ info, char, name }: { info: CardInfo; char: CharId; name: string }) {
  const { t, titleFont, heavyFont, lang, isRTL } = useI18n();
  const ar = lang === 'ar';
  return (
    <View style={{ width: 360, height: 450, backgroundColor: C.cream, overflow: 'hidden' }}>
      <Image source={info.game.cardBg} style={{ width: 360, height: 196 }} contentFit="cover" transition={0} />
      <View style={{ position: 'absolute', top: 14, left: 0, right: 0, alignItems: 'center' }}>
        <Image source={LOGO} style={{ width: 70, height: 67 }} contentFit="contain" transition={0} />
      </View>
      <View style={{ alignItems: 'center', marginTop: -26 }}>
        <View style={{ backgroundColor: C.brownMid, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 4, borderWidth: 3, borderColor: C.cream }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 22, lineHeight: ar ? 36 : 30, color: '#FFFFFF' }}>{t(info.game.label)}</Text>
        </View>
        <Text style={{ fontFamily: heavyFont, fontSize: 15, lineHeight: ar ? 26 : 20, color: C.brownSoft, marginTop: 8 }}>{info.line}</Text>
        <Text style={{ fontFamily: F.title, fontSize: 58, lineHeight: 66, color: C.brownDark }}>{info.big}</Text>
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <Image source={FACES[char]} style={{ width: 40, height: 40 }} contentFit="contain" transition={0} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 18, lineHeight: ar ? 30 : 24, color: C.brownDark }}>{name}</Text>
        </View>
        <Text style={{ fontFamily: titleFont, fontSize: 24, lineHeight: ar ? 40 : 32, color: '#E08A1E', marginTop: 6 }}>{t('shareBeat')}</Text>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 34, backgroundColor: C.brownMid, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.bodyHeavy, fontSize: 13, lineHeight: 18, color: '#FFE7B8' }}>@nova_verse4</Text>
      </View>
    </View>
  );
}

/**
 * Share (a picture of your result, through the phone's share menu) and Challenge (a link a friend taps to play the same
 * board or run). Put `host` anywhere on the screen: it draws the picture off screen only while it is being saved.
 */
export function useShareKit() {
  const { t, lang } = useI18n();
  const you = useYou();
  const ref = useRef<View>(null);
  const [card, setCard] = useState<CardInfo | null>(null);
  const busy = useRef(false);

  const shareCard = async (info: CardInfo) => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
        await Share.share({ message: `${t(info.game.label)} · ${info.line} · ${info.big}\n${t('shareBeat')}` });
        return;
      }
      setCard(info);
      // two frames: the picture lays out and its images draw before it is saved
      await new Promise((r) => setTimeout(r, 350));
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, height: 1350, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('share'), UTI: 'public.png' });
    } catch {
      // the share menu closed or the picture failed: nothing to do
    } finally {
      setCard(null);
      busy.current = false;
    }
  };

  const shareChallenge = async (c: Challenge, game: GameDef<any>) => {
    const url = challengeUrl(c);
    const msg = ('l' in c ? t('chMsg').replace('{n}', String(game.getLevel(c.l).number)).replace('{time}', clockText(c.t)) : t('chMsgScore').replace('{score}', c.p.toLocaleString('en-US')))
      .replace('{name}', c.name)
      .replace('{game}', t(game.label))
      .replace('{url}', url);
    try {
      const r = await Share.share(Platform.OS === 'ios' ? { message: msg } : { message: msg, title: t('challenge') });
      if (r.action === Share.sharedAction) track({ t: 'chSend' });
    } catch { /* closed */ }
  };

  const host = card ? (
    <View pointerEvents="none" style={{ position: 'absolute', left: -2000, top: 0 }}>
      <View ref={ref} collapsable={false}>
        <ShareCard info={card} char={you.char} name={you.name[lang]} />
      </View>
    </View>
  ) : null;

  return { host, shareCard, shareChallenge, you };
}

/** Share and Challenge side by side, under a result's main button */
export function ShareRow({ k, onShare, onChallenge }: { k: number; onShare: () => void; onChallenge?: () => void }) {
  const { t, isRTL } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 * k }}>
      <View style={{ flex: 1 }}><BigButton k={k} tone="cream" label={t('share')} onPress={onShare} /></View>
      {onChallenge ? <View style={{ flex: 1 }}><BigButton k={k} tone="cream" label={t('challenge')} onPress={onChallenge} /></View> : null}
    </View>
  );
}

/** a challenge's target, a small pill under the header */
export function ChallengePill({ k, y, text }: { k: number; y: number; text: string }) {
  const { heavyFont, lang, isRTL } = useI18n();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: y, left: 0, right: 0, alignItems: 'center', zIndex: 6 }}>
      <View style={{ backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 3 * k, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 * k }}>
        <SwordsLight k={k} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: '#FFE7B8' }}>{text}</Text>
      </View>
    </View>
  );
}
function SwordsLight({ k }: { k: number }) {
  return (
    <Svg width={16 * k} height={16 * k} viewBox="0 0 24 24">
      <Path d="M3 3l10 10M21 3 11 13M5 17l-2 4 4-2M19 17l2 4-4-2M7 15l2 2M17 15l-2 2" stroke="#FFE7B8" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
