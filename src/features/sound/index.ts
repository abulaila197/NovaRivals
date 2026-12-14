import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { AppState, Platform } from 'react-native';
import { LENGTH_MS } from './lengths';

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
  skyBoing: require('../../../assets/sounds/fx/skyBoing.wav'),
  skyRing: require('../../../assets/sounds/fx/skyRing.wav'),
  themeChime: require('../../../assets/sounds/fx/themeChime.wav'),
  milestone: require('../../../assets/sounds/fx/milestone.wav'),
  jetPuff: require('../../../assets/sounds/fx/jetPuff.wav'),
  jetPass: require('../../../assets/sounds/fx/jetPass.wav'),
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
  fogClear: require('../../../assets/sounds/fx/fogClear.wav'),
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
 * Sounds that can come again while they still play (pops in a cascade, cuts in one swipe, quick taps) get VOICES players,
 * all made ahead with the rest (warmSounds), so a quick second one starts at once on its own player instead of cutting
 * the first off. Every other sound has one player. Nothing is made in the middle of a game (Yazan 2026-12-14: a player
 * made on the spot loads its file first, so it played late or not at all, and the making held up the game).
 */
const VOICES = 3;
const FAST: SoundName[] = [
  'slice', 'msIce', 'msIron', 'msGold', 'msFire',
  'crPop0', 'crPop1', 'crPop2', 'crPop3', 'crPop4', 'crPop5', 'crLine', 'crBomb', 'matchPop',
  'skyPop', 'skyBoing', 'jetPuff', 'tap', 'place',
];
/**
 * Every player made with no status updates (Yazan 2026-12-14: worst frame went from 33 to 50 ms after all sounds were
 * readied ahead). On Android each expo-audio player runs a timer on the MAIN thread (the one that draws the games)
 * every updateInterval (500 ms by default) and sends a status message while it plays; with every sound readied that was
 * many timers waking the drawing thread. Nothing here reads status, so the timer is set to once an hour, and a voice is
 * taken as free once its sound's real length (lengths.ts) has passed since it started.
 */
const lengthOf = (name: SoundName) => (LENGTH_MS[name] ?? 1000) + 40;
const make = (src: number) => createAudioPlayer(src, { updateInterval: 3_600_000 });
type Pool = { ps: AudioPlayer[]; at: number[] };
const pools: Partial<Record<SoundName, Pool>> = {};
let modeSet = false;
function audioMode() {
  if (!modeSet) { modeSet = true; setAudioModeAsync({ playsInSilentMode: false }).catch(() => {}); }
}
/**
 * Every sound's first voice and the living loops are made ahead (Yazan 2026-12-14: no work in the middle of a run).
 * Making a player reads and readies its file; done the first time a sound played, that cost landed in the middle of
 * play (first spring, first drone). Now they are made a few at a time, a moment after the app is up, on idle frames.
 */
let warmed = false;
export function warmSounds() {
  if (warmed) return;
  warmed = true;
  const names = Object.keys(SOURCES) as SoundName[];
  const loopNames = Object.keys(LOOPS) as LoopName[];
  // the extra voices of the quick sounds, one round at a time (all second voices, then all third)
  const extra: SoundName[] = [];
  for (let v = 1; v < VOICES; v++) extra.push(...FAST);
  let i = 0;
  let x = 0;
  const step = () => {
    try {
      for (let n = 0; n < 4 && i < names.length; n++, i++) {
        const name = names[i];
        if (!pools[name]) pools[name] = { ps: [make(SOURCES[name])], at: [0] };
      }
      if (i >= names.length && x < extra.length) {
        for (let n = 0; n < 4 && x < extra.length; n++, x++) { const pool = pools[extra[x]]; if (pool && pool.ps.length < VOICES) { pool.ps.push(make(SOURCES[extra[x]])); pool.at.push(0); } }
        setTimeout(step, 60);
        return;
      }
      if (i >= names.length) {
        for (const l of loopNames) if (!loops[l]) { const p = make(LOOPS[l]); p.loop = true; loops[l] = { p, seen: 0, on: false, vol: -1 }; }
        return;
      }
    } catch {
      return;
    }
    setTimeout(step, 60);
  };
  setTimeout(step, 0);
}

/** plays a sound; vol (0..1) scales it, for things further away */
export function play(name: SoundName, vol = 1) {
  if (!prefs.sound || vol <= 0.02) return;
  try {
    audioMode();
    let pool = pools[name];
    if (!pool) { pool = { ps: [], at: [] }; pools[name] = pool; }
    // the voice is picked from what this side knows (when each one started, how long its sound is), never by asking the
    // player if it is still playing: on Android that question waits for the drawing thread. A voice whose sound has
    // ended is reused; else the one that started first starts again. A quick sound gets its other voices made here only
    // if it plays before warmSounds made them.
    const now = Date.now();
    const len = lengthOf(name);
    let i = pool.at.findIndex((t) => now - t > len);
    if (i < 0 && pool.ps.length < (FAST.includes(name) ? VOICES : 1)) { pool.ps.push(make(SOURCES[name])); pool.at.push(0); i = pool.ps.length - 1; }
    if (i < 0) { i = 0; for (let j = 1; j < pool.at.length; j++) if (pool.at[j] < pool.at[i]) i = j; }
    const p = pool.ps[i];
    pool.at[i] = now;
    p.volume = 0.8 * Math.min(1, vol);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // a sound that fails never stops the game
  }
}

/**
 * Living sounds (a drone's hum, a fan, the spinning bars): a game sets each one's volume many times a second from how
 * near the thing is (0 = silent). One that is not set again for a moment stops by itself, so a paused, finished or
 * closed game never leaves a sound running. `at` = where in the loop to start (seconds), to match what is on screen.
 */
// `on` and `vol` are kept here so a frame's update asks nothing of the player unless something really changes
const loops: Partial<Record<LoopName, { p: AudioPlayer; seen: number; on: boolean; vol: number }>> = {};
let watch: ReturnType<typeof setInterval> | null = null;
export function loopVol(name: LoopName, vol: number, at?: number) {
  const now = Date.now();
  const L = loops[name];
  if (!prefs.sound || vol <= 0.02) { if (L && L.on) { L.on = false; L.p.pause(); } return; }
  try {
    audioMode();
    let l = L;
    if (!l) { const p = make(LOOPS[name]); p.loop = true; l = { p, seen: now, on: false, vol: -1 }; loops[name] = l; }
    l.seen = now;
    const v = 0.8 * Math.min(1, vol);
    if (Math.abs(v - l.vol) > 0.03) { l.vol = v; l.p.volume = v; }
    if (!l.on) { l.on = true; l.p.seekTo(at ?? 0).catch(() => {}); l.p.play(); }
    if (!watch) watch = setInterval(quietLoops, 200);
  } catch {
    // never stops the game
  }
}
function quietLoops() {
  const now = Date.now();
  let any = false;
  for (const l of Object.values(loops)) {
    if (!l || !l.on) continue;
    if (now - l.seen > 300) { l.on = false; l.p.pause(); } else any = true;
  }
  if (!any && watch) { clearInterval(watch); watch = null; }
}
export function stopLoops() {
  for (const l of Object.values(loops)) if (l && l.on) { l.on = false; l.p.pause(); }
}
AppState.addEventListener('change', (s) => { if (s !== 'active') stopLoops(); });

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
