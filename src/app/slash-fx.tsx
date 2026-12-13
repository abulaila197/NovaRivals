import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { CHARACTERS } from '@/features/characters/data';
import { FACES } from '@/features/characters/faces';
import { EFFECT_OF, type EffectId } from '@/features/rivals/effects';
import { bladeOf } from '@/features/slash/blades';
import { Field } from '@/features/slash/Field';
import { SlashHost } from '@/features/slash/host';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';

const BACKDROP = require('../../assets/images/backdrop.webp');
const NAMES: Record<EffectId, string> = {
  visorFog: 'Visor fog', static: 'TV static', underwater: 'Underwater', pixelate: 'Pixelate', boltRain: 'Bolt rain', cautionTape: 'Caution tape', groundPound: 'Ground pound',
  starryNight: 'Starry night', snowDrift: 'Snow drift', clawSlash: 'Claw slash', mindBlur: 'Mind blur', disco: 'Disco', freeze: 'Freeze', blackout: 'Blackout', featherStorm: 'Feather storm',
};
const MS = 3200;
/** ?n=8 picks the board level, ?nofx=1 plays no effects (to look at the meteors) */
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const LEVEL = Number(Q.get('n') ?? 5);
const NOFX = Q.get('nofx') === '1';

/** Screenshot builds only: the 15 rival effects playing on a Meteor Slash field, with a bot cutting meteors. */
export default function SlashFx() {
  if (process.env.EXPO_PUBLIC_SHOTS !== '1') return <Redirect href="/" />;
  return <Preview />;
}

function Preview() {
  const { k, W, H } = useFrame();
  const top = 60 * k;
  const host = useMemo(() => new SlashHost({ seed: 4242, mode: { kind: 'match', n: LEVEL }, eseed: 9 }), []);
  const [i, setI] = useState(-1);
  const blade = useMemo(() => bladeOf('ember'), []);
  // warm up 2.5 s, then one effect after another
  useEffect(() => {
    const ids: ReturnType<typeof setTimeout>[] = [];
    if (NOFX) return;
    CHARACTERS.forEach((_, j) => ids.push(setTimeout(() => setI(j), 2500 + j * (MS + 500))));
    ids.push(setTimeout(() => setI(-2), 2500 + CHARACTERS.length * (MS + 500)));
    (globalThis as { __fxEnd?: number }).__fxEnd = 2500 + CHARACTERS.length * (MS + 500) + 800;
    return () => ids.forEach(clearTimeout);
  }, []);
  // a bot cuts the highest meteor every so often (on the UI thread, where the rules are: host.ts)
  useEffect(() => {
    const id = setInterval(() => {
      const L = 80 * k;
      const a = Math.random() * Math.PI;
      host.exec((e) => {
        'worklet';
        const list = e.bodies.filter((b) => b.kind !== 'mine' && b.entered && b.y > 30 && b.y < e.H - 60).sort((p, q) => p.y - q.y);
        const m = list[0];
        (e as unknown as { __sw?: number[] | null }).__sw = m ? [m.x - Math.cos(a) * L, m.y - Math.sin(a) * L] : null;
        if (m) e.touchAt(m.x - Math.cos(a) * L, m.y - Math.sin(a) * L, 'start');
      });
      for (let s = 1; s <= 7; s++) {
        setTimeout(() => host.exec((e) => {
          'worklet';
          const sw = (e as unknown as { __sw?: number[] | null }).__sw;
          if (sw) e.touchAt(sw[0] + (Math.cos(a) * 2 * L * s) / 7, sw[1] + (Math.sin(a) * 2 * L * s) / 7, s === 7 ? 'end' : 'move');
        }), s * 18);
      }
    }, 420);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ch = i >= 0 ? CHARACTERS[i] : null;
  const fx = ch ? { id: EFFECT_OF[ch.id], ms: MS, at: i + 1 } : null;
  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <Field host={host} W={W} H={H} oy={top} k={k} blade={blade} running canCut={fx?.id !== 'freeze'} fx={fx} onEvents={() => {}}>
        <View style={{ position: 'absolute', top: 14 * k, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, backgroundColor: C.cream, borderRadius: 22 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k, boxShadow: `0px ${3 * k}px ${10 * k}px ${C.shadow}` }}>
            {ch ? <Image source={FACES[ch.id]} style={{ width: 30 * k, height: 30 * k }} contentFit="contain" transition={0} /> : null}
            <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 19 * k, lineHeight: 26 * k, color: C.brownDark }}>{ch ? `${ch.name.en} ${'★'.repeat(ch.stars)}  ·  ${NAMES[EFFECT_OF[ch.id]]}` : 'Meteor Slash: rival effects'}</Text>
          </View>
        </View>
      </Field>
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
