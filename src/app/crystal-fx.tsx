import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { CHARACTERS, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { bestMove } from '@/features/crystal/bot';
import type { Engine } from '@/features/crystal/engine';
import { hash, matchSpec, type CrystalLevel } from '@/features/crystal/levels';
import { CrystalPlayArea, POWER_KEY } from '@/features/crystal/PlayArea';
import { POWER_OF } from '@/features/crystal/powers';
import { Board, newResult, type BoardSpec, type Sp } from '@/features/crystal/rules';
import { HeartIcon } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { STRINGS } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../assets/images/backdrop.webp');

/**
 * Screenshot / video builds only: every Crystal Rush motion on the real board, one scene after another (swaps, the
 * specials made and fired, every combo, ice, crates, pods, shuffle, the helpers, hearts, the Free play streak gift and
 * finale), then the 15 character powers.
 */
type Api = { engine: Engine; swipe: (a: number, b: number) => void; tap: (i: number) => void; power: () => void; helper: (h: HelperId) => void; best: () => [number, number] | null; idle: () => boolean; solved: () => boolean };
type Scene = { title: string; level: CrystalLevel; char?: CharId; meter?: boolean; script: (a: Api) => Promise<void> };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const api = () => (globalThis as { __nrCrystal?: Api }).__nrCrystal!;
/** always the screen's latest handlers (each render makes new ones) */
const live: Api = new Proxy({} as Api, { get: (_, p) => (api() as unknown as Record<string | symbol, unknown>)[p] });
async function idle(extra = 350) {
  await sleep(120);
  for (let i = 0; i < 300 && !api().idle(); i++) await sleep(50);
  await sleep(extra);
}
const plain = (seed: number, colors = 6): BoardSpec => ({ cols: 8, rows: 8, colors, goals: [{ kind: 'color', c: 0, n: 99 }], seed });
const lvl = (spec: BoardSpec, moves = 99, free = false): CrystalLevel => ({ number: 1, n: 1, faces: [], spec, moves, free });
/** a fixed row 4 (specials side by side) on a board with no line at the start */
function gridSpec(row4: string, colors = 6): BoardSpec {
  for (let s = 1; s < 500; s++) {
    const g = ['........', '........', '........', '........', row4, '........', '........', '........'];
    const spec: BoardSpec = { ...plain(s, colors), grid: g };
    const b = new Board(spec);
    if (!b.findGroups().length) return spec;
  }
  return { ...plain(1, colors), grid: ['........', '........', '........', '........', row4, '........', '........', '........'] };
}
const cellOfSp = (b: Board, sp: Sp | Sp[]) => b.cells.findIndex((c) => !!c.p?.sp && (Array.isArray(sp) ? sp.includes(c.p.sp) : c.p.sp === sp));

/** a special made by a swap (seeds found by tools/crystal-rush), then tapped to fire it */
function make(title: string, seed: number, move: [number, number], sp: Sp): Scene {
  return {
    title, level: lvl(plain(seed)),
    script: async (a) => {
      await sleep(900);
      a.swipe(move[0], move[1]);
      await idle(700);
      const at = cellOfSp(a.engine.board, sp);
      if (at >= 0) { a.tap(at); await sleep(120); a.tap(at); }
      await idle(900);
    },
  };
}
function combo(title: string, row4: string): Scene {
  return {
    title, level: lvl(gridSpec(row4)),
    script: async (a) => { await sleep(900); a.swipe(35, 36); await idle(1100); },
  };
}
/** the bot plays `n` good swaps */
async function botPlays(a: Api, n: number, extra = 250) {
  for (let i = 0; i < n && !a.solved(); i++) {
    const m = a.best();
    if (!m) break;
    if (m[0] === m[1]) { a.tap(m[0]); await sleep(120); a.tap(m[0]); } else a.swipe(m[0], m[1]);
    await idle(extra);
  }
}
function helper(title: string, h: HelperId, cells: number[], seed: number): Scene {
  return {
    title, level: lvl(matchSpec(9, hash(9031, seed))),
    script: async (a) => {
      await sleep(900);
      a.helper(h);
      await sleep(700);
      for (const c of cells) { a.tap(c); await sleep(450); }
      await idle(900);
    },
  };
}

const SCENES: Scene[] = [
  { title: 'Swap: 3 in a line', level: lvl(plain(2)), script: async (a) => { await sleep(900); await botPlays(a, 2, 500); } },
  {
    title: 'A swap with no line slides back (no move used)', level: lvl(plain(2)),
    script: async (a) => {
      await sleep(900);
      const b = a.engine.board;
      for (let i = 40; i < 63; i++) { if (b.canSwapCells(i, i + 1) && !b.swapWorks(i, i + 1)) { a.swipe(i, i + 1); break; } }
      await idle(700);
    },
  },
  { title: 'Cascades', level: lvl(plain(77, 5)), script: async (a) => { await sleep(900); await botPlays(a, 3, 400); } },
  make('4 in a row = Rocket (row)', 2, [52, 53], 'rh'),
  make('4 in a column = Rocket (column)', 12, [30, 38], 'rv'),
  make('2 x 2 square = Drone (flies to a goal)', 2, [45, 53], 'drone'),
  make('L or T = Meteor (blasts twice)', 2, [53, 61], 'meteor'),
  make('5 in a line = Supernova (your face)', 10, [28, 36], 'nova'),
  combo('Supernova + crystal = every crystal of that colour', '...n0...'),
  combo('Rocket + Rocket = row and column', '...hv...'),
  combo('Rocket + Meteor = 3 rows and 3 columns', '...hm...'),
  combo('Meteor + Meteor = big 5 x 5 blast', '...mm...'),
  combo('Drone + Drone = 3 drones', '...dd...'),
  combo('Drone + Rocket = the drone carries a rocket', '...dh...'),
  combo('Drone + Meteor = the drone carries a meteor', '...dm...'),
  combo('Supernova + Rocket = that colour turns into rockets', '...nh...'),
  combo('Supernova + Meteor = that colour turns into meteors', '...nm...'),
  combo('Supernova + Drone = that colour turns into drones', '...nd...'),
  combo('Supernova + Supernova = the whole board', '...nn...'),
  { title: 'Ice: clear the crystal on it (2 layers)', level: lvl(matchSpec(4, hash(4031, 3))), script: async (a) => { await sleep(900); await botPlays(a, 4, 350); } },
  { title: 'Crates: a match next to it or a blast', level: lvl(matchSpec(6, hash(6031, 2))), script: async (a) => { await sleep(900); await botPlays(a, 4, 350); } },
  { title: 'Rescue pods: bring them to the bottom', level: lvl(matchSpec(7, hash(7031, 5))), script: async (a) => { await sleep(900); await botPlays(a, 7, 300); } },
  {
    title: 'No swap left: free shuffle', level: lvl(plain(5)),
    script: async (a) => {
      await sleep(900);
      const b = a.engine.board;
      const res = newResult();
      res.end = b.shuffle(res, 0);
      a.engine.play(res);
      await idle(900);
    },
  },
  helper('Helper: Hammer (one cell)', 'hammer', [44], 3),
  helper('Helper: Free swap (any two crystals)', 'swap', [9, 54], 3),
  helper('Helper: Rocket (a whole row)', 'rocket', [43], 3),
  {
    title: 'Moves done: each extra move costs a heart', level: lvl(plain(31), 1),
    script: async (a) => { await sleep(900); await botPlays(a, 4, 600); },
  },
  {
    title: 'Free play: win streak gift, then the finale', level: lvl({ ...plain(6), goals: [{ kind: 'color', c: 2, n: 4 }] }, 9, true),
    script: async (a) => { await sleep(2600); await botPlays(a, 3, 300); for (let i = 0; i < 60 && !a.solved(); i++) await sleep(100); await sleep(400); await idle(200); await sleep(3500); },
  },
  ...CHARACTERS.map((ch, j): Scene => ({
    title: `${ch.name.en} ${'★'.repeat(ch.stars)}  ·  ${STRINGS.en[POWER_KEY[POWER_OF[ch.id]]]}`,
    level: lvl(matchSpec(9, hash(9031, j + 11))),
    char: ch.id,
    meter: true,
    script: async (a) => { await sleep(900); a.power(); await sleep(1000); await idle(1100); },
  })),
];

export default function CrystalFx() {
  if (process.env.EXPO_PUBLIC_SHOTS !== '1') return <Redirect href="/" />;
  return <Preview />;
}

function Preview() {
  const { k, W, H } = useFrame();
  const [i, setI] = useState(-1);
  const [hearts, setHearts] = useState(3);
  const [out, setOut] = useState(false);
  const ready = useRef(false);
  useEffect(() => {
    let gone = false;
    (async () => {
      await AsyncStorage.setItem('nr.crystal.streak', '3');
      await sleep(1200);
      for (let j = 0; j < SCENES.length && !gone; j++) {
        setHearts(3);
        setOut(false);
        setI(j);
        await sleep(400);
        for (let w = 0; w < 50 && !(globalThis as { __nrCrystal?: unknown }).__nrCrystal; w++) await sleep(50);
        try { await SCENES[j].script(live); } catch (e) { console.log('scene failed', j, e); }
        await sleep(300);
      }
      setI(-2);
      (globalThis as { __fxDone?: boolean }).__fxDone = true;
    })();
    ready.current = true;
    return () => { gone = true; };
  }, []);
  const sc = i >= 0 ? SCENES[i] : null;
  const top = 128 * k;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <View style={{ position: 'absolute', top: 18 * k, left: 12 * k, right: 12 * k, minHeight: 56 * k, borderRadius: 18 * k, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 * k, gap: 8 * k, boxShadow: `0px ${3 * k}px ${10 * k}px rgba(58,30,16,0.15)` }}>
        {sc?.char ? <Image source={FACES[sc.char]} style={{ width: 40 * k, height: 40 * k }} contentFit="contain" /> : null}
        <Text style={{ flex: 1, fontFamily: 'LilitaOne_400Regular', fontSize: 17 * k, lineHeight: 23 * k, color: C.brownDark }}>{sc ? sc.title : i === -2 ? 'Crystal Rush: all motions' : 'Crystal Rush'}</Text>
      </View>
      <View style={{ position: 'absolute', top: 84 * k, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 * k }}>
        {[0, 1, 2].map((h) => <HeartIcon key={h} k={k} on={h < hearts} size={24} />)}
        {out ? <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 16 * k, lineHeight: 26 * k, color: '#B8333C', marginLeft: 8 * k }}>Out of hearts</Text> : null}
      </View>
      {sc ? (
        <CrystalPlayArea
          key={i}
          k={k}
          W={W}
          top={top}
          height={H - top - 20 * k}
          level={sc.level}
          hearts={hearts}
          setHearts={setHearts}
          onOutOfHearts={() => setOut(true)}
          onSolved={() => {}}
          meterFull={sc.meter}
          powerChar={sc.char}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
