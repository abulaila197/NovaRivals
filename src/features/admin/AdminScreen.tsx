import { Image } from 'expo-image';
import { imageStats } from '@/features/engine/images';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, ScrollView, Share, View } from 'react-native';
import { LAST_ERROR_KEY } from '@/features/game/GameGuard';
import { clearTapLog, readTapLog } from '@/lib/tapLog';
import { Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/TopBar';
import { CHARACTERS, type CharId } from '@/features/characters/data';
import { GAME_LIST } from '@/features/games/registry';
import type { GameId } from '@/features/games/ids';
import { useI18n } from '@/i18n';
import { checkNow, setTestFirst, updateInfo, type UpdateInfo } from '@/lib/updates';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import * as A from './actions';
import { supportedRates } from '@/lib/frameRate';
import { debugFlags, setDebugFlags, type DebugFlags } from './debug';
import { adminFlags, onAdminFlags, setAdminFlags } from './gate';

/**
 * Admin page (Yazan 2026-12-03, only on phones where the secret code was entered). It edits this phone's save:
 * changes are written at once and shown after "Restart app" (every store reads its save at start).
 * English only: nobody but the team sees it.
 */
export function AdminScreen() {
  // a link to /admin opens nothing unless the code was entered on this phone
  const { k } = useFrame();
  const [open, setOpen] = useState(!!adminFlags().open);
  useEffect(() => onAdminFlags((f) => setOpen(!!f.open)), []);
  if (!open) return <View style={{ flex: 1, backgroundColor: '#F3E5CC' }}><TopBar k={k} title="" /></View>;
  return <AdminPage />;
}

function AdminPage() {
  const { k } = useFrame();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const top = Math.max(34 * k, insets.top + 6 * k) + 64 * k;
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState('');
  const [taps, setTaps] = useState<string[]>([]);
  useEffect(() => { readTapLog().then((r) => setTaps([...r])); }, []);
  const [lastErr, setLastErr] = useState<{ game: string; at: string; msg: string; stack: string } | null>(null);
  useEffect(() => { AsyncStorage.getItem(LAST_ERROR_KEY).then((v) => { if (v) setLastErr(JSON.parse(v)); }).catch(() => {}); }, []);
  const [owned, setOwned] = useState<CharId[]>([]);
  const [levels, setLevels] = useState<Partial<Record<GameId, number>>>({});
  const [upd, setUpd] = useState<UpdateInfo | null>(null);
  const [unlimited, setUnlimited] = useState(!!adminFlags().unlimited);
  const [fps, setFps] = useState(!!adminFlags().fps);
  const [hz, setHz] = useState<0 | 60 | 120>(adminFlags().gameHz ?? 60);
  const [sure, setSure] = useState(false);
  const [dbg, setDbg] = useState<DebugFlags>(debugFlags());
  const flip = (k: keyof DebugFlags, what: string) => { const v = !dbg[k]; setDebugFlags({ [k]: v }); setDbg({ ...dbg, [k]: v }); setNote(v ? `${what} Turn on the frame meter, play, press REC 30s, then share the report. Turns off by itself when the app restarts.` : 'Back to normal.'); };

  const load = async () => {
    setOwned((await A.readPlayer()).owned);
    const l: Partial<Record<GameId, number>> = {};
    for (const g of GAME_LIST) l[g.id] = await A.readLevel(g.id);
    setLevels(l);
    setUpd(await updateInfo());
  };
  useEffect(() => { load(); }, []);
  // every change: write, refresh what this page shows, then ask for a restart
  const run = (label: string, f: () => Promise<unknown>) => async () => {
    await f();
    await load();
    setDirty(true);
    setNote(label);
  };

  const font = { fontFamily: 'Baloo2_800ExtraBold', color: C.brownDark } as const;
  const Btn = ({ label, onPress, tone = 'plain' }: { label: string; onPress: () => void; tone?: 'plain' | 'go' | 'red' }) => (
    <Pressable onPress={onPress} style={({ pressed }) => ({
      paddingHorizontal: 12 * k, paddingVertical: 8 * k, borderRadius: 12 * k, transform: [{ scale: pressed ? 0.96 : 1 }],
      backgroundColor: tone === 'go' ? '#6BBF59' : tone === 'red' ? '#D9534F' : '#F3E0C2', borderWidth: 1.5, borderColor: 'rgba(58,30,16,0.12)',
    })}>
      <Text style={{ ...font, fontSize: 14 * k, color: tone === 'plain' ? C.brownDark : '#FFFFFF' }}>{label}</Text>
    </Pressable>
  );
  const Row = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k }}>{children}</View>;
  const Card = ({ title, children }: { title: string; children: ReactNode }) => (
    <View style={{ width: '100%', backgroundColor: C.cream, borderRadius: 20 * k, padding: 16 * k, gap: 10 * k, boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, color: C.brownDark }}>{title}</Text>
      {children}
    </View>
  );
  const Small = ({ children }: { children: ReactNode }) => <Text style={{ ...font, fontFamily: 'Baloo2_700Bold', fontSize: 13 * k, color: C.brownSoft }}>{children}</Text>;

  return (
    <View style={{ flex: 1, backgroundColor: '#F3E5CC' }}>
      <TopBar k={k} title="Admin" band />
      <ScrollView contentContainerStyle={{ paddingTop: top, paddingBottom: Math.max(110 * k, insets.bottom + 100 * k), paddingHorizontal: 16 * k, gap: 14 * k, alignSelf: 'center', width: '100%', maxWidth: 620 }}>
        <Card title="Updates">
          <Small>{upd ? `Channel: ${upd.channel}${upd.enabled ? '' : ' (no updates here)'}\nUpdate: ${upd.id ? upd.id.slice(0, 8) : 'built in'} · runtime ${upd.runtime ?? '-'}` : '...'}</Small>
          <Row>
            <Btn tone={upd?.testFirst ? 'go' : 'plain'} label={upd?.testFirst ? 'Get updates first: ON' : 'Get updates first: OFF'} onPress={async () => { await setTestFirst(!upd?.testFirst); setUpd(await updateInfo()); setNote('Update channel changed. Press Check now.'); }} />
            <Btn label="Check now" onPress={async () => { const r = await checkNow(); setNote(r === 'none' ? 'Already up to date.' : r === 'off' ? 'Updates only work in store builds.' : r === 'error' ? 'Could not reach the update server.' : 'Updating...'); }} />
          </Row>
        </Card>

        <Card title="Characters, skins and weapons">
          <Row>
            <Btn label="Unlock all" onPress={run('All characters, skins and weapons unlocked.', () => A.setCharacters(true))} />
            <Btn label="Lock all (Bibo only)" onPress={run('Back to Bibo only.', () => A.setCharacters(false))} />
          </Row>
          <Small>Tap a face to unlock or lock that character (with all its skins and weapons).</Small>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * k }}>
            {CHARACTERS.map((c) => {
              const on = owned.includes(c.id);
              return (
                <Pressable key={c.id} onPress={run(`${c.name.en} ${on ? 'locked' : 'unlocked'}.`, () => A.toggleCharacter(c.id))} style={{ alignItems: 'center', width: 58 * k }}>
                  <Image source={on ? c.stamp : c.grey} style={{ width: 50 * k, height: 50 * k }} contentFit="contain" />
                  <Text style={{ ...font, fontSize: 11 * k, color: on ? C.brownDark : C.brownSoft }}>{c.name.en}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card title="Sparks and helpers">
          <Row>
            {[0, 40, 120, 999].map((n) => <Btn key={n} label={`${n} Sparks`} onPress={run(`Sparks set to ${n}.`, () => A.setSparks(n))} />)}
            <Btn label="+10 every helper" onPress={run('+10 of every helper.', () => A.addHelpers(10))} />
          </Row>
          <Row>
            <Btn tone={fps ? 'go' : 'plain'} label={fps ? 'Frame meter: ON' : 'Frame meter: OFF'} onPress={() => { setAdminFlags({ fps: !fps }); setFps(!fps); setNote('Top corner: frames per second of the game (UI) and of the app (JS), and the worst frame of the last second.'); }} />
            <Btn tone="plain" label={`Game frame rate: ${hz ? `${hz} Hz` : 'phone default'}`} onPress={() => { const next = hz === 60 ? 120 : hz === 120 ? 0 : 60; setAdminFlags({ gameHz: next }); setHz(next); setNote(`Android only, from the next game you open. Screen rates here: ${supportedRates().join(', ') || 'unknown (needs build 1.0.2)'}.`); }} />
            <Btn tone="plain" label="Game pictures in memory" onPress={() => { const m = imageStats(); setNote(`Game drawing pictures held now: ${m.count} (${m.mb.toFixed(1)} MB). A game's pictures are freed 20 s after you leave it.`); }} />
            <Btn tone={unlimited ? 'go' : 'plain'} label={unlimited ? 'Unlimited Sparks test: ON' : 'Unlimited Sparks test: OFF'} onPress={() => { setAdminFlags({ unlimited: !unlimited }); setUnlimited(!unlimited); setNote('Shows the Unlimited Sparks view on this phone. Nothing is bought.'); }} />
          </Row>
        </Card>

        <Card title="Drop finder (one at a time, with REC 30s)">
          <Row>
            <Btn tone={dbg.noDraw ? 'go' : 'plain'} label={dbg.noDraw ? 'Game drawing: OFF' : 'Game drawing: on'} onPress={() => flip('noDraw', 'Sky Tower, Jet Hop and Meteor Slash keep running but the screen keeps its last picture.')} />
            <Btn tone={dbg.noHud ? 'go' : 'plain'} label={dbg.noHud ? 'Score and words: OFF' : 'Score and words: on'} onPress={() => flip('noHud', 'Score numbers and pop-up words stop updating in all games.')} />
            <Btn tone={dbg.noSound ? 'go' : 'plain'} label={dbg.noSound ? 'Sounds: OFF' : 'Sounds: on'} onPress={() => flip('noSound', 'The sound output is stopped.')} />
            <Btn tone={dbg.opaque ? 'go' : 'plain'} label={dbg.opaque ? 'Solid game screen: ON' : 'Solid game screen: off'} onPress={() => flip('opaque', 'Sky Tower and Jet Hop draw on a solid screen that the display shows by itself (Android), from the next game you open.')} />
          </Row>
        </Card>

        <Card title="Free play levels">
          {GAME_LIST.map((g) => {
            const lv = levels[g.id] ?? 0;
            return (
              <View key={g.id} style={{ gap: 6 * k }}>
                <Text style={{ ...font, fontSize: 15 * k }}>{t(g.label)} · level {lv + 1}</Text>
                <Row>
                  <Btn label="Level 1" onPress={run(`${t(g.label)}: level 1.`, () => A.setLevel(g.id, 0))} />
                  {[1, 10, 50, 100].map((n) => <Btn key={n} label={`+${n}`} onPress={run(`${t(g.label)}: level ${lv + 1 + n}.`, () => A.setLevel(g.id, lv + n))} />)}
                </Row>
              </View>
            );
          })}
        </Card>

        <Card title="League and Tournament (all games)">
          <Row>
            <Btn label="Bronze only" onPress={run('Only Bronze open.', () => A.setTiers(1))} />
            <Btn label="Up to Gold" onPress={run('Bronze to Gold open.', () => A.setTiers(3))} />
            <Btn label="Up to Diamond" onPress={run('Bronze to Diamond open.', () => A.setTiers(5))} />
            <Btn label="All tiers" onPress={run('Every tier open.', () => A.setTiers(6))} />
          </Row>
          <Row>
            <Btn label="Reset League + Tournament + Co-op" onPress={run('Rival modes reset.', () => A.removeKeys(['nr.modes.v3', 'nr.modes.v2']))} />
          </Row>
        </Card>

        <Card title="Missions">
          <Row>
            <Btn label="Finish running missions" onPress={run('Running missions are done: claim them on the Quests page.', A.finishMissions)} />
            <Btn label="Reset missions" onPress={run('Missions reset.', () => A.removeKeys(['nr.quests.v1']))} />
          </Row>
        </Card>

        <Card title="Albums">
          <Row>
            <Btn label="+10 pieces" onPress={run('+10 album pieces.', () => A.addPieces(10))} />
            <Btn label="+60 pieces" onPress={run('+60 album pieces.', () => A.addPieces(60))} />
            <Btn label="Reset albums" onPress={run('Albums reset.', () => A.removeKeys(['nr.albums.v1']))} />
          </Row>
        </Card>

        <Card title="Last game error">
          <Small>{lastErr ? `${lastErr.game} · ${lastErr.at}\n${lastErr.msg}\n\n${lastErr.stack.slice(0, 1200)}` : 'No game error saved on this phone.'}</Small>
          {lastErr ? <Row><Btn label="Share it" onPress={() => { Share.share({ message: `${lastErr.game} ${lastErr.at}\n${lastErr.msg}\n${lastErr.stack}` }); }} /><Btn label="Clear" onPress={() => { AsyncStorage.removeItem(LAST_ERROR_KEY).catch(() => {}); setLastErr(null); }} /></Row> : null}
        </Card>

        <Card title="Tap log">
          <Small>{taps.length ? `Last steps of opening games (newest last):\n${taps.slice(-14).join('\n')}` : 'Nothing yet. Open a game from Free play, then come back here.'}</Small>
          <Row>
            <Btn label="Share it" onPress={() => { readTapLog().then((r) => Share.share({ message: r.join('\n') || 'empty' })); }} />
            <Btn label="Refresh" onPress={() => { readTapLog().then((r) => setTaps([...r])); }} />
            <Btn label="Clear" onPress={() => { clearTapLog(); setTaps([]); }} />
          </Row>
        </Card>

        <Card title="Whole save">
          <Small>Deletes all progress on this phone, like a new player. Language, sound and this admin page stay.</Small>
          <Row>
            {sure
              ? <><Btn tone="red" label="Yes, delete everything" onPress={async () => { await A.resetAll(); await A.reloadApp(); }} /><Btn label="Cancel" onPress={() => setSure(false)} /></>
              : <Btn tone="red" label="Reset whole save" onPress={() => setSure(true)} />}
          </Row>
          <Row>
            <Btn label="Close admin on this phone" onPress={() => { setAdminFlags({ open: false, unlimited: false }); router.replace('/'); }} />
          </Row>
        </Card>
      </ScrollView>

      {note || dirty ? (
        <View style={{ position: 'absolute', left: 12 * k, right: 12 * k, bottom: Math.max(14 * k, insets.bottom + 8 * k), backgroundColor: C.brownDark, borderRadius: 18 * k, padding: 12 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          <Text style={{ ...font, flex: 1, fontSize: 13 * k, color: '#FFF3E0' }}>{note}</Text>
          {dirty ? <Btn tone="go" label="Restart app" onPress={() => { A.reloadApp(); }} /> : null}
        </View>
      ) : null}
    </View>
  );
}
