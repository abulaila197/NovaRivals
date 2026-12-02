import { Redirect } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { EFFECT_OF, type BoardEffect, type EffectId } from '@/features/rivals/effects';
import { Engine, POWER_OF, type EngineEvent } from '@/features/sky/engine';
import { Field } from '@/features/sky/Field';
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
const steer = (plan: [number, number][]) => (e: Engine, t: number) => { e.autopilot = false; e.input = (plan.find(([u]) => t < u) ?? [0, 0])[1]; };

const SCENES: Scene[] = [
  { title: 'Bounce by itself: squash on landing, stretch going up', char: 'nimbus', ms: 5000, auto: true },
  { title: 'Hold left / right to steer', char: 'nimbus', ms: 4500, run: steer([[0.9, 1], [1.8, -1], [2.7, 1], [3.6, -1], [9, 0]]) },
  { title: 'Run into a wall: bounce off, jump higher, combos', char: 'nimbus', from: 1, ms: 7000, run: steer([[1.2, 1], [2.4, -1], [3.6, 1], [4.8, -1], [6, 1], [9, -1]]) },
  { title: 'Number floor every 10 floors', char: 'nimbus', from: 6, ms: 4000, auto: true },
  { title: 'Springs', char: 'nimbus', seed: 31, from: 10, ms: 5000, auto: true },
  { title: 'Breaking planks (fall through) + one-use planks', char: 'nimbus', from: 30, ms: 6000, auto: true },
  { title: 'Moving planks', char: 'nimbus', from: 42, ms: 6000, auto: true },
  { title: 'Drones: stomp from above, a side hit knocks you down', char: 'nimbus', from: 63, ms: 7000, auto: true },
  { title: 'Fall: lose a heart, back 5 floors (rescue pad)', char: 'nimbus', from: 20, ms: 6000, run: (e, t) => { e.autopilot = t > 2.6; e.input = 0; e.riseX = t > 0.8 && t < 2.6 ? 8 : 1; } },
  { title: 'Helper: Spring boots (next 5 bounces higher)', char: 'nimbus', from: 12, ms: 5500, auto: true, start: (e) => e.springBoots() },
  { title: 'Helper: Jetpack (fly up 15 floors)', char: 'nimbus', from: 12, ms: 5000, auto: true, start: (e) => e.jetpack() },
  { title: 'Helper: Shield (your next fall is saved)', char: 'nimbus', from: 20, ms: 6000, start: (e) => e.shieldOn(), run: (e, t) => { e.autopilot = t > 2.6; e.input = 0; e.riseX = t > 0.8 && t < 2.6 ? 8 : 1; } },
  { title: 'Co-op: your teammate drops springs under you', char: 'nimbus', from: 12, ms: 6000, auto: true, run: (e, t) => { e.autopilot = true; if (Math.floor(t / 1.6) !== Math.floor((t - 1 / 60) / 1.6)) e.mateSpring(); } },
  ...ORDER.map((c): Scene => ({ title: `Rival effect: ${CHAR_BY_ID[c].name.en} (${EFFECT_OF[c]})`, char: 'nimbus', from: 24, ms: 5200, auto: true, fx: EFFECT_OF[c] })),
  ...ORDER.map((c): Scene => ({ title: `Power: ${CHAR_BY_ID[c].name.en}, ${EN[POWER_KEY[POWER_OF[c]]]}`, char: c, from: 64, ms: 7000, auto: true, start: (e) => { e.meter = METER_FULL; } })),
];

export default function SkyFx() {
  if (process.env.EXPO_PUBLIC_SHOTS !== '1') return <Redirect href="/" />;
  return <Preview />;
}

function Preview() {
  const { k, W, H } = useFrame();
  const [i, setI] = useState(-1);
  useEffect(() => {
    let gone = false;
    (async () => {
      await new Promise((r) => setTimeout(r, 1500));
      for (let j = 0; j < SCENES.length && !gone; j++) {
        setI(j);
        await new Promise((r) => setTimeout(r, SCENES[j].ms));
      }
      setI(-2);
      (globalThis as { __fxDone?: boolean }).__fxDone = true;
    })();
    return () => { gone = true; };
  }, []);
  const sc = i >= 0 ? SCENES[i] : null;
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
  const engine = useMemo(() => {
    const e = new Engine(sc.seed ?? 4242, { kind: 'free' });
    e.power = POWER_OF[sc.char];
    e.autopilot = !!sc.auto;
    return e;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [floor, setFloor] = useState(0);
  const [meter, setMeter] = useState(0);
  const [fx, setFx] = useState<BoardEffect | null>(null);
  useEffect(() => {
    let t0 = 0;
    let raf = 0;
    const first = setTimeout(() => {
      if (sc.from) engine.placeAt(sc.from);
      sc.start?.(engine);
      if (sc.fx) setTimeout(() => setFx({ id: sc.fx!, ms: 3600, at: Date.now() }), 700);
      if (sc.start && engine.meter >= METER_FULL) setTimeout(() => engine.firePower(), 900);
    }, 30);
    const loop = (ts: number) => { if (!t0) t0 = ts; sc.run?.(engine, (ts - t0) / 1000); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { clearTimeout(first); cancelAnimationFrame(raf); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!fx) return; const id = setTimeout(() => setFx(null), fx.ms); return () => clearTimeout(id); }, [fx]);
  const onEvents = (ev: EngineEvent[]) => { for (const e of ev) { if (e.type === 'floor') setFloor(e.best); if (e.type === 'meter') setMeter(e.v); } };
  return (
    <Field engine={engine} W={W} H={H} oy={80 * k} k={k} char={sc.char} running canSteer fx={fx} onEvents={onEvents}>
      <View style={{ position: 'absolute', top: 70 * k, left: 0, right: 0, height: 40 * k }}>
        <FloorPill k={k} W={W} mid={20 * k} floor={floor} goal={Math.max(100, floor)} />
      </View>
      <View style={{ position: 'absolute', bottom: 24 * k, right: 24 * k }}>
        <PowerButton k={k} char={sc.char} meter={meter} live={false} onPress={() => {}} />
      </View>
    </Field>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
