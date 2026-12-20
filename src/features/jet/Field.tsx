import { loopVol } from '@/features/sound';
import { useFont, type SkFont } from '@shopify/react-native-skia';
import { GameSurface } from '@/features/engine/GameSurface';
import { PopLayer, usePops } from '@/features/engine/PopLayer';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import type { CharId } from '@/features/characters/data';
import { useSkImages } from '@/features/engine/images';
import type { BoardEffect } from '@/features/rivals/effects';
import { useFxClock } from '@/features/rivals/fxClock';
import { useI18n } from '@/i18n';
import type { Engine, JetEvent } from './engine';
import { jetEngine, type JetHost, type JetMirror } from './host';
import { jetPictures, useJetFrames, type JetImgs } from './Canvas';
import { BAND_H } from './tune';

/**
 * Jet Hop's field: the whole screen is the sky; the flying band runs from under the header (`top`) down to the ground
 * (`ground`), where the helper row sits. Tap anywhere for a jetpack burst: the tap goes straight to the rules on the UI
 * thread (no wait for the app thread). The band is BAND_H world units tall, drawn at `sc` px per unit, so a tall
 * screen shows the same band bigger and a wide one sees further ahead (Yazan 2026-12-13: the wider view, camera 0.75).
 *
 * A rival's effect is drawn and played by the rules themselves (engine.hexOn): it ends when the engine says so
 * ('hexEnd'), and that tells the effect clock it is done, so the screen unlocks exactly when the picture is gone.
 */
const NO_SELECT = { userSelect: 'none' } as object;
const TONE: Record<string, string> = { plain: '#FFF3DE', gold: '#F5B62E', bad: '#FF6A5A', power: '#6FC6FF' };

export type JetFieldProps = {
  host: JetHost;
  W: number;
  H: number;
  /** the band's top (px, under the header) and the ground's top (px, the helper row sits under it) */
  top: number;
  ground: number;
  k: number;
  char: CharId;
  running: boolean;
  /** taps fly (false during a sheet, the end, a cut-in) */
  canTap: boolean;
  fx?: BoardEffect | null;
  onEvents: (e: JetEvent[]) => void;
  /** screenshot builds only: a worklet that moves the engine by a script each frame */
  drive?: (e: Engine, t: number) => void;
  children?: ReactNode;
};

export function JetField({ host, W, H, top, ground, k, char, running, canTap, fx, onEvents, drive, children }: JetFieldProps) {
  const { t, lang } = useI18n();
  // the middle lines are drawn by the engine's word layer: no app views come and go during play
  const pops = usePops();
  const fxClock = useFxClock();
  const fxRef = useRef(fx);
  fxRef.current = fx;
  const live = useRef({ host, onEvents, t, fxClock, k, top, ground });
  live.current = { host, onEvents, t, fxClock, k, top, ground };
  const sc = Math.max(0.2, (ground - top) / BAND_H);
  const clock = useSharedValue(0);
  const run = useSharedValue(running);
  useEffect(() => { run.value = running; }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const tapOn = useSharedValue(canTap);
  useEffect(() => { tapOn.value = canTap; }, [canTap]); // eslint-disable-line react-hooks/exhaustive-deps
  const font = useFont(require('../../../node_modules/@expo-google-fonts/lilita-one/400Regular/LilitaOne_400Regular.ttf'), Math.max(8, 26 * sc));
  const fontSV = useSharedValue<SkFont | null>(null);
  useEffect(() => { fontSV.value = font; }, [font]); // eslint-disable-line react-hooks/exhaustive-deps
  const imgs = useSkImages(useMemo(() => jetPictures(char), [char]), [char]) as JetImgs | null;

  // every finger that touches down is one burst, straight on the UI thread
  const hid = host.id;
  const tap = useMemo(() => Gesture.Manual()
    .shouldCancelWhenOutside(false)
    .onTouchesDown(() => {
      'worklet';
      if (!tapOn.value) return;
      const e = jetEngine(hid);
      if (e) e.tap();
    }), [hid]); // eslint-disable-line react-hooks/exhaustive-deps

  const onRN = useMemo(() => (m: JetMirror, ev: JetEvent[]) => {
    const L = live.current;
    L.host.take(m, ev);
    // living sounds, by how near they are (they stop by themselves once this stops coming)
    loopVol('drone', m.hum);
    loopVol('bars', m.bars, m.barsAt);
    loopVol('fan', m.fan * 0.8);
    if (!ev.length) return;
    for (const e of ev) {
      if (e.type === 'pop') {
        const k = L.k;
        pops.show(L.t(e.key as never), { y: L.top + (L.ground - L.top) * 0.2 + 28 * k, ms: 1300, key: e.key, look: { size: 40 * k, color: TONE[e.tone] ?? '#FFF3DE', shadow: 'rgba(58,30,16,0.85)', shadowY: 3 * k, blur: 4 * k, maxW: 300 * k } });
      }
      // the effect's last frame is drawn: the director's clock may go on
      else if (e.type === 'hexEnd' && fxRef.current) L.fxClock.done(fxRef.current.at);
    }
    L.onEvents(ev);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pic = useJetFrames({ host: host.id, view: { W, H, sc, top, k }, imgs, clock, running: run, font: fontSV, onRN, drive });

  // Play again hands in a new host: the field stays mounted, the clock starts again with the new rules
  useEffect(() => {
    pops.clear();
    clock.value = 0;
    host.start(W / sc);
    return () => host.stop();
  }, [host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { host.set({ vw: W / sc }); }, [host, W, sc]);
  useEffect(() => { if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __jet?: unknown }).__jet = { host }; }, [host]);
  // a rival's effect changes the course or the flight (engine.hexOn) and is drawn by the field itself
  useEffect(() => {
    if (fx) host.hexOn(fx.id, fx.ms / 1000);
    else if (host.hex) host.hexOff();
  }, [fx?.id, fx?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', backgroundColor: '#F5E9D3' }, NO_SELECT]}>
      <GestureDetector gesture={tap}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
          {/* one screen layer: the game and its pop-up words */}
          <GameSurface solid left={0} top={0} W={W} H={H} layers={[{ pic }, { pic: pops.pic }]} />
          <PopLayer pops={pops} lang={lang} embed={{ w: W }} />
        </View>
      </GestureDetector>
      {children}
    </View>
  );
}
