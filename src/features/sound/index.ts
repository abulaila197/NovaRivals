import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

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
};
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

// one player per sound, made on first use
const players: Partial<Record<SoundName, AudioPlayer>> = {};
let modeSet = false;
export function play(name: SoundName) {
  if (!prefs.sound) return;
  try {
    if (!modeSet) { modeSet = true; setAudioModeAsync({ playsInSilentMode: false }).catch(() => {}); }
    let p = players[name];
    if (!p) { p = createAudioPlayer(SOURCES[name]); p.volume = 0.8; players[name] = p; }
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // a sound that fails never stops the game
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
