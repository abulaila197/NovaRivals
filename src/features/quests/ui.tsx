import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import { AdBadge, AdBreak, BigButton, Sheet, SheetTitle } from '@/features/game/ui';
import { useSparks } from '@/features/game/sparks';
import { GAMES } from '@/features/games/registry';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { DAILY_SPARKS, type Mission } from './data';
import { isDone, useQuests, type LookKind, type Target } from './store';
import { shareInvite } from '@/features/social/invite';
import { missionText } from './text';

/** where a mission's Play button goes: the game or mode the task is about */
export function missionRoute(m: Mission): string {
  const g = m.game;
  switch (m.kind) {
    case 'free': case 'variety': case 'helper': case 'box': return g ? GAMES[g].route : '/free';
    case 'tourFinal': case 'tourWin': return g ? `/tournament/${g}` : '/tournament';
    case 'coop': return g ? `/coop/${g}` : '/coop';
    case 'photo': case 'pieces': return '/albums';
    // a challenge is sent from any Free play result (Challenge button); a friend's challenge opens from their link
    case 'chSend': case 'chWin': return '/free';
    default: return g ? `/league/${g}` : '/league';
  }
}

/** the Play route opens a game straight away (Free play board or a Co-op run), so it is paid on the way in */
function startsGame(m: Mission, r: string) {
  return !!m.game && (r === GAMES[m.game].route || r.startsWith('/coop/'));
}

export function Bolt({ k, size = 14 }: { k: number; size?: number }) {
  return <Svg width={size * 0.9 * k} height={size * k} viewBox="0 0 16 18"><Path d="M9 0 1 10h6l-1 8 9-11H9z" fill={C.spark} stroke={C.brownMid} strokeWidth={1.2} strokeLinejoin="round" /></Svg>;
}

/** progress bar with the count beside it */
export function Progress({ k, m, w }: { k: number; m: Mission; w: number }) {
  const { heavyFont, isRTL } = useI18n();
  const v = Math.min(1, m.have / m.n);
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 * k }}>
      <View style={{ width: w, height: 9 * k, borderRadius: 5 * k, backgroundColor: '#E2CDB0', overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
        <View style={{ width: `${Math.round(v * 100)}%`, height: '100%', backgroundColor: v >= 1 ? '#ECBE47' : '#76B761', borderRadius: 5 * k }} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 12.5 * k, lineHeight: 18 * k, color: C.brownSoft, includeFontPadding: false }}>{`${Math.min(m.have, m.n)}/${m.n}`}</Text>
    </View>
  );
}

/** small chunky button for cards */
export function SmallButton({ k, label, onPress, tone = 'green', icon, disabled }: { k: number; label: string; onPress?: () => void; tone?: 'green' | 'yellow' | 'cream'; icon?: React.ReactNode; disabled?: boolean }) {
  const { heavyFont, lang, isRTL } = useI18n();
  const c = { green: ['#76B761', '#4F8A40', '#FFFFFF'], yellow: ['#ECBE47', '#B88B26', C.brownDark], cream: ['#F6E9D2', '#D9C3A0', C.brownMid] }[tone];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ height: 34 * k, minWidth: 34 * k, borderRadius: 12 * k, paddingHorizontal: 12 * k, backgroundColor: c[0], flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 5 * k, opacity: disabled ? 0.5 : 1, boxShadow: pressed ? `0px ${1 * k}px 0px ${c[1]}` : `0px ${3 * k}px 0px ${c[1]}`, transform: [{ translateY: pressed ? 2 * k : 0 }] })}>
      {icon}
      {label ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: (lang === 'ar' ? 24 : 19) * k, color: c[2], includeFontPadding: false }}>{label}</Text> : null}
    </Pressable>
  );
}

/** "change this mission": plays an ad, then swaps it for another of the same difficulty */
export function ChangeButton({ k, target, onAsk }: { k: number; target: Target; onAsk: (t: Target) => void }) {
  const { t } = useI18n();
  return (
    <SmallButton k={k} tone="cream" label={t('changeMission')} onPress={() => { play('tap'); onAsk(target); }}
      icon={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 * k }}><AdBadge k={k * 0.8} /></View>} />
  );
}

/** the ad, then the swap (one flow used by the Quests page and the Characters page) */
export function useChange() {
  const { swap } = useQuests();
  const [asking, setAsking] = useState<Target | null>(null);
  const [playing, setPlaying] = useState<Target | null>(null);
  return {
    ask: (x: Target) => setAsking(x),
    sheets: (k: number) => (
      <>
        {asking ? <ChangeSheet k={k} onNo={() => setAsking(null)} onYes={() => { setPlaying(asking); setAsking(null); }} /> : null}
        {playing ? <AdBreak k={k} onDone={(ok) => { if (ok) { swap(playing); play('place'); } setPlaying(null); }} /> : null}
      </>
    ),
  };
}

function ChangeSheet({ k, onYes, onNo }: { k: number; onYes: () => void; onNo: () => void }) {
  const { t, bodyFont, lang } = useI18n();
  return (
    <Sheet k={k} onClose={onNo}>
      <SheetTitle k={k}>{t('changeMissionTitle')}</SheetTitle>
      <Text style={{ fontFamily: bodyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownMid, textAlign: 'center' }}>{t('changeMissionBody')}</Text>
      <BigButton k={k} label={t('watchAd')} icon={<AdBadge k={k} />} onPress={onYes} />
      <BigButton k={k} tone="cream" label={t('cancel')} onPress={onNo} />
    </Sheet>
  );
}

/** One mission inside a card: the line, the bar, and Play / Change, or Claim when done. */
export function MissionBody({ k, m, w, target, onChange, onClaim, claimLabel, noChange }: {
  k: number; m: Mission; w: number; target: Target; onChange: (t: Target) => void; onClaim: () => void;
  claimLabel?: string; noChange?: boolean;
}) {
  const { t, lang, bodyFont, isRTL } = useI18n();
  const { pay } = useSparks();
  const done = isDone(m);
  return (
    <View style={{ gap: 8 * k }}>
      <Text numberOfLines={2} style={{ fontFamily: bodyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 25 : 20) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{missionText(m, lang, t)}</Text>
      <Progress k={k} m={m} w={w - 54 * k} />
      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 * k }}>
        {done ? (
          <SmallButton k={k} tone="yellow" label={claimLabel ?? t('claim')} onPress={() => { play('box'); onClaim(); }} />
        ) : (
          <>
            {m.kind === 'invite'
              ? <SmallButton k={k} label={t('invite')} onPress={() => { play('tap'); shareInvite(t); }} />
              : <SmallButton k={k} label={t('play')} onPress={() => { play('tap'); const r = missionRoute(m); if (startsGame(m, r)) pay(() => router.push(r as never)); else router.push(r as never); }} />}
            {!noChange ? <ChangeButton k={k} target={target} onAsk={onChange} /> : null}
          </>
        )}
      </View>
    </View>
  );
}

/** A character just won by missions: big picture, then naming. */
export function CharUnlockedSheet({ k, id, onName }: { k: number; id: CharId; onName: () => void }) {
  const { t, lang } = useI18n();
  const c = CHAR_BY_ID[id];
  const h = 190 * k;
  useEffect(() => { play('unlock'); }, []);
  return (
    <Sheet k={k}>
      <SheetTitle k={k}>{t('charUnlocked')}</SheetTitle>
      <Animated.View entering={appear()} style={{ alignItems: 'center', height: h }}>
        <Image source={c.full} style={{ height: h, width: (c.w / c.h) * h }} contentFit="contain" />
      </Animated.View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 26 * k, lineHeight: 34 * k, color: C.brownDark, textAlign: 'center' }}>{c.name[lang]}</Text>
      <BigButton k={k} tone="yellow" label={t('nameThem')} onPress={onName} />
    </Sheet>
  );
}

/** A skin or weapon just won: the look, Wear it / Later. */
export function LookUnlockedSheet({ k, char, kind, look, onWear, onClose }: { k: number; char: CharId; kind: LookKind; look: string; onWear: () => void; onClose: () => void }) {
  const { t, lang } = useI18n();
  const it = (kind === 'skin' ? LOOKS[char].skins : LOOKS[char].weapons).find((x) => x.id === look);
  const h = 180 * k;
  useEffect(() => { play('unlock'); }, []);
  if (!it) return null;
  return (
    <Sheet k={k} onClose={onClose}>
      <SheetTitle k={k}>{kind === 'skin' ? t('newSkin') : t('newWeapon')}</SheetTitle>
      <Animated.View entering={appear()} style={{ alignItems: 'center', height: h }}>
        <Image source={it.src} style={{ height: h, width: Math.min(260 * k, (it.w / it.h) * h) }} contentFit="contain" />
      </Animated.View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 22 * k, lineHeight: 30 * k, color: C.brownDark, textAlign: 'center' }}>{`${CHAR_BY_ID[char].name[lang]} · ${it.label[lang]}`}</Text>
      <BigButton k={k} label={kind === 'skin' ? t('wearIt') : t('equipIt')} onPress={onWear} />
      <BigButton k={k} tone="cream" label={t('later')} onPress={onClose} />
    </Sheet>
  );
}

/** A banner that drops in when a mission is finished, anywhere in the app. Tap = Quests. */
export function QuestBanner() {
  const { lastDone } = useQuests();
  const { k } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, isRTL, lang } = useI18n();
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!lastDone || Date.now() - lastDone.at > 3000) return;
    setShown(lastDone.at);
    play('mission');
    const id = setTimeout(() => setShown(null), 2600);
    return () => clearTimeout(id);
  }, [lastDone?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown || !lastDone) return null;
  const label = lastDone.target.type === 'daily' ? t('dailyDone') : lastDone.target.type === 'chain' ? t('stepDone') : t('missionDone');
  return (
    <Animated.View key={shown} entering={appear()} exiting={disappear()} pointerEvents="box-none"
      style={{ position: 'absolute', top: Math.max(10 * k, insets.top + 4 * k), left: 0, right: 0, alignItems: 'center', zIndex: 300 }}>
      <Pressable accessibilityRole="button" onPress={() => { setShown(null); router.push('/quests'); }}
        style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 * k, backgroundColor: C.cream, borderRadius: 18 * k, paddingHorizontal: 16 * k, paddingVertical: 8 * k, borderWidth: 2 * k, borderColor: '#ECBE47', boxShadow: `0px ${6 * k}px ${16 * k}px rgba(58,30,16,0.22)` }}>
        <Svg width={20 * k} height={20 * k} viewBox="0 0 24 24" fill="none" stroke="#4F8A40" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownDark, includeFontPadding: false }}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

export { DAILY_SPARKS };
