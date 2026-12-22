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
import { Staged } from '@/components/Staged';
import { debugFlags, setDebugFlags, type DebugFlags } from './debug';
import { setNoAdsNextStart } from '@/lib/ads';
import { setMenuTestNext, type MenuTest } from '@/features/menu/layers';
import { loadPageModeNow, setLoadPageMode, type LoadPageMode } from '@/features/start/boot';
import { adminFlags, GAME_HZ, onAdminFlags, setAdminFlags } from './gate';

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

/* Dec 20: these used to be made inside AdminPage, so React saw NEW component types on every change (a switch, the tap
 * log, a note) and threw away and rebuilt every card. Made once here, a change only updates what changed. */
const font = { fontFamily: 'Baloo2_800ExtraBold', color: C.brownDark } as const;
function Btn({ k, label, onPress, tone = 'plain' }: { k: number; label: string; onPress: () => void; tone?: 'plain' | 'go' | 'red' }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({
      paddingHorizontal: 12 * k, paddingVertical: 8 * k, borderRadius: 12 * k, transform: [{ scale: pressed ? 0.96 : 1 }],
      backgroundColor: tone === 'go' ? '#6BBF59' : tone === 'red' ? '#D9534F' : '#F3E0C2', borderWidth: 1.5, borderColor: 'rgba(58,30,16,0.12)',
    })}>
      <Text style={{ ...font, fontSize: 14 * k, color: tone === 'plain' ? C.brownDark : '#FFFFFF' }}>{label}</Text>
    </Pressable>
  );
}
function Row({ k, children }: { k: number; children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k }}>{children}</View>;
}
function Card({ k, title, children }: { k: number; title: string; children: ReactNode }) {
  return (
    <View style={{ width: '100%', backgroundColor: C.cream, borderRadius: 20 * k, padding: 16 * k, gap: 10 * k, boxShadow: `0px ${3 * k}px 0px #E2CDB0` }}>
      <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 20 * k, color: C.brownDark }}>{title}</Text>
      {children}
    </View>
  );
}
function Small({ k, children }: { k: number; children: ReactNode }) {
  return <Text style={{ ...font, fontFamily: 'Baloo2_700Bold', fontSize: 13 * k, color: C.brownSoft }}>{children}</Text>;
}

const LOAD_PAGE_NEXT: Record<LoadPageMode, LoadPageMode> = { B: 'A', A: 'off', off: 'B' };
const LOAD_PAGE_LABEL: Record<LoadPageMode, string> = { B: 'split B', A: 'split A', off: 'off' };
const LOAD_PAGE_NOTE: Record<LoadPageMode, string> = {
  B: 'NOVA about 2 s, then the Final Charge loading page holds the menus, sounds and first ad.',
  A: 'NOVA also holds the menu building, then the loading page only waits for sounds and the first ad.',
  off: 'no loading page, NOVA holds everything (as before).',
};
const OLD_KEPT: MenuTest[] = ['attached', 'attached:characters', 'attached:albums', 'attached:shop', 'attached:quests'];
const OLD_KEPT_LABEL = ['all 4', 'Characters', 'Albums', 'Shop', 'Quests'];

function AdminPage() {
  const { k } = useFrame();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const top = Math.max(34 * k, insets.top + 6 * k) + 64 * k;
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState('');
  const [oldKept, setOldKept] = useState(0);
  const [loadPage, setLoadPage] = useState<LoadPageMode>(loadPageModeNow());
  const startTest = (v: MenuTest, what: string) => { void setMenuTestNext(v); setNote(`The next time the app starts (only that once): ${what} Close the app fully, open it, wait 10 s on Home with Sparks not full, then share the START report.`); };
  const [taps, setTaps] = useState<string[]>([]);
  useEffect(() => { readTapLog().then((r) => setTaps([...r])); }, []);
  const [lastErr, setLastErr] = useState<{ game: string; at: string; msg: string; stack: string } | null>(null);
  useEffect(() => { AsyncStorage.getItem(LAST_ERROR_KEY).then((v) => { if (v) setLastErr(JSON.parse(v)); }).catch(() => {}); }, []);
  const [owned, setOwned] = useState<CharId[]>([]);
  const [levels, setLevels] = useState<Partial<Record<GameId, number>>>({});
  const [upd, setUpd] = useState<UpdateInfo | null>(null);
  const [unlimited, setUnlimited] = useState(!!adminFlags().unlimited);
  const [fps, setFps] = useState(!!adminFlags().fps);
  const [hz, setHz] = useState<0 | 60 | 120>(adminFlags().gameHz ?? GAME_HZ);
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

  return (
    <View style={{ flex: 1, backgroundColor: '#F3E5CC' }}>
      <TopBar k={k} title="Admin" band />
      <ScrollView contentContainerStyle={{ paddingTop: top, paddingBottom: Math.max(110 * k, insets.bottom + 100 * k), paddingHorizontal: 16 * k, gap: 14 * k, alignSelf: 'center', width: '100%', maxWidth: 620 }}>
        <Staged first={2}>
        <Card k={k} title="Updates">
          <Small k={k}>{upd ? `Channel: ${upd.channel}${upd.enabled ? '' : ' (no updates here)'}\nUpdate: ${upd.id ? upd.id.slice(0, 8) : 'built in'} · runtime ${upd.runtime ?? '-'}` : '...'}</Small>
          <Row k={k}>
            <Btn k={k} tone={upd?.testFirst ? 'go' : 'plain'} label={upd?.testFirst ? 'Get updates first: ON' : 'Get updates first: OFF'} onPress={async () => { await setTestFirst(!upd?.testFirst); setUpd(await updateInfo()); setNote('Update channel changed. Press Check now.'); }} />
            <Btn k={k} label="Check now" onPress={async () => { const r = await checkNow(); setNote(r === 'none' ? 'Already up to date.' : r === 'off' ? 'Updates only work in store builds.' : r === 'error' ? 'Could not reach the update server.' : 'Updating...'); }} />
          </Row>
        </Card>

        <Card k={k} title="Characters, skins and weapons">
          <Row k={k}>
            <Btn k={k} label="Unlock all" onPress={run('All characters, skins and weapons unlocked.', () => A.setCharacters(true))} />
            <Btn k={k} label="Lock all (Bibo only)" onPress={run('Back to Bibo only.', () => A.setCharacters(false))} />
          </Row>
          <Small k={k}>Tap a face to unlock or lock that character (with all its skins and weapons).</Small>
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

        <Card k={k} title="Sparks and helpers">
          <Row k={k}>
            {[0, 40, 120, 999].map((n) => <Btn k={k} key={n} label={`${n} Sparks`} onPress={run(`Sparks set to ${n}.`, () => A.setSparks(n))} />)}
            <Btn k={k} label="+10 every helper" onPress={run('+10 of every helper.', () => A.addHelpers(10))} />
          </Row>
          <Row k={k}>
            <Btn k={k} tone={fps ? 'go' : 'plain'} label={fps ? 'Frame meter: ON' : 'Frame meter: OFF'} onPress={() => { setAdminFlags({ fps: !fps }); setFps(!fps); setNote('Top corner: frames per second of the game (UI) and of the app (JS), and the worst frame of the last second.'); }} />
            <Btn k={k} tone="plain" label={`Game frame rate: ${hz ? `${hz} Hz` : 'phone default'}`} onPress={() => { const next = hz === 60 ? 120 : hz === 120 ? 0 : 60; setAdminFlags({ gameHz: next }); setHz(next); setNote(`Android only, from the next game you open. Screen rates here: ${supportedRates().join(', ') || 'unknown (needs build 1.0.5)'}.`); }} />
            <Btn k={k} tone="plain" label="Game pictures in memory" onPress={() => { const m = imageStats(); setNote(`Game drawing pictures held now: ${m.count} (${m.mb.toFixed(1)} MB). A game's pictures are freed 20 s after you leave it.`); }} />
            <Btn k={k} tone={unlimited ? 'go' : 'plain'} label={unlimited ? 'Unlimited Sparks test: ON' : 'Unlimited Sparks test: OFF'} onPress={() => { setAdminFlags({ unlimited: !unlimited }); setUnlimited(!unlimited); setNote('Shows the Unlimited Sparks view on this phone. Nothing is bought.'); }} />
          </Row>
        </Card>

        <Card k={k} title="Drop finder (one at a time, with REC 30s)">
          <Row k={k}>
            <Btn k={k} tone={dbg.noDraw ? 'go' : 'plain'} label={dbg.noDraw ? 'Game drawing: OFF' : 'Game drawing: on'} onPress={() => flip('noDraw', 'Sky Tower, Jet Hop and Meteor Slash keep running but the screen keeps its last picture.')} />
            <Btn k={k} tone={dbg.noHud ? 'go' : 'plain'} label={dbg.noHud ? 'Score and words: OFF' : 'Score and words: on'} onPress={() => flip('noHud', 'Score numbers and pop-up words stop updating in all games.')} />
            <Btn k={k} tone={dbg.noSound ? 'go' : 'plain'} label={dbg.noSound ? 'Sounds: OFF' : 'Sounds: on'} onPress={() => flip('noSound', 'The sound output is stopped.')} />
            <Btn k={k} tone="go" label={`Start loading page: ${LOAD_PAGE_LABEL[loadPage]}`} onPress={() => { const v = LOAD_PAGE_NEXT[loadPage]; setLoadPage(v); void setLoadPageMode(v); setNote(`From the next start (until you change it): ${LOAD_PAGE_NOTE[v]} Close the app fully and open it to see it.`); }} />
            <Btn k={k} tone="plain" label="Next start: menus not kept ready" onPress={() => startTest('none', 'Characters, Albums, Shop and Quests are not built ahead (each builds on its first open).')} />
            <Btn k={k} tone="plain" label={`Next start: old kept pages (${OLD_KEPT_LABEL[oldKept]})`} onPress={() => { const v = OLD_KEPT[oldKept]; setOldKept((oldKept + 1) % OLD_KEPT.length); startTest(v, `${OLD_KEPT_LABEL[oldKept] === 'all 4' ? 'All 4 pages are' : `Only ${OLD_KEPT_LABEL[oldKept]} is`} kept ready the old way (see-through, still attached). Tap again for the next choice.`); }} />
            <Btn k={k} tone="plain" label="Next start: no ads" onPress={() => { void setNoAdsNextStart(); setNote('The next time the app starts, ads are not started (only that once). Close the app fully, open it, wait 10 s on Home, then share the START report.'); }} />
          </Row>
        </Card>

        <Card k={k} title="Free play levels">
          {GAME_LIST.map((g) => {
            const lv = levels[g.id] ?? 0;
            return (
              <View key={g.id} style={{ gap: 6 * k }}>
                <Text style={{ ...font, fontSize: 15 * k }}>{t(g.label)} · level {lv + 1}</Text>
                <Row k={k}>
                  <Btn k={k} label="Level 1" onPress={run(`${t(g.label)}: level 1.`, () => A.setLevel(g.id, 0))} />
                  {[1, 10, 50, 100].map((n) => <Btn k={k} key={n} label={`+${n}`} onPress={run(`${t(g.label)}: level ${lv + 1 + n}.`, () => A.setLevel(g.id, lv + n))} />)}
                </Row>
              </View>
            );
          })}
        </Card>

        <Card k={k} title="League and Tournament (all games)">
          <Row k={k}>
            <Btn k={k} label="Bronze only" onPress={run('Only Bronze open.', () => A.setTiers(1))} />
            <Btn k={k} label="Up to Gold" onPress={run('Bronze to Gold open.', () => A.setTiers(3))} />
            <Btn k={k} label="Up to Diamond" onPress={run('Bronze to Diamond open.', () => A.setTiers(5))} />
            <Btn k={k} label="All tiers" onPress={run('Every tier open.', () => A.setTiers(6))} />
          </Row>
          <Row k={k}>
            <Btn k={k} label="Reset League + Tournament + Co-op" onPress={run('Rival modes reset.', () => A.removeKeys(['nr.modes.v3', 'nr.modes.v2']))} />
          </Row>
        </Card>

        <Card k={k} title="Missions">
          <Row k={k}>
            <Btn k={k} label="Finish running missions" onPress={run('Running missions are done: claim them on the Quests page.', A.finishMissions)} />
            <Btn k={k} label="Reset missions" onPress={run('Missions reset.', () => A.removeKeys(['nr.quests.v1']))} />
          </Row>
        </Card>

        <Card k={k} title="Albums">
          <Row k={k}>
            <Btn k={k} label="+10 pieces" onPress={run('+10 album pieces.', () => A.addPieces(10))} />
            <Btn k={k} label="+60 pieces" onPress={run('+60 album pieces.', () => A.addPieces(60))} />
            <Btn k={k} label="Reset albums" onPress={run('Albums reset.', () => A.removeKeys(['nr.albums.v1']))} />
          </Row>
        </Card>

        <Card k={k} title="Last game error">
          <Small k={k}>{lastErr ? `${lastErr.game} · ${lastErr.at}\n${lastErr.msg}\n\n${lastErr.stack.slice(0, 1200)}` : 'No game error saved on this phone.'}</Small>
          {lastErr ? <Row k={k}><Btn k={k} label="Share it" onPress={() => { Share.share({ message: `${lastErr.game} ${lastErr.at}\n${lastErr.msg}\n${lastErr.stack}` }); }} /><Btn k={k} label="Clear" onPress={() => { AsyncStorage.removeItem(LAST_ERROR_KEY).catch(() => {}); setLastErr(null); }} /></Row> : null}
        </Card>

        <Card k={k} title="Tap log">
          <Small k={k}>{taps.length ? `Last steps of opening games (newest last):\n${taps.slice(-14).join('\n')}` : 'Nothing yet. Open a game from Free play, then come back here.'}</Small>
          <Row k={k}>
            <Btn k={k} label="Share it" onPress={() => { readTapLog().then((r) => Share.share({ message: r.join('\n') || 'empty' })); }} />
            <Btn k={k} label="Refresh" onPress={() => { readTapLog().then((r) => setTaps([...r])); }} />
            <Btn k={k} label="Clear" onPress={() => { clearTapLog(); setTaps([]); }} />
          </Row>
        </Card>

        <Card k={k} title="Whole save">
          <Small k={k}>Deletes all progress on this phone, like a new player. Language, sound and this admin page stay.</Small>
          <Row k={k}>
            {sure
              ? <><Btn k={k} tone="red" label="Yes, delete everything" onPress={async () => { await A.resetAll(); await A.reloadApp(); }} /><Btn k={k} label="Cancel" onPress={() => setSure(false)} /></>
              : <Btn k={k} tone="red" label="Reset whole save" onPress={() => setSure(true)} />}
          </Row>
          <Row k={k}>
            <Btn k={k} label="Close admin on this phone" onPress={() => { setAdminFlags({ open: false, unlimited: false }); router.replace('/'); }} />
          </Row>
        </Card>
        </Staged>
      </ScrollView>

      {note || dirty ? (
        <View style={{ position: 'absolute', left: 12 * k, right: 12 * k, bottom: Math.max(14 * k, insets.bottom + 8 * k), backgroundColor: C.brownDark, borderRadius: 18 * k, padding: 12 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          <Text style={{ ...font, flex: 1, fontSize: 13 * k, color: '#FFF3E0' }}>{note}</Text>
          {dirty ? <Btn k={k} tone="go" label="Restart app" onPress={() => { A.reloadApp(); }} /> : null}
        </View>
      ) : null}
    </View>
  );
}
