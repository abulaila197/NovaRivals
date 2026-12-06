import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { HeartIcon } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { EFFECT_OF, type BoardEffect } from '@/features/rivals/effects';
import { getLevel, LEVEL_COUNT, type RouteLevel } from '@/features/route/levels';
import { nb } from '@/features/route/model';
import { RoutePlayArea } from '@/features/route/PlayArea';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../assets/images/backdrop.webp');

/**
 * Screenshot / video builds only: every Crew Route motion on the real board, one scene after another (drawing, the
 * face row, erasing, cutting back, out of turn, the last character, walls, one-way cells, the 3 helpers, the win, the
 * Co-op teammate), then the 15 rival effects (picture + what stays on the board).
 */
type Api = { level: RouteLevel; line: () => number[]; down: (c: number) => void; move: (c: number) => void; up: () => void; helper: (h: HelperId) => void; solved: () => boolean };
type Scene = { title: string; face: CharId; level: RouteLevel; ms: number; fx?: boolean; assist?: boolean; script: (a: Api) => Promise<void> };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const api = () => (globalThis as { __nrRoute?: Api }).__nrRoute!;
const live: Api = new Proxy({} as Api, { get: (_, p) => (api() as unknown as Record<string | symbol, unknown>)[p] });
const ORDER: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];

const find = (ok: (l: RouteLevel) => boolean, from = 0) => {
  for (let i = from; i < LEVEL_COUNT; i++) { const l = getLevel(i); if (ok(l)) return l; }
  return getLevel(from);
};
/** draws along the answer from the line's end up to answer position `to` (the finger moves cell by cell) */
async function drawTo(a: Api, to: number, gap = 110) {
  const path = a.level.route.path;
  const line = a.line();
  let i = 0;
  while (i < line.length && line[i] === path[i]) i++;
  a.down(path[Math.max(0, i - 1)]);
  for (let p = i; p <= to && !a.solved(); p++) { a.move(path[p]); await sleep(gap); }
  a.up();
}
const stopPos = (a: Api, j: number) => a.level.route.stops[j];

function scenes(): Scene[] {
  const small = getLevel(4);
  const mid = find((l) => l.n === 6 && l.route.walls.length >= 4, 40);
  const ow = find((l) => l.n === 7 && l.route.oneway.length >= 2, 150);
  const big = find((l) => l.n === 7 && l.route.stops.length >= 8, 60);
  return [
    { title: 'Drag from the first character: the line visits the crew in the row\'s order', face: 'zenith', level: small, ms: 9000, script: async (a) => { await sleep(700); await drawTo(a, 24, 230); } },
    { title: 'Go back over the line to erase. Touch an older part to cut back there', face: 'zenith', level: mid, ms: 9000, script: async (a) => {
      await sleep(600); await drawTo(a, stopPos(a, 2) + 2, 150); await sleep(500);
      const line = a.line(); a.down(line[line.length - 1]); for (let j = 1; j <= 4; j++) { a.move(line[line.length - 1 - j]); await sleep(260); } a.up(); await sleep(700);
      const l2 = a.line(); a.down(l2[l2.length - 1]); a.move(l2[3]); a.up(); await sleep(900);
    } },
    { title: 'Out of turn: the line is blocked, it shakes and costs a heart', face: 'zenith', level: big, ms: 7500, script: async (a) => {
      await sleep(600);
      // walk the answer until a later character sits next to the line's end, then touch it (out of turn)
      const rules = a.level.rules; const n = a.level.n; const path = a.level.route.path;
      a.down(path[0]);
      for (let p = 1; p < path.length - 1; p++) {
        a.move(path[p]); await sleep(170);
        const head = a.line()[a.line().length - 1];
        const r = rules.stopCells.findIndex((c) => !a.line().includes(c));
        const adj = [0, 1, 2, 3].map((d) => nb(n, head, d)).find((c) => c >= 0 && rules.stopAt[c] && rules.stopAt[c] - 1 > r && c !== rules.stopCells[rules.stopCells.length - 1]);
        if (adj !== undefined) { await sleep(400); a.move(adj); await sleep(1500); a.move(adj === path[p + 1] ? head : head); break; }
      }
      a.up(); await sleep(800);
    } },
    { title: 'The last character opens only when every other cell is covered', face: 'zenith', level: small, ms: 6500, script: async (a) => {
      await sleep(600);
      const rules = a.level.rules; const last = rules.stopCells[rules.stopCells.length - 1];
      await drawTo(a, a.level.route.path.length - 3, 140);
      const head = a.line()[a.line().length - 1];
      a.down(head); a.move(last); a.up(); await sleep(1400);
      await drawTo(a, a.level.route.path.length - 1, 260);
    } },
    { title: 'Walls block a side. One-way cells: cross them the arrow\'s way', face: 'zenith', level: ow, ms: 12000, script: async (a) => { await sleep(700); await drawTo(a, ow.route.path.length - 1, 95); } },
    { title: 'Helper: Reveal draws the next part of the route', face: 'zenith', level: big, ms: 6000, script: async (a) => { await sleep(800); a.helper('reveal'); await sleep(1700); a.helper('reveal'); await sleep(1700); a.helper('reveal'); } },
    { title: 'Helper: Fix erases back to the last right character', face: 'zenith', level: big, ms: 6500, script: async (a) => {
      await sleep(600); await drawTo(a, stopPos(a, 1) + 1, 160);
      // a wrong turn: step off the answer
      const n = a.level.n; const path = a.level.route.path; const line = a.line(); const head = line[line.length - 1];
      const nextGood = path[line.length];
      const off = [0, 1, 2, 3].map((d) => nb(n, head, d)).filter((c) => c >= 0 && c !== nextGood && !line.includes(c) && !a.level.rules.stopAt[c]);
      if (off.length) { a.down(head); a.move(off[0]); a.up(); }
      await sleep(1400); a.helper('fix'); await sleep(1500);
    } },
    { title: 'Helper: Scan shows the wrong part and cells you cut off', face: 'zenith', level: big, ms: 6000, script: async (a) => {
      await sleep(600); await drawTo(a, stopPos(a, 1) + 1, 160);
      const n = a.level.n; const path = a.level.route.path; const line = a.line(); const head = line[line.length - 1];
      const nextGood = path[line.length];
      const off = [0, 1, 2, 3].map((d) => nb(n, head, d)).filter((c) => c >= 0 && c !== nextGood && !line.includes(c) && !a.level.rules.stopAt[c]);
      if (off.length) { a.down(head); a.move(off[0]); a.up(); }
      await sleep(900); a.helper('scan');
    } },
    { title: 'Board done: a flash runs along the whole route', face: 'zenith', level: mid, ms: 6500, script: async (a) => { await sleep(500); await drawTo(a, mid.route.path.length - 1, 70); } },
    { title: 'Co-op: your teammate draws legs too (never the last 2)', face: 'linky', level: big, ms: 9000, assist: true, script: async (a) => { await sleep(4200); await drawTo(a, big.route.path.length - 1, 120); } },
    ...ORDER.map((c): Scene => ({
      title: `Rival effect: ${CHAR_BY_ID[c].name.en}`, face: c, level: big, ms: 12500, fx: true,
      script: async (a) => {
        await sleep(300); await drawTo(a, stopPos(a, 3), 70);
        await sleep(4300);
        if (c === 'bloop' || c === 'sprocket') {
          // pop the bubbles / clear the bolts in the way, then draw on
          for (let r = 0; r < 2; r++) for (const cell of a.level.route.path.slice(a.line().length, a.line().length + 8)) { a.down(cell); a.up(); await sleep(140); }
        }
        await drawTo(a, Math.min(a.level.route.path.length - 1, stopPos(a, 3) + 16), 260);
      },
    })),
  ];
}

export default function RouteFx() {
  if (process.env.EXPO_PUBLIC_SHOTS !== '1') return <Redirect href="/" />;
  return <Preview />;
}

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const ONLY = Q.get('only')?.split(',').map(Number);

function Preview() {
  const { k, W, H } = useFrame();
  const list = useMemo(() => { const all = scenes(); return ONLY ? all.filter((_, j) => ONLY.includes(j)) : all; }, []);
  const [i, setI] = useState(-1);
  useEffect(() => {
    let gone = false;
    (async () => {
      await sleep(1500);
      for (let j = 0; j < list.length && !gone; j++) {
        setI(j);
        await sleep(400);
        list[j].script(live).catch(() => {});
        await sleep(list[j].ms);
      }
      setI(-2);
      (globalThis as { __fxDone?: boolean }).__fxDone = true;
    })();
    return () => { gone = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sc = i >= 0 ? list[i] : null;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      {sc ? <SceneView key={i} sc={sc} k={k} W={W} H={H} /> : null}
      <View style={{ position: 'absolute', top: 14 * k, left: 12 * k, right: 12 * k, minHeight: 60 * k, borderRadius: 18 * k, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 * k, gap: 8 * k, boxShadow: `0px ${3 * k}px ${10 * k}px rgba(58,30,16,0.15)` }}>
        {sc ? <Image source={FACES[sc.face]} style={{ width: 38 * k, height: 38 * k }} contentFit="contain" /> : null}
        <Text style={{ flex: 1, fontFamily: 'LilitaOne_400Regular', fontSize: 16 * k, lineHeight: 22 * k, color: C.brownDark }}>{sc ? sc.title : 'Crew Route: all motions'}</Text>
      </View>
    </View>
  );
}

function SceneView({ sc, k, W, H }: { sc: Scene; k: number; W: number; H: number }) {
  const [hearts, setHearts] = useState(3);
  const [fx, setFx] = useState<BoardEffect | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!sc.fx) return;
    const a = setTimeout(() => setFx({ id: EFFECT_OF[sc.face], ms: 3000, at: Date.now() }), 1500);
    const b = setTimeout(() => setFx(null), 4500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sc.assist) return;
    const id = setInterval(() => setTick((x) => x + 1), 1300);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const top = 96 * k;
  return (
    <>
      <View style={{ position: 'absolute', top: 82 * k, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 * k }}>
        {[0, 1, 2].map((j) => <HeartIcon key={j} k={k} on={j < hearts} size={26} />)}
      </View>
      <RoutePlayArea
        k={k}
        W={W}
        top={top + 30 * k}
        height={H - top - 50 * k}
        level={sc.level}
        hearts={hearts}
        setHearts={setHearts}
        onOutOfHearts={() => {}}
        locked={!!fx}
        boardFx={fx}
        onSolved={() => {}}
        assistTick={sc.assist ? tick : undefined}
        mate={sc.assist ? 'linky' : undefined}
      />
    </>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
