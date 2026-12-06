import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { HeartIcon } from '@/features/game/ui';
import type { HelperId } from '@/features/game/wallet';
import { getLevel, LEVEL_COUNT, type PipeLevel } from '@/features/pipe/levels';
import { tapsToSolve } from '@/features/pipe/model';
import { PipePlayArea } from '@/features/pipe/PlayArea';
import { POWER_KEY, POWER_OF } from '@/features/pipe/powers';
import { wrongOrder } from '@/features/pipe/profile';
import { EFFECT_OF, type BoardEffect } from '@/features/rivals/effects';
import { STRINGS } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../assets/images/backdrop.webp');

/**
 * Screenshot / video builds only: every Power Grid motion on the real board, one scene after another (turning, power
 * spreading, pods lighting, locks, the 3 helpers, hearts, the win wave, rocks, bridges, a wrapping board, the Co-op
 * teammate), then the 15 rival effects (picture + what stays on the board) and the 15 character powers.
 */
type Api = { level: PipeLevel; tap: (i: number) => void; long: (i: number) => void; helper: (h: HelperId) => void; power: () => void; next: () => number | undefined; solveAll: (ms?: number) => void; solved: () => boolean; turns: () => number[] };
type Scene = { title: string; face: CharId; level: PipeLevel; ms: number; char?: CharId; meter?: boolean; fx?: boolean; assist?: boolean; free?: number; script: (a: Api) => Promise<void> };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const api = () => (globalThis as { __nrPipe?: Api }).__nrPipe!;
const live: Api = new Proxy({} as Api, { get: (_, p) => (api() as unknown as Record<string | symbol, unknown>)[p] });
const EN = STRINGS.en as Record<string, string>;
const ORDER: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];

/** a level with part of its wrong tiles already turned right (power has spread a bit) */
function partly(lv: PipeLevel, frac: number): PipeLevel {
  const start = [...lv.start];
  const ord = wrongOrder(lv);
  for (const i of ord.slice(0, Math.floor(ord.length * frac))) start[i] = (start[i] + tapsToSolve(lv.grid, start[i], i)) % 4;
  let best = 0;
  start.forEach((x, i) => (best += tapsToSolve(lv.grid, x, i)));
  return { ...lv, start, best, free: Math.max(best + 3, Math.ceil(best * 1.25)) };
}
const find = (ok: (l: PipeLevel) => boolean, from = 0) => {
  for (let i = from; i < LEVEL_COUNT; i++) { const l = getLevel(i); if (ok(l)) return l; }
  return getLevel(from);
};
/** taps the next wrong tile (nearest the power) until it is right, `count` tiles */
async function play(a: Api, count: number, gap = 260) {
  for (let j = 0; j < count && !a.solved(); j++) {
    const i = a.next();
    if (i === undefined) break;
    const need = tapsToSolve(a.level.grid, a.turns()[i], i);
    for (let t = 0; t < need; t++) { a.tap(i); await sleep(gap); }
    await sleep(120);
  }
}

function scenes(): Scene[] {
  const small = getLevel(3);
  const mid = find((l) => l.n === 6, 30);
  const big = find((l) => l.n === 7 && l.pods.length >= 7, 100);
  const special = find((l) => l.n === 7 && l.grid.kind.includes('bridge') && l.grid.kind.includes('rock'), 60);
  const wrap = find((l) => l.grid.wrap && l.n === 7, 149);
  const fxBoard = partly(big, 0.45);
  return [
    { title: 'Tap a tile: it turns a quarter. Power runs from the core, pods light up', face: 'cortex', level: small, ms: 9000, script: async (a) => { await sleep(700); await play(a, 9, 300); } },
    { title: 'Long-press: lock a tile. A locked tile will not turn', face: 'cortex', level: partly(mid, 0.3), ms: 6500, script: async (a) => {
      await sleep(800);
      const i = a.next()!;
      await play(a, 1);
      a.long(i); await sleep(1200); a.tap(i); await sleep(1500); a.long(i); await sleep(1200);
    } },
    { title: 'Helper: Reveal turns the next tile right', face: 'cortex', level: partly(mid, 0.3), ms: 5500, script: async (a) => { await sleep(800); a.helper('reveal'); await sleep(1400); a.helper('reveal'); await sleep(1400); a.helper('reveal'); } },
    { title: 'Helper: Undo takes back your last tap', face: 'cortex', level: partly(mid, 0.3), ms: 5500, script: async (a) => { await sleep(800); const i = a.next()!; a.tap(i); await sleep(600); a.tap(i); await sleep(900); a.helper('undo'); await sleep(1000); a.helper('undo'); } },
    { title: 'Helper: Scan flashes every wrong tile', face: 'cortex', level: partly(mid, 0.5), ms: 4500, script: async (a) => { await sleep(800); a.helper('scan'); } },
    { title: 'Taps run out: every extra tap costs a heart', face: 'cortex', level: partly(mid, 0.3), free: 2, ms: 6000, script: async (a) => { await sleep(800); await play(a, 4, 420); } },
    { title: 'Board done: the win wave runs out from the core', face: 'cortex', level: partly(mid, 0.6), ms: 6500, script: async (a) => { await sleep(700); a.solveAll(110); } },
    { title: 'Rocks (no pipes) and a bridge (two lines cross, never join)', face: 'cortex', level: partly(special, 0.2), ms: 9000, script: async (a) => { await sleep(900); a.solveAll(90); } },
    { title: 'A wrapping board: pipes leave one edge and come back on the other', face: 'cortex', level: partly(wrap, 0.2), ms: 9000, script: async (a) => { await sleep(900); a.solveAll(90); } },
    { title: 'Co-op: your teammate turns tiles too (every 3rd time its power)', face: 'linky', level: partly(big, 0.2), ms: 9000, assist: true, script: async (a) => { await sleep(600); await play(a, 6, 320); } },
    ...ORDER.map((c): Scene => ({
      title: `Rival effect: ${CHAR_BY_ID[c].name.en}`, face: c, level: fxBoard, ms: 11500, fx: true,
      script: async (a) => { await sleep(4600); await play(a, 3, 380); },
    })),
    ...ORDER.map((c): Scene => ({
      title: `Power: ${CHAR_BY_ID[c].name.en}, ${EN[POWER_KEY[POWER_OF[c]]]}`, face: c, char: c, level: partly(big, 0.25), ms: c === 'halo' ? 6500 : 5500, meter: true,
      script: async (a) => {
        await sleep(700);
        a.power();
        if (c === 'halo') { await sleep(1500); const i = a.next(); if (i !== undefined) a.tap(i); await sleep(1200); const j = a.next(); if (j !== undefined) a.tap(j); }
        if (c === 'vex' || c === 'argo') { await sleep(1500); await play(a, 2, 300); }
      },
    })),
  ];
}

export default function GridFx() {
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
        <Text style={{ flex: 1, fontFamily: 'LilitaOne_400Regular', fontSize: 16 * k, lineHeight: 22 * k, color: C.brownDark }}>{sc ? sc.title : 'Power Grid: all motions'}</Text>
      </View>
    </View>
  );
}

function SceneView({ sc, k, W, H }: { sc: Scene; k: number; W: number; H: number }) {
  const [hearts, setHearts] = useState(3);
  const [fx, setFx] = useState<BoardEffect | null>(null);
  const [tick, setTick] = useState(0);
  const level = useMemo(() => (sc.free !== undefined ? { ...sc.level, free: sc.free } : sc.level), [sc]);
  useEffect(() => {
    if (!sc.fx) return;
    const a = setTimeout(() => setFx({ id: EFFECT_OF[sc.face], ms: 3000, at: Date.now() }), 900);
    const b = setTimeout(() => setFx(null), 3900);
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
      <PipePlayArea
        k={k}
        W={W}
        top={top + 30 * k}
        height={H - top - 50 * k}
        level={level}
        hearts={hearts}
        setHearts={setHearts}
        onOutOfHearts={() => {}}
        locked={!!fx}
        boardFx={fx}
        onSolved={() => {}}
        meterFull={sc.meter}
        powerChar={sc.char}
        assistTick={sc.assist ? tick : undefined}
        mate={sc.assist ? 'linky' : undefined}
      />
    </>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
