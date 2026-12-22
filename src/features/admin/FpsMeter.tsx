import { useEffect, useRef, useState } from 'react';
import { AppState, Dimensions, PixelRatio, Platform, Pressable, Share, View } from 'react-native';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { Text } from '@/components/AppText';
import Animated, { useAnimatedProps, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { TextInput } from '@/components/AppText';
import { adminFlags, onAdminFlags } from './gate';
import { gcNow, prof, slowList } from '@/features/engine/draw';
import { popSlow } from '@/features/engine/PopLayer';
import { pageOpens } from '@/features/menu/layers';
import { BOOT_T0, bootMarks, nativeMarks } from '@/features/start/bootLog';
import { commitCount } from '@/lib/commits';
import { debugNote } from './debug';

/**
 * Admin frame meter (Yazan 2026-12-07: see the smoothness yourself). UI = frames the screen really drew per second
 * (the games run there now), JS = the app thread, worst = the longest UI frame of the last second in ms
 * (16.7 = perfect at 60 Hz). Drawn on the UI thread, so the meter itself costs nothing to the app thread.
 * REC (Yazan 2026-12-13, frame drops on a 120 Hz phone): records 30 s of play, then opens the share sheet with a short
 * report (per second: UI and JS frames, the worst frame; for the whole time: how many frames were late and by how much)
 * to send from any phone, so a friend's phone can be measured too.
 * Drop finder (Dec 20): JS also shows the longest gap between two app-thread frames (a slow app-thread moment) and the
 * screen updates (React commits) of that second; the report adds them per second, the long app-thread moments
 * (>50 ms) and which drop finder switches were on.
 */
const REC_S = 30;
/** start-up frames: kept per quarter second for the first 20 s after the app's code began (START report) */
const START_STEP = 250;
const START_N = 80;
type Rec = { on: boolean; t0: number; sec: number[]; worst: number[]; game: string[]; pauses: number; long20: number; long33: number; long50: number; frames: number; sum: number; secN: number; secT0: number; secWorst: number };
const newRec = (): Rec => ({ on: false, t0: 0, sec: [], worst: [], game: [], pauses: 0, long20: 0, long33: 0, long50: 0, frames: 0, sum: 0, secN: 0, secT0: 0, secWorst: 0 });
const ATextInput = Animated.createAnimatedComponent(TextInput);

export function FpsMeter() {
  const [on, setOn] = useState(!!adminFlags().fps);
  useEffect(() => onAdminFlags((f) => setOn(!!f.fps)), []);
  return on ? <Meter /> : null;
}

function Meter() {
  const ui = useSharedValue({ n: 0, t0: 0, worst: 0, fps: 0, w: 0, pauses: 0, game: '' });
  const js = useSharedValue('-');
  const text = useSharedValue('');
  const rec = useSharedValue<Rec>(newRec());
  const [recLeft, setRecLeft] = useState(0);
  const jsSecs = useRef<string[]>([]);
  const jsLong = useRef(0);
  const jsGaps = useRef<string[]>([]);
  const recAt = useRef(0);
  // start-up frames per quarter second (UI thread: frames + worst; app thread: frames + worst gap)
  const startUi = useSharedValue({ n: new Array<number>(START_N).fill(0), w: new Array<number>(START_N).fill(0) });
  const startJs = useRef({ n: new Array<number>(START_N).fill(0), w: new Array<number>(START_N).fill(0) });
  // the UI-thread counts are copied over from the UI thread first (they are changed there in place)
  const shareStart = () => {
    scheduleOnUI(() => {
      'worklet';
      const su = startUi.value;
      scheduleOnRN(writeStart, { n: [...su.n], w: [...su.w] });
    });
  };
  const writeStart = (u: { n: number[]; w: number[] }) => {
    const j = startJs.current;
    const before = [...nativeMarks].sort((a, b) => a.ms - b.ms).map((m) => `${(m.ms / 1000).toFixed(2).padStart(6)}s  ${m.name}`);
    const marks = [...bootMarks].sort((a, b) => a.ms - b.ms).map((m) => `${(m.ms / 1000).toFixed(2).padStart(6)}s  ${m.name}`);
    const rows: string[] = [];
    for (let i = 0; i < START_N; i++) {
      if (!u.n[i] && !j.n[i]) continue;
      const fps = (n: number) => Math.round((n * 1000) / START_STEP);
      rows.push(`${((i * START_STEP) / 1000).toFixed(2).padStart(6)}s  UI ${String(fps(u.n[i])).padStart(3)} fps worst ${String(Math.round(u.w[i])).padStart(3)} ms   JS ${String(fps(j.n[i])).padStart(3)} fps worst ${String(Math.round(j.w[i])).padStart(3)} ms`);
    }
    const { width, height } = Dimensions.get('window');
    const msg = [
      'Nova Rivals start-up report',
      `${Platform.OS} ${String(Platform.Version)}, screen ${Math.round(width)}x${Math.round(height)} @${PixelRatio.get()}`,
      'times from the moment the app\'s code began (minus = before it)',
      'BEFORE THE APP\'S CODE',
      ...before,
      'START PIECES',
      ...marks,
      'FRAMES per quarter second (fps = the speed that quarter ran at)',
      ...rows,
    ].join('\n');
    Share.share({ message: msg }).catch(() => {});
  };
  const report = (r: Rec & { slow: { at: number; game: string; part: string; ms: number; draw: number; gc: number; gcMs: number }[] }) => {
    setRecLeft(0);
    const { width, height } = Dimensions.get('window');
    const lines = r.sec.map((fps, i) => `${String(i + 1).padStart(2)}s  UI ${fps}  JS ${jsSecs.current[i] ?? '-'}  worst ${r.worst[i]}ms  ${r.game[i] ?? ''}`);
    const avg = r.frames ? (r.sum / r.frames).toFixed(1) : '-';
    const msg = [
      `Nova Rivals frame report (${REC_S} s)`,
      `${Platform.OS} ${String(Platform.Version)}, screen ${Math.round(width)}x${Math.round(height)} @${PixelRatio.get()}`,
      `frames ${r.frames}, average ${avg} ms, late >20 ms ${r.long20}, >33 ms ${r.long33}, >50 ms ${r.long50}`,
      `pauses from outside the game (late frame, game work under 8 ms): ${r.pauses}`,
      `slow app-thread moments (>50 ms): ${jsLong.current}`,
      ...jsGaps.current.map((x) => `  app thread ${x}`),
      ...r.slow.filter((x) => x.at >= recAt.current).map((x) => `  slow drawing ${((x.at - recAt.current) / 1000).toFixed(1)}s ${x.game}: ${x.draw} ms, longest part "${x.part}" ${x.ms} ms, memory cleanup ${x.gc ? `${x.gc}x ${x.gcMs} ms` : 'none'}`),
      ...pageOpens.filter((x) => x.at >= recAt.current).map((x) => `  page opened ${((x.at - recAt.current) / 1000).toFixed(1)}s: ${x.page} ${x.ms} ms${x.built ? ' (kept ready)' : ' (built now)'}`),
      ...popSlow.filter((x) => x.at >= recAt.current).map((x) => `  pop-up words built ${((x.at - recAt.current) / 1000).toFixed(1)}s: ${x.ms} ms "${x.text}"`),
      `drop finder switches on: ${debugNote()}`,
      'JS = app-thread frames (longest gap ms, screen updates); game = rules + drawing per frame in ms (average / worst)',
      ...lines,
    ].join('\n');
    Share.share({ message: msg }).catch(() => {});
  };
  const start = () => {
    if (recLeft) return;
    jsSecs.current = [];
    jsLong.current = 0;
    jsGaps.current = [];
    recAt.current = Date.now();
    rec.value = { ...newRec(), on: true };
    setRecLeft(REC_S);
  };
  useEffect(() => {
    if (!recLeft) return;
    const id = setTimeout(() => setRecLeft((n) => (n > 1 ? n - 1 : n)), 1000);
    return () => clearTimeout(id);
  }, [recLeft]);
  // Dec 20: Android stops the app while it is in the background, so the first frame back measured the whole time away
  // (seconds, up to 30 000 ms) as one 'gap'. Coming back now starts the counting fresh.
  const back = useSharedValue(0);
  useFrameCallback((f) => {
    const s = ui.value;
    {
      const b = Math.floor((Date.now() - BOOT_T0) / START_STEP);
      if (b >= 0 && b < START_N) { const su = startUi.value; su.n[b] += 1; const d = f.timeSincePreviousFrame ?? 0; if (d > su.w[b]) su.w[b] = d; }
    }
    if (back.value) { back.value = back.value === 1 ? 0 : 2; s.t0 = f.timestamp; s.n = 0; s.worst = 0; if (rec.value.on) rec.value.secT0 = f.timestamp; return; }
    const dt = f.timeSincePreviousFrame ?? 16;
    const r = rec.value;
    // the canvas games' own work since the last frame (engine/draw profAdd): a late frame with little game work in it
    // was a pause from outside the game (memory cleanup or the system)
    const P = prof();
    const late = dt > 33 && P.work < 8;
    P.work = 0;
    if (late) { s.pauses += 1; if (r.on) r.pauses += 1; }
    if (r.on) {
      if (!r.t0) { r.t0 = f.timestamp; r.secT0 = f.timestamp; }
      else {
        r.frames += 1; r.sum += dt; r.secN += 1;
        if (dt > 20) r.long20 += 1;
        if (dt > 33) r.long33 += 1;
        if (dt > 50) r.long50 += 1;
        if (dt > r.secWorst) r.secWorst = dt;
      }
      if (f.timestamp - r.secT0 >= 1000) {
        r.sec.push(Math.round((r.secN * 1000) / (f.timestamp - r.secT0)));
        r.worst.push(Math.round(r.secWorst));
        r.game.push(s.game);
        r.secN = 0; r.secWorst = 0; r.secT0 = f.timestamp;
      }
      if (r.sec.length >= REC_S) { r.on = false; scheduleOnRN(report, { ...r, sec: [...r.sec], worst: [...r.worst], game: [...r.game], slow: slowList().map((x) => ({ ...x })) }); }
    }
    if (!s.t0) s.t0 = f.timestamp;
    s.n += 1;
    if (dt > s.worst) s.worst = dt;
    if (f.timestamp - s.t0 >= 1000) {
      s.fps = Math.round((s.n * 1000) / (f.timestamp - s.t0));
      s.w = Math.round(s.worst);
      s.n = 0; s.worst = 0; s.t0 = f.timestamp;
      s.game = P.n ? `game ${((P.step + P.draw) / P.n).toFixed(1)}/${(P.maxStep + P.maxDraw).toFixed(0)}ms (rules ${(P.step / P.n).toFixed(1)} draw ${(P.draw / P.n).toFixed(1)})` : '';
      P.n = 0; P.step = 0; P.draw = 0; P.maxStep = 0; P.maxDraw = 0;
      text.value = `UI ${s.fps}  JS ${js.value}  worst ${s.w}ms  pauses ${s.pauses}${s.game ? `\n${s.game}` : ''}`;
    }
  });
  useEffect(() => {
    let n = 0, t0 = performance.now(), last = t0, gap = 0, c0 = commitCount(), raf = 0;
    let gc = gcNow(), up = commitCount();
    let away = false;
    const tick = () => {
      if (away) { last = performance.now(); raf = requestAnimationFrame(tick); return; }
      n += 1;
      const now = performance.now();
      const d = now - last;
      last = now;
      if (d > gap) gap = d;
      {
        const b = Math.floor((Date.now() - BOOT_T0) / START_STEP);
        if (b >= 0 && b < START_N) { startJs.current.n[b] += 1; if (d > startJs.current.w[b]) startJs.current.w[b] = d; }
      }
      const g2 = gcNow(), u2 = commitCount();
      if (d > 50 && rec.value.on) {
        jsLong.current += 1;
        if (jsGaps.current.length < 15) jsGaps.current.push(`${((Date.now() - recAt.current) / 1000).toFixed(1)}s: ${Math.round(d)} ms, screen updates ${u2 - up}, memory cleanup ${g2[0] - gc[0] ? `${g2[0] - gc[0]}x ${Math.round(g2[1] - gc[1])} ms` : 'none'}`);
      }
      gc = g2; up = u2;
      if (now - t0 >= 1000) {
        const c = commitCount();
        js.value = `${Math.round((n * 1000) / (now - t0))} (gap ${Math.round(gap)}, upd ${c - c0})`;
        n = 0; t0 = now; gap = 0; c0 = c;
        if (rec.value.on) jsSecs.current.push(js.value);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const sub = AppState.addEventListener('change', (st) => {
      // away: both counters skip frames until the app is fully back (frames can arrive before the 'active' news)
      if (st !== 'active') { away = true; back.value = 2; return; }
      away = false;
      const now = performance.now();
      last = now; t0 = now; n = 0; gap = 0; c0 = commitCount(); gc = gcNow(); up = c0;
      back.value = 1;
    });
    return () => { cancelAnimationFrame(raf); sub.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const props = useAnimatedProps(() => ({ text: text.value, defaultValue: text.value }) as never);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 36, left: 8, zIndex: 9999, elevation: 9999, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View pointerEvents="none" style={{ backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 6, paddingHorizontal: 6 }}>
        <ATextInput editable={false} multiline scrollEnabled={false} animatedProps={props} style={{ color: '#7CFC00', fontSize: 11, fontFamily: 'monospace', padding: 2, minWidth: 170, maxWidth: 300 }} />
      </View>
      <Pressable onPress={shareStart} hitSlop={8} style={{ backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 11, fontFamily: 'monospace' }}>START</Text>
      </Pressable>
      <Pressable onPress={start} hitSlop={8} style={{ backgroundColor: recLeft ? '#E5484D' : 'rgba(0,0,0,0.65)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 11, fontFamily: 'monospace' }}>{recLeft ? `REC ${recLeft}` : 'REC 30s'}</Text>
      </Pressable>
    </View>
  );
}
