import { Redirect } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import Animated, { makeMutable, useAnimatedStyle } from 'react-native-reanimated';
import { Field, towerScale } from '@/features/sky/Field';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { EFFECT_OF, type BoardEffect, type EffectId } from '@/features/rivals/effects';
import { POWER_OF, type Engine, type EngineEvent } from '@/features/sky/engine';
import { SkyHost } from '@/features/sky/host';
import { FloorPill, PowerButton, POWER_KEY } from '@/features/sky/PlayArea';
import { METER_FULL } from '@/features/sky/tune';
import { STRINGS } from '@/i18n/strings';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

/**
 * Screenshot / video builds only: every Sky Tower motion in the real field, one scene after another (bouncing,
 * steering, wall bounces and combos, every platform, drones, a fall, the 3 helpers, Co-op springs), then the 15 rival
 * effects and the 15 character powers.
 */
type Scene = { title: string; char: CharId; seed?: number; from?: number; ms: number; auto?: boolean; fx?: EffectId; run?: (e: Engine, t: number) => void; start?: (e: Engine) => void };
const EN = STRINGS.en as Record<string, string>;
const ORDER: CharId[] = ['bibo', 'linky', 'bloop', 'pixel', 'sprocket', 'kit', 'bulwark', 'vex', 'nimbus', 'ember', 'cortex', 'zenith', 'argo', 'sovereign', 'halo'];
/** steering by a timeline: [until s, dir] */
const steer = (plan: [number, number][]) => (e: Engine, t: number) => { 'worklet'; e.autopilot = false; e.input = (plan.find(([u]) => t < u) ?? [0, 0])[1]; };
/** the demo finger (world units across the tower), drawn as a touch dot */
const FINGER = makeMutable(-1);
/** relative drag by a timeline of finger positions: [s, x in world units] (the real drag path, Field's engine.dragDx) */
const drag = (keys: [number, number][]) => {
  return (e: Engine, t: number) => {
    'worklet';
    // the last finger x is kept on the engine (a worklet's own variables don't keep between frames)
    const m = e as unknown as { __last?: number };
    const last = m.__last ?? -1;
    e.autopilot = false;
    const j = keys.findIndex(([u]) => t < u);
    const x = j < 0 ? keys[keys.length - 1][1] : j === 0 ? keys[0][1] : keys[j - 1][1] + ((keys[j][1] - keys[j - 1][1]) * (t - keys[j - 1][0])) / (keys[j][0] - keys[j - 1][0]);
    if (last >= 0) e.dragDx += x - last;
    e.dragging = true;
    m.__last = x;
    FINGER.value = x;
  };
};

const SCENES: Scene[] = [
  { title: 'Bounce by itself: squash on landing, stretch going up', char: 'nimbus', ms: 5000, auto: true },
  { title: 'Drag: put a finger anywhere, the character follows it', char: 'nimbus', ms: 5500, run: drag([[0, 195], [0.4, 195], [1.1, 290], [1.6, 290], [2.6, 110], [3.1, 110], [3.9, 240], [9, 240]]) },
  { title: 'Swipe fast into a wall: bounce off, jump higher, combos', char: 'nimbus', from: 1, ms: 7500, run: drag([[0, 150], [0.25, 330], [1.3, 330], [1.55, 110], [2.6, 110], [2.85, 330], [3.9, 330], [4.15, 110], [5.2, 110], [5.45, 330], [9, 330]]) },
  { title: 'Number floor every 10 floors', char: 'nimbus', from: 6, ms: 4000, auto: true },
  { title: 'Springs', char: 'nimbus', seed: 31, from: 10, ms: 5000, auto: true },
  { title: 'Breaking planks (fall through) + one-use planks', char: 'nimbus', from: 30, ms: 6000, auto: true },
  { title: 'Breaking plank: land on it and it snaps in two', char: 'nimbus', from: 30, ms: 7000, start: (e) => { 'worklet'; e.noRise = true; }, run: (() => {
    return (e: Engine, t: number) => {
      'worklet';
      e.autopilot = false;
      const m = e as unknown as { __n?: number };
      const k = Math.floor(t / 1.75);
      if (k === (m.__n ?? -1)) return;
      m.__n = k;
      // drop onto the next breaking plank above (a close look at the crack, the snap and the falling halves)
      for (let f = Math.floor(e.y / 74) + 2; f < Math.floor(e.y / 74) + 40; f++) {
        const p = e.tower.floor(f).find((q) => q.kind === 'break' && q.gone < 0);
        if (!p) continue;
        const [x, w] = e.geo(p);
        e.x = x + w / 2; e.y = p.y + 150; e.vy = 0; e.vx = 0; e.cam = p.y - e.vh * 0.45;
        return;
      }
    };
  })() },
  { title: 'Moving planks', char: 'nimbus', from: 42, ms: 6000, auto: true },
  { title: 'Drones: stomp from above, a side hit knocks you down', char: 'nimbus', from: 63, ms: 7000, auto: true },
  { title: 'Fall: lose a heart, back 5 floors (rescue pad)', char: 'nimbus', from: 20, ms: 6000, run: (e, t) => { 'worklet'; e.autopilot = t > 2.6; e.input = 0; e.riseX = t > 0.8 && t < 2.6 ? 8 : 1; } },
  { title: 'Helper: Spring boots (next 5 bounces higher)', char: 'nimbus', from: 12, ms: 5500, auto: true, start: (e) => { 'worklet'; e.springBoots(); } },
  { title: 'Helper: Jetpack (fly up 15 floors)', char: 'nimbus', from: 12, ms: 5000, auto: true, start: (e) => { 'worklet'; e.jetpack(); } },
  { title: 'Helper: Shield (your next fall is saved)', char: 'nimbus', from: 20, ms: 6000, start: (e) => { 'worklet'; e.shieldOn(); }, run: (e, t) => { 'worklet'; e.autopilot = t > 2.6; e.input = 0; e.riseX = t > 0.8 && t < 2.6 ? 8 : 1; } },
  { title: 'Co-op: your teammate drops springs under you', char: 'nimbus', from: 12, ms: 6000, auto: true, run: (e, t) => { 'worklet'; e.autopilot = true; if (Math.floor(t / 1.6) !== Math.floor((t - 1 / 60) / 1.6)) e.mateSpring(); } },
  ...ORDER.map((c): Scene => ({ title: `Rival effect: ${CHAR_BY_ID[c].name.en} (${EFFECT_OF[c]})`, char: 'nimbus', from: 24, ms: 5200, auto: true, fx: EFFECT_OF[c] })),
  ...ORDER.map((c): Scene => ({ title: `Power: ${CHAR_BY_ID[c].name.en}, ${EN[POWER_KEY[POWER_OF[c]]]}`, char: c, from: 64, ms: 7000, auto: true, start: (e) => { 'worklet'; e.meter = METER_FULL; } })),
];

export default function SkyFx() {
  if (process.env.EXPO_PUBLIC_SHOTS !== '1') return <Redirect href="/" />;
  return <Preview />;
}

/** ?only=0,1,5 plays only those scenes; ?plank=worn and ?card=wall pick the looks under review */
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const ONLY = Q.get('only')?.split(',').map(Number);
/** ?freeze=2 stops the scene on the first landing after 2 s (a still of the feet on the wood) */
const FREEZE = Number(Q.get('freeze')) || 0;
/** ?char=bibo plays the scenes with that character */
const CHAR = Q.get('char') as CharId | null;
/** ?from=96 starts every scene at that floor (theme change checks) */
const FROM = Number(Q.get('from')) || 0;
const LIST = (ONLY ? SCENES.filter((_, j) => ONLY.includes(j)) : SCENES).map((x) => (CHAR ? { ...x, char: CHAR } : x)).map((x) => (FROM ? { ...x, from: FROM } : x));

function Preview() {
  const { k, W, H } = useFrame();
  const [i, setI] = useState(-1);
  useEffect(() => {
    let gone = false;
    (async () => {
      await new Promise((r) => setTimeout(r, 1500));
      for (let j = 0; j < LIST.length && !gone; j++) {
        setI(j);
        await new Promise((r) => setTimeout(r, LIST[j].ms));
      }
      setI(-2);
      (globalThis as { __fxDone?: boolean }).__fxDone = true;
    })();
    return () => { gone = true; };
  }, []);
  const sc = i >= 0 ? LIST[i] : null;
  return (
    <View style={s.root}>
      {sc ? <SceneView key={i} sc={sc} k={k} W={W} H={H} /> : null}
      <View style={{ position: 'absolute', top: 14 * k, left: 12 * k, right: 12 * k, minHeight: 52 * k, borderRadius: 18 * k, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 * k, gap: 8 * k, boxShadow: `0px ${3 * k}px ${10 * k}px rgba(58,30,16,0.15)` }}>
        {sc ? <Image source={FACES[sc.fx ? ORDER.find((c) => EFFECT_OF[c] === sc.fx)! : sc.char]} style={{ width: 38 * k, height: 38 * k }} contentFit="contain" /> : null}
        <Text style={{ flex: 1, fontFamily: 'LilitaOne_400Regular', fontSize: 16 * k, lineHeight: 22 * k, color: C.brownDark }}>{sc ? sc.title : 'Sky Tower: all motions'}</Text>
      </View>
    </View>
  );
}

function SceneView({ sc, k, W, H }: { sc: Scene; k: number; W: number; H: number }) {
  const host = useMemo(() => new SkyHost({ seed: sc.seed ?? 4242, opts: { kind: 'free' }, power: POWER_OF[sc.char], autopilot: !!sc.auto }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [floor, setFloor] = useState(0);
  const [meter, setMeter] = useState(0);
  const [fx, setFx] = useState<BoardEffect | null>(null);
  useEffect(() => {
    const from = sc.from ?? 0;
    const start = sc.start;
    const first = setTimeout(() => {
      host.exec((e) => { 'worklet'; if (from) e.placeAt(from); if (start) start(e); });
      if (sc.fx) setTimeout(() => setFx({ id: sc.fx!, ms: 3600, at: Date.now() }), 700);
      if (sc.start) setTimeout(() => host.exec((e) => { 'worklet'; if (e.meter >= METER_FULL) e.firePower(); }), 900);
    }, 30);
    return () => clearTimeout(first);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!fx) return; const id = setTimeout(() => setFx(null), fx.ms); return () => clearTimeout(id); }, [fx]);
  const ts = towerScale(W, H, k);
  const offX = (W - 390 * ts) / 2;
  useEffect(() => { FINGER.value = -1; }, []);
  const dot = useAnimatedStyle(() => ({ opacity: FINGER.value < 0 ? 0 : 1, transform: [{ translateX: offX + FINGER.value * ts - 26 * k }] }));
  const [frozen, setFrozen] = useState(false);
  const onEvents = (ev: EngineEvent[]) => { for (const e of ev) { if (FREEZE && e.type === 'land' && host.t > FREEZE) setFrozen(true); if (e.type === 'floor') setFloor(e.best); if (e.type === 'meter') setMeter(e.v); } };
  return (
    <Field host={host} W={W} H={H} oy={80 * k} k={k} char={sc.char} running={!frozen} canSteer fx={fx} onEvents={onEvents} drive={sc.run}>
      <View style={{ position: 'absolute', top: 70 * k, left: 0, right: 0, height: 40 * k }}>
        <FloorPill k={k} W={W} mid={20 * k} floor={floor} goal={Math.max(100, floor)} />
      </View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: H * 0.72, width: 52 * k, height: 52 * k, borderRadius: 26 * k, backgroundColor: 'rgba(255,255,255,0.55)', borderWidth: 3 * k, borderColor: 'rgba(74,42,24,0.45)' }, dot]} />
      <View style={{ position: 'absolute', bottom: 24 * k, right: 24 * k }}>
        <PowerButton k={k} char={sc.char} meter={meter} live={false} onPress={() => {}} />
      </View>
    </Field>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
