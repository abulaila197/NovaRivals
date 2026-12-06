import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { LOOKS } from '@/features/characters/looks';
import { NameSheet } from '@/features/characters/NameSheet';
import { usePlayer } from '@/features/characters/store';
import { BigButton, Sheet, SheetTitle } from '@/features/game/ui';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { chainSteps, missionSkins, missionWeapons } from './data';
import { useQuests, type LookKind } from './store';
import { CharUnlockedSheet, LookUnlockedSheet, MissionBody, useChange } from './ui';

type Info = { kind: LookKind | 'char'; look: string; paid: boolean };

/**
 * Tapping a locked character or look on the Characters page: what unlocks it. The running mission shows with its bar,
 * Play and Change; anything further down the line says what comes first.
 */
export function MissionSheet({ k, id, info, onClose }: { k: number; id: CharId; info: Info; onClose: () => void }) {
  const { t, lang, bodyFont } = useI18n();
  const { player, update, setMain } = usePlayer();
  const { save, claimChain, claimLook } = useQuests();
  const change = useChange();
  const [won, setWon] = useState<'char' | string | null>(null);
  const [naming, setNaming] = useState(false);
  const c = CHAR_BY_ID[id];
  const owned = player.owned.includes(id);
  const w = Math.min(330 * k, 460) - 44 * k;
  const note = (text: string) => <Text style={{ fontFamily: bodyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownMid, textAlign: 'center' }}>{text}</Text>;

  if (won === 'char') return <><CharUnlockedSheet k={k} id={id} onName={() => { setWon(null); setNaming(true); }} /></>;
  if (naming) return <NameSheet k={k} open initial="" onClose={onClose} onSave={(n) => { update(id, { name: n }); onClose(); }} />;
  if (won && info.kind !== 'char') {
    return <LookUnlockedSheet k={k} char={id} kind={info.kind} look={won} onClose={onClose}
      onWear={() => { update(id, info.kind === 'skin' ? { skin: won } : { weapon: won }); onClose(); }} />;
  }

  let title = t('mission');
  let body: React.ReactNode = null;
  if (info.kind === 'char') {
    title = c.name[lang];
    const ch = save.chain;
    if (ch.char !== id) {
      const first = ch.char ? CHAR_BY_ID[ch.char].name[lang] : '';
      body = note(first ? t('unlockFirst').replace('{name}', first) : t('lockedMission'));
    } else if (ch.step >= chainSteps(id)) {
      body = <BigButton k={k} tone="yellow" label={t('unlockNow')} onPress={() => { if (claimChain()) setWon('char'); }} />;
    } else if (ch.m) {
      body = (
        <View style={{ gap: 6 * k }}>
          {note(t('stepOf').replace('{a}', String(ch.step + 1)).replace('{b}', String(chainSteps(id))))}
          <MissionBody k={k} m={ch.m} w={w} target={{ type: 'chain' }} onChange={change.ask} onClaim={() => {}} />
        </View>
      );
    }
  } else {
    const kind = info.kind;
    const look = (kind === 'skin' ? LOOKS[id].skins : LOOKS[id].weapons).find((x) => x.id === info.look);
    title = look?.label[lang] ?? t('mission');
    const list = kind === 'skin' ? missionSkins(id) : missionWeapons(id);
    const lc = save.looks[id]?.[kind];
    if (info.paid) body = <BigButton k={k} tone="yellow" label={t('openShop')} onPress={() => { onClose(); router.push('/shop?tab=skins' as never); }} />;
    else if (!owned) body = note(t('unlockCharFirst'));
    else if (!lc?.m || list[lc.i] !== info.look) {
      const prev = list[list.indexOf(info.look) - 1];
      const prevLook = (kind === 'skin' ? LOOKS[id].skins : LOOKS[id].weapons).find((x) => x.id === prev);
      body = note(prevLook ? t('unlockFirst').replace('{name}', prevLook.label[lang]) : t('lockedMission'));
    } else {
      const isMain = (player.main ?? 'bibo') === id;
      body = (
        <View style={{ gap: 8 * k }}>
          {!isMain ? note(t('countsAsMain')) : null}
          <MissionBody k={k} m={lc.m} w={w} target={{ type: 'look', char: id, kind }} onChange={change.ask}
            onClaim={() => { const l = claimLook(id, kind); if (l) setWon(l); }} />
          {!isMain ? <BigButton k={k} tone="cream" label={t('useOnHome')} onPress={() => setMain(id)} /> : null}
        </View>
      );
    }
  }
  return (
    <>
      <Sheet k={k} onClose={onClose}>
        <SheetTitle k={k}>{title}</SheetTitle>
        {body}
      </Sheet>
      {change.sheets(k)}
    </>
  );
}
