import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Stars } from '@/components/Stars';
import { TopBar } from '@/components/TopBar';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import { NameSheet } from '@/features/characters/NameSheet';
import { usePlayer } from '@/features/characters/store';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { listWidth, useFrame } from '@/theme/scale';
import { DAILY_SPARKS, chainSteps, missionSkins, missionWeapons } from './data';
import { isDone, looksOrder, useQuests, type LookKind } from './store';
import { Bolt, CharUnlockedSheet, LookUnlockedSheet, MissionBody, SmallButton, useChange } from './ui';

const BACKDROP = require('../../../assets/images/backdrop.webp');

function Card({ k, children }: { k: number; children: React.ReactNode }) {
  return <View style={{ backgroundColor: C.cream, borderRadius: 20 * k, padding: 14 * k, gap: 10 * k, boxShadow: `0px ${3 * k}px 0px #E2CDB0, 0px ${8 * k}px ${16 * k}px rgba(90,52,32,0.10)` }}>{children}</View>;
}
function Heading({ k, children }: { k: number; children: string }) {
  const { titleFont, lang, isRTL } = useI18n();
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 22 * k, lineHeight: (lang === 'ar' ? 36 : 28) * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left', marginTop: 8 * k }}>{children}</Text>;
}

/**
 * Quests (home side button): today's 3 daily quests (5 Sparks each), the next character's unlock chain, and every
 * owned character's next skin and weapon (main character first; only the main's play counts).
 */
export function QuestsScreen() {
  const { k, W } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, lang, isRTL, heavyFont, bodyFont } = useI18n();
  const { player, charState, update, setMain } = usePlayer();
  const { save, claimChain, claimLook, claimDaily } = useQuests();
  const change = useChange();
  const [unlocked, setUnlocked] = useState<CharId | null>(null);
  const [naming, setNaming] = useState<CharId | null>(null);
  const [newLook, setNewLook] = useState<{ char: CharId; kind: LookKind; look: string } | null>(null);
  const w = listWidth(k, W);
  const inner = w - 28 * k;
  const row = isRTL ? 'row-reverse' : 'row';
  const main: CharId = player.main && player.main in CHAR_BY_ID ? player.main : 'bibo';
  const top = Math.max(34 * k, insets.top + 6 * k) + 62 * k;

  const ch = save.chain;
  const chChar = ch.char ? CHAR_BY_ID[ch.char] : null;
  const chReady = !!ch.char && ch.step >= chainSteps(ch.char);

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <ScrollView contentContainerStyle={{ paddingTop: top, paddingBottom: Math.max(30 * k, insets.bottom + 20 * k), alignItems: 'center' }}>
        <View style={{ width: w, gap: 10 * k }}>
          {/* daily */}
          <Heading k={k}>{t('dailyQuests')}</Heading>
          {save.daily.list.map((d, slot) => (
            <Card key={`${save.daily.day}-${slot}-${d.m.seed}`} k={k}>
              <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 4 * k, backgroundColor: '#FFF1C9', borderRadius: 10 * k, paddingHorizontal: 8 * k, paddingVertical: 1 * k }}>
                  <Bolt k={k} />
                  <Text style={{ fontFamily: heavyFont, fontSize: 14 * k, lineHeight: 20 * k, color: C.brown }}>{`+${DAILY_SPARKS}`}</Text>
                </View>
                {d.claimed ? <Check k={k} /> : null}
              </View>
              {d.claimed ? (
                <Text numberOfLines={2} style={{ fontFamily: bodyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 25 : 20) * k, color: C.brownSoft, textAlign: isRTL ? 'right' : 'left' }}>{t('dailyClaimed')}</Text>
              ) : (
                <MissionBody k={k} m={d.m} w={inner} target={{ type: 'daily', slot }} onChange={change.ask} onClaim={() => claimDaily(slot)} noChange={d.swapped} />
              )}
            </Card>
          ))}

          {/* next character */}
          {chChar ? (
            <>
              <Heading k={k}>{t('nextCharacter')}</Heading>
              <Card k={k}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 12 * k }}>
                  <Image source={chReady ? chChar.stamp : chChar.grey} style={{ width: 64 * k, height: 64 * k }} contentFit="contain" transition={0} />
                  <View style={{ flex: 1, gap: 2 * k, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 22 * k, lineHeight: 28 * k, color: C.brownDark }}>{chChar.name[lang]}</Text>
                    <Stars n={chChar.stars} size={12} k={k} />
                  </View>
                  <StepDots k={k} done={ch.step} total={chainSteps(chChar.id)} />
                </View>
                {chReady ? (
                  <SmallButton k={k} tone="yellow" label={t('unlockNow')} onPress={() => { const id = claimChain(); if (id) setUnlocked(id); }} />
                ) : ch.m ? (
                  <MissionBody k={k} m={ch.m} w={inner} target={{ type: 'chain' }} onChange={change.ask} onClaim={() => {}} />
                ) : null}
              </Card>
            </>
          ) : null}

          {/* skins and weapons */}
          {player.owned.length ? <Heading k={k}>{t('looksMissions')}</Heading> : null}
          {looksOrder(player.owned, main).map((id) => {
            const L = save.looks[id];
            if (!L || (!L.skin.m && !L.weapon.m)) return null;
            const c = CHAR_BY_ID[id];
            const isMain = id === main;
            const name = charState(id).name || c.name[lang];
            return (
              <Card key={id} k={k}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 10 * k }}>
                  <Image source={c.stamp} style={{ width: 44 * k, height: 44 * k }} contentFit="contain" transition={0} />
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, lineHeight: 26 * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}>{name}</Text>
                  {isMain ? (
                    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 13 * k, lineHeight: 18 * k, color: '#4F8A40' }}>{t('onHome')}</Text>
                  ) : (
                    <SmallButton k={k} tone="cream" label={t('useOnHome')} onPress={() => setMain(id)} />
                  )}
                </View>
                {!isMain ? <Text numberOfLines={2} style={{ fontFamily: bodyFont, fontSize: 13 * k, lineHeight: (lang === 'ar' ? 22 : 18) * k, color: C.brownSoft, textAlign: isRTL ? 'right' : 'left' }}>{t('countsAsMain')}</Text> : null}
                {(['skin', 'weapon'] as const).map((kind) => {
                  const lc = L[kind];
                  if (!lc.m) return null;
                  const list = kind === 'skin' ? missionSkins(id) : missionWeapons(id);
                  const lookId = list[lc.i];
                  const look = (kind === 'skin' ? LOOKS[id].skins : LOOKS[id].weapons).find((x) => x.id === lookId);
                  return (
                    <View key={kind} style={{ flexDirection: row, gap: 10 * k, borderTopWidth: 1 * k, borderColor: 'rgba(90,52,32,0.10)', paddingTop: 10 * k }}>
                      <View style={{ width: 52 * k, alignItems: 'center', gap: 2 * k }}>
                        {look ? <Image source={look.src} style={{ width: 48 * k, height: 48 * k, opacity: isDone(lc.m) ? 1 : 0.6 }} contentFit="contain" transition={0} /> : null}
                        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: heavyFont, fontSize: 10.5 * k, lineHeight: 15 * k, color: C.brownSoft }}>{kind === 'skin' ? t('skin') : t('weapon')}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <MissionBody k={k} m={lc.m} w={inner - 62 * k} target={{ type: 'look', char: id, kind }} onChange={change.ask}
                          onClaim={() => { const look2 = claimLook(id, kind); if (look2) setNewLook({ char: id, kind, look: look2 }); }} />
                      </View>
                    </View>
                  );
                })}
              </Card>
            );
          })}
        </View>
      </ScrollView>
      <TopBar k={k} title={t('quests')} band />
      {change.sheets(k)}
      {unlocked ? <CharUnlockedSheet k={k} id={unlocked} onName={() => { setNaming(unlocked); setUnlocked(null); }} /> : null}
      {newLook ? (
        <LookUnlockedSheet k={k} {...newLook} onClose={() => setNewLook(null)}
          onWear={() => { update(newLook.char, newLook.kind === 'skin' ? { skin: newLook.look } : { weapon: newLook.look }); setNewLook(null); }} />
      ) : null}
      <NameSheet k={k} open={!!naming} initial="" onClose={() => setNaming(null)} onSave={(n) => { if (naming) update(naming, { name: n }); setNaming(null); }} />
    </View>
  );
}

function Check({ k }: { k: number }) {
  return (
    <View style={{ width: 24 * k, height: 24 * k, borderRadius: 12 * k, backgroundColor: '#76B761', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={12 * k} height={12 * k} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12l5 5 9-10" /></Svg>
    </View>
  );
}

/** steps of a character chain as small dots: done = gold, now = ring */
function StepDots({ k, done, total }: { k: number; done: number; total: number }) {
  const { isRTL } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 4 * k }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ width: 9 * k, height: 9 * k, borderRadius: 4.5 * k, backgroundColor: i < done ? '#ECBE47' : '#E2CDB0', borderWidth: i === done ? 2 * k : 0, borderColor: '#76B761' }} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC' } });
