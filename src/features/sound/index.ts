import { bootMark } from '@/features/start/bootLog';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Asset } from 'expo-asset';
import { AppState, Platform } from 'react-native';
import { AudioContext, AudioManager, type AudioBuffer, type AudioBufferSourceNode, type GainNode } from 'react-native-audio-api';
import { tapLog } from '@/lib/tapLog';
import { debugFlags, onDebugFlags } from '@/features/admin/debug';

/**
 * The game's small sound system: short effects only, no music.
 * Sound, vibration and character chats can each be switched off in the settings; the choice is saved on the phone.
 */
const SOURCES = {
  tap: require('../../../assets/sounds/tap.wav'),
  mark: require('../../../assets/sounds/mark.wav'),
  place: require('../../../assets/sounds/place.wav'),
  wrong: require('../../../assets/sounds/wrong.wav'),
  heart: require('../../../assets/sounds/heart.wav'),
  helper: require('../../../assets/sounds/helper.wav'),
  win: require('../../../assets/sounds/win.wav'),
  box: require('../../../assets/sounds/box.wav'),
  // Meteor Slash: a blade swish on a cut, a mine going off
  slice: require('../../../assets/sounds/slice.wav'),
  boom: require('../../../assets/sounds/boom.wav'),
  // Retro radar set (Yazan 2026-12-03, tools/sounds/synth.py b3): menus, rewards, matches and game basics.
  // tap, wrong (= not allowed), box and win were swapped to the same set.
  sheetOpen: require('../../../assets/sounds/sheet_open.wav'),
  sheetClose: require('../../../assets/sounds/sheet_close.wav'),
  page: require('../../../assets/sounds/page.wav'),
  toggleOn: require('../../../assets/sounds/toggle_on.wav'),
  toggleOff: require('../../../assets/sounds/toggle_off.wav'),
  sparkGain: require('../../../assets/sounds/spark_gain.wav'),
  sparkSpend: require('../../../assets/sounds/spark_spend.wav'),
  piece: require('../../../assets/sounds/piece.wav'),
  mission: require('../../../assets/sounds/mission.wav'),
  unlock: require('../../../assets/sounds/unlock.wav'),
  leagueUp: require('../../../assets/sounds/league_up.wav'),
  count: require('../../../assets/sounds/count.wav'),
  go: require('../../../assets/sounds/go.wav'),
  rivalFx: require('../../../assets/sounds/rival_fx.wav'),
  roundLose: require('../../../assets/sounds/round_lose.wav'),
  linkBlip: require('../../../assets/sounds/link_blip.wav'),
  matchPop: require('../../../assets/sounds/match_pop.wav'),
  jump: require('../../../assets/sounds/jump.wav'),
  land: require('../../../assets/sounds/land.wav'),
  pipeClick: require('../../../assets/sounds/pipe_click.wav'),
  powerOn: require('../../../assets/sounds/power_on.wav'),
  pour: require('../../../assets/sounds/pour.wav'),
  step: require('../../../assets/sounds/step.wav'),
  reachChime: require('../../../assets/sounds/reach_chime.wav'),
  // New sounds (Yazan 2026-12-14, newapp/sounds/new-v3, made by tools/sounds/fx): the living things, each game's own
  // moments and the rival effects. Same loudness as the set above (one-shots rms .13, living sounds .075, peak .6).
  laserBuzz: require('../../../assets/sounds/fx/laserBuzz.wav'),
  droneClank: require('../../../assets/sounds/fx/droneClank.wav'),
  laserZap: require('../../../assets/sounds/fx/laserZap.wav'),
  meteorFall: require('../../../assets/sounds/fx/meteorFall.wav'),
  gateSlide: require('../../../assets/sounds/fx/gateSlide.wav'),
  skyCrack: require('../../../assets/sounds/fx/skyCrack.wav'),
  skyPop: require('../../../assets/sounds/fx/skyPop.wav'),
  // Sky Tower's click on each new step up (Yazan Dec 20: the old click was too sharp; soft plop)
  skyClick: require('../../../assets/sounds/fx/skyClick.wav'),
  skyBoing: require('../../../assets/sounds/fx/skyBoing.wav'),
  skyRing: require('../../../assets/sounds/fx/skyRing.wav'),
  themeChime: require('../../../assets/sounds/fx/themeChime.wav'),
  milestone: require('../../../assets/sounds/fx/milestone.wav'),
  jetPuff: require('../../../assets/sounds/fx/jetPuff.wav'),
  jetBoost: require('../../../assets/sounds/fx/jetBoost.wav'),
  jetCheck: require('../../../assets/sounds/fx/jetCheck.wav'),
  jetClose: require('../../../assets/sounds/fx/jetClose.wav'),
  crPop0: require('../../../assets/sounds/fx/crPop0.wav'),
  crPop1: require('../../../assets/sounds/fx/crPop1.wav'),
  crPop2: require('../../../assets/sounds/fx/crPop2.wav'),
  crPop3: require('../../../assets/sounds/fx/crPop3.wav'),
  crPop4: require('../../../assets/sounds/fx/crPop4.wav'),
  crPop5: require('../../../assets/sounds/fx/crPop5.wav'),
  crLine: require('../../../assets/sounds/fx/crLine.wav'),
  crBomb: require('../../../assets/sounds/fx/crBomb.wav'),
  msIce: require('../../../assets/sounds/fx/msIce.wav'),
  msIron: require('../../../assets/sounds/fx/msIron.wav'),
  msGold: require('../../../assets/sounds/fx/msGold.wav'),
  msFire: require('../../../assets/sounds/fx/msFire.wav'),
  msCombo: require('../../../assets/sounds/fx/msCombo.wav'),
  lineDone: require('../../../assets/sounds/fx/lineDone.wav'),
  iceMelt: require('../../../assets/sounds/fx/iceMelt.wav'),
  fuelReveal: require('../../../assets/sounds/fx/fuelReveal.wav'),
  woodKnock: require('../../../assets/sounds/fx/woodKnock.wav'),
  levelDone: require('../../../assets/sounds/fx/levelDone.wav'),
  newBest: require('../../../assets/sounds/fx/newBest.wav'),
  streak0: require('../../../assets/sounds/fx/streak0.wav'),
  streak1: require('../../../assets/sounds/fx/streak1.wav'),
  streak2: require('../../../assets/sounds/fx/streak2.wav'),
  streak3: require('../../../assets/sounds/fx/streak3.wav'),
  streak4: require('../../../assets/sounds/fx/streak4.wav'),
  streak5: require('../../../assets/sounds/fx/streak5.wav'),
  streakReset: require('../../../assets/sounds/fx/streakReset.wav'),
  tick: require('../../../assets/sounds/fx/tick.wav'),
  tickLast: require('../../../assets/sounds/fx/tickLast.wav'),
  fxBibo: require('../../../assets/sounds/fx/fxBibo.wav'),
  fxLinky: require('../../../assets/sounds/fx/fxLinky.wav'),
  fxBloop: require('../../../assets/sounds/fx/fxBloop.wav'),
  fxPixel: require('../../../assets/sounds/fx/fxPixel.wav'),
  fxSprocket: require('../../../assets/sounds/fx/fxSprocket.wav'),
  fxKit: require('../../../assets/sounds/fx/fxKit.wav'),
  fxBulwark: require('../../../assets/sounds/fx/fxBulwark.wav'),
  fxVex: require('../../../assets/sounds/fx/fxVex.wav'),
  fxNimbus: require('../../../assets/sounds/fx/fxNimbus.wav'),
  fxEmber: require('../../../assets/sounds/fx/fxEmber.wav'),
  fxCortex: require('../../../assets/sounds/fx/fxCortex.wav'),
  fxZenith: require('../../../assets/sounds/fx/fxZenith.wav'),
  fxArgo: require('../../../assets/sounds/fx/fxArgo.wav'),
  fxSovereign: require('../../../assets/sounds/fx/fxSovereign.wav'),
  fxHalo: require('../../../assets/sounds/fx/fxHalo.wav'),
};
/** living sounds that keep going while their thing is near (loopVol) */
const LOOPS = {
  drone: require('../../../assets/sounds/fx/loopDrone.wav'),
  fan: require('../../../assets/sounds/fx/loopFan.wav'),
  bars: require('../../../assets/sounds/fx/loopBars.wav'),
};
export type LoopName = keyof typeof LOOPS;
export type SoundName = keyof typeof SOURCES;

const KEY = 'nr.prefs.v1';
/** chat: character chats (opening talks, cut-in lines, end lines); players who find them annoying can switch them off. */
export type Prefs = { sound: boolean; vibrate: boolean; chat: boolean; notify: boolean };
let prefs: Prefs = { sound: true, vibrate: true, chat: true, notify: true };
const listeners = new Set<(p: Prefs) => void>();
AsyncStorage.getItem(KEY)
  .then((v) => { if (v) { prefs = { ...prefs, ...(JSON.parse(v) as Partial<Prefs>) }; listeners.forEach((l) => l(prefs)); } })
  .catch(() => {});

export function getPrefs() { return prefs; }
export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
  AsyncStorage.setItem(KEY, JSON.stringify(prefs)).catch(() => {});
  listeners.forEach((l) => l(prefs));
}
export function onPrefs(l: (p: Prefs) => void) { listeners.add(l); return () => { listeners.delete(l); }; }

/**
 * ONE game audio engine (react-native-audio-api, Web Audio on the phone; Yazan 2026-12-14). Every sound file is read
 * and decoded into memory once, a moment after the app is up, on the engine's own threads. Everything plays through a
 * single output stream mixed on the audio thread: a play is a tiny source node pointed at a decoded sound, so the same
 * sound can overlap itself freely and nothing ever touches the drawing (main) thread. This replaced expo-audio, a
 * music player that made a full Android media player on the main thread for every sound and voice (~140 at start),
 * which caused the lag from Home into the first seconds of a game.
 */
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
const buffers: Partial<Record<SoundName | `loop:${LoopName}`, AudioBuffer>> = {};
let loading = false;

function engine() {
  if (ctx) return ctx;
  if (Platform.OS === 'ios') {
    // 'ambient': follows the silent switch (sound off when the phone is on silent) and mixes with the player's music
    AudioManager.setSystemOptions({ ios: { category: 'ambient', mode: 'default', options: ['mixWithOthers'] } });
  }
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = 0.8;
  out.connect(ctx.destination);
  return ctx;
}

type Key = SoundName | `loop:${LoopName}`;
/**
 * Each game's own sounds (Yazan 2026-12-22: start-up decoded all 96 sounds in 3.1 s on his phone). The sounds every
 * game and menu shares are read at start, under the splash; a game's own sounds are read under that game's loading
 * page (GameGuard starts it, GameLoad waits for it), so nothing is read after the intro and every game has its sounds
 * from its first second. A sound can belong to several games. Sounds not listed here are shared ones.
 */
const GAME_SOUNDS: Record<string, Key[]> = {
  'sky-tower': ['laserBuzz', 'droneClank', 'laserZap', 'meteorFall', 'skyCrack', 'skyPop', 'skyClick', 'skyBoing', 'skyRing', 'land', 'loop:drone', 'loop:fan'],
  'jet-hop': ['gateSlide', 'jetPuff', 'jetBoost', 'jetCheck', 'jetClose', 'loop:drone', 'loop:fan', 'loop:bars'],
  'meteor-slash': ['slice', 'msIce', 'msIron', 'msGold', 'msFire', 'msCombo', 'tick', 'tickLast'],
  'crystal-rush': ['slice', 'matchPop', 'crPop0', 'crPop1', 'crPop2', 'crPop3', 'crPop4', 'crPop5', 'crLine', 'crBomb', 'loop:drone'],
  'power-grid': ['pipeClick', 'powerOn'],
  'fuel-up': ['pour', 'fuelReveal'],
  'crew-route': ['reachChime'],
  'star-links': ['linkBlip'],
  'moon-camp': [],
};
const IN_GAMES = new Set<Key>(Object.values(GAME_SOUNDS).flat());
const srcOf = (key: Key) => (key.startsWith('loop:') ? LOOPS[key.slice(5) as LoopName] : SOURCES[key as SoundName]);
const decoding: Partial<Record<Key, Promise<void>>> = {};
/** reads one sound into memory (once; a second ask waits for the first) */
function decode(key: Key): Promise<void> {
  if (buffers[key]) return Promise.resolve();
  const was = decoding[key];
  if (was) return was;
  const p = (async () => {
    try {
      const c = engine();
      const src = srcOf(key);
      // the web engine reads a file address, the phone engine finds the packed file from its number itself
      buffers[key] = await c.decodeAudioData(Platform.OS === 'web' ? Asset.fromModule(src).uri : src);
    } catch {
      // one bad file never stops the rest
    } finally {
      delete decoding[key];
    }
  })();
  decoding[key] = p;
  return p;
}
async function decodeAll(keys: Key[]) {
  for (const k of keys) await decode(k);
}

/** reads the shared sounds into memory, one after another, under the splash (called once from _layout) */
export async function loadSounds() {
  if (loading) return;
  loading = true;
  const all = [...(Object.keys(SOURCES) as SoundName[]), ...(Object.keys(LOOPS) as LoopName[]).map((n) => `loop:${n}` as Key)];
  const shared = all.filter((k) => !IN_GAMES.has(k));
  bootMark(`sounds: decoding ${shared.length} shared`);
  await decodeAll(shared);
}

const gameLoads: Record<string, Promise<void>> = {};
/** reads one game's own sounds (started when the game's screen opens; its loading page waits for it) */
export function loadGameSounds(game: string): Promise<void> {
  const keys = GAME_SOUNDS[game];
  if (!keys) return Promise.resolve();
  if (!gameLoads[game]) {
    const t0 = Date.now();
    gameLoads[game] = decodeAll(keys).then(() => { tapLog(`game sounds ${game}: ${keys.length} in ${Date.now() - t0} ms`); });
  }
  return gameLoads[game];
}
/** true once a game's own sounds are in memory */
export function gameSoundsReady(game: string): boolean {
  return (GAME_SOUNDS[game] ?? []).every((k) => !!buffers[k]);
}

/**
 * How many copies of one sound may sound at the same moment. Enough for a cascade of pops or a fast swipe; a 5th copy
 * stops the oldest, so a long chain never stacks into one loud noise. Ends are known from each sound's own length,
 * so nothing is asked of the engine to find out what is still playing.
 */
const MAX_SAME = 4;
const live: Partial<Record<SoundName, { src: AudioBufferSourceNode; end: number }[]>> = {};

/** plays a sound; vol (0..1) scales it, for things further away */
export function play(name: SoundName, vol = 1) {
  if (debugFlags().noSound) return;
  if (!prefs.sound || vol <= 0.02 || !ctx || !out) return;
  check();
  const buf = buffers[name];
  if (!buf) return; // still loading in the first moments after start
  try {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (vol < 0.98) {
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(g);
      g.connect(out);
    } else {
      src.connect(out);
    }
    const now = ctx.currentTime;
    let list = live[name];
    if (!list) { list = []; live[name] = list; }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].end <= now) list.splice(i, 1);
    if (list.length >= MAX_SAME) { const old = list.shift(); try { old?.src.stop(); } catch { /* already over */ } }
    src.start();
    list.push({ src, end: now + buf.duration });
  } catch {
    // a sound that fails never stops the game
  }
}

/**
 * Living sounds (a drone's hum, a fan, the spinning bars): a game sets each one's volume many times a second from how
 * near the thing is (0 = silent). One that is not set again for a moment stops by itself, so a paused, finished or
 * closed game never leaves a sound running. `at` = where in the loop to start (seconds), to match what is on screen.
 */
// `vol` is kept here so a frame's update touches the engine only when something really changes
const loops: Partial<Record<LoopName, { src: AudioBufferSourceNode | null; g: GainNode; seen: number; vol: number }>> = {};
let watch: ReturnType<typeof setInterval> | null = null;
function loopOff(name: LoopName) {
  const L = loops[name];
  if (!L || !L.src) return;
  try { L.src.stop(); } catch { /* already over */ }
  L.src = null;
}
export function loopVol(name: LoopName, vol: number, at?: number) {
  if (debugFlags().noSound) return;
  if (!prefs.sound || vol <= 0.02 || !ctx || !out) { loopOff(name); return; }
  const buf = buffers[`loop:${name}`];
  if (!buf) return;
  try {
    let L = loops[name];
    if (!L) { const g = ctx.createGain(); g.connect(out); L = { src: null, g, seen: 0, vol: -1 }; loops[name] = L; }
    L.seen = Date.now();
    const v = Math.min(1, vol);
    if (Math.abs(v - L.vol) > 0.03) { L.vol = v; L.g.gain.value = v; }
    if (!L.src) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(L.g);
      src.start(0, (at ?? 0) % buf.duration);
      L.src = src;
    }
    if (!watch) watch = setInterval(quietLoops, 200);
  } catch {
    // never stops the game
  }
}
function quietLoops() {
  const now = Date.now();
  let any = false;
  for (const name of Object.keys(loops) as LoopName[]) {
    const L = loops[name];
    if (!L || !L.src) continue;
    if (now - L.seen > 300) loopOff(name); else any = true;
  }
  if (!any && watch) { clearInterval(watch); watch = null; }
}
export function stopLoops() {
  for (const name of Object.keys(loops) as LoopName[]) loopOff(name);
}
/**
 * Keeping the one output alive (Dec 20: sound gone on Android for ~12 h, then back). The phone can stop the output
 * stream by itself: another app takes the audio, a call, a Bluetooth switch, the app woken in the background. Before,
 * nothing started it again until the app was closed and opened. Now the output is checked when the app comes to the
 * front, after an interruption or a route change, and (at most once a second) when a sound is asked for while it is
 * not running. A suspended output is resumed; a closed one is built again around the sounds already in memory
 * (decoded sounds don't belong to one output). Each stop and restart goes to the tap log.
 */
let wakeAt = 0;
function wake(why: string) {
  if (!ctx || AppState.currentState !== 'active' || debugFlags().noSound) return;
  wakeAt = Date.now();
  const st = ctx.state;
  if (st === 'running') return;
  tapLog(`sound ${st} (${why}): restarting`);
  if (Platform.OS === 'ios') AudioManager.setAudioSessionActivity(true).catch(() => {});
  if (st === 'closed') { rebuild(); return; }
  ctx.resume().then(() => {
    // a resume that doesn't take: build the output again
    setTimeout(() => { if (ctx && ctx.state !== 'running' && AppState.currentState === 'active') rebuild(); }, 600);
  }).catch(() => rebuild());
}
function rebuild() {
  tapLog('sound output rebuilt');
  stopLoops();
  for (const k of Object.keys(loops) as LoopName[]) delete loops[k];
  for (const k of Object.keys(live) as SoundName[]) delete live[k];
  const old = ctx;
  ctx = null;
  out = null;
  try { old?.close().catch(() => {}); } catch { /* already closed */ }
  try { engine(); } catch { /* no engine: silent */ }
}
/** a sound was asked for: if the output isn't running while the app is in front, wake it (at most once a second) */
function check() {
  if (ctx && ctx.state !== 'running' && Date.now() - wakeAt > 1000) wake('play');
}
// drop finder switch 'Sounds off': the output stops completely while it is on
onDebugFlags((f) => { if (f.noSound) { stopLoops(); ctx?.suspend().catch(() => {}); } else wake('debug'); });
// the output stream sleeps while the app is in the background, and wakes when the player comes back
AppState.addEventListener('change', (s) => {
  if (s !== 'active') { stopLoops(); ctx?.suspend().catch(() => {}); } else wake('front');
});
if (Platform.OS !== 'web') {
  try {
    AudioManager.addSystemEventListener('interruption', (e) => { if (e.type === 'ended') setTimeout(() => wake('interruption'), 300); else tapLog('sound interrupted'); });
    AudioManager.addSystemEventListener('routeChange', () => setTimeout(() => wake('route'), 300));
  } catch {
    // an older native side without these events: the checks above still run
  }
}

export type Buzz = 'light' | 'medium' | 'error' | 'success';
export function buzz(kind: Buzz) {
  if (!prefs.vibrate || Platform.OS === 'web') return;
  const run =
    kind === 'light' ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    : kind === 'medium' ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    : kind === 'error' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  run.catch(() => {});
}
