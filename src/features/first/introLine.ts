import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The League / Tournament line (strings introLine) is said once, by the rival who cuts in on the player's very first
 * level 1, in whichever game that is, with that game's own character (Yazan 2026-12-20). Every later level-1 cut-in
 * says the game's own line. Before, only Moon Camp level 1 said it, and it also handed out Bibo.
 *
 * Saved as 'due' or 'seen'. First run of this version: a player whose first game was already done (the old Moon Camp
 * level 1, which said this line) counts as 'seen'; everyone else is 'due'.
 */
const KEY = 'nr.introLine.v1';
const PLAYER_KEY = 'nr.player.v1';
let state: 'due' | 'seen' | null = null;

AsyncStorage.getItem(KEY)
  .then(async (v) => {
    if (v === 'due' || v === 'seen') { state = v; return; }
    const p = await AsyncStorage.getItem(PLAYER_KEY);
    state = p && (JSON.parse(p) as { firstGame?: boolean }).firstGame ? 'seen' : 'due';
    AsyncStorage.setItem(KEY, state).catch(() => {});
  })
  .catch(() => { state = 'seen'; });

/** true once, for the first level-1 cut-in ever: takes the line (marks it said) */
export function takeIntroLine(): boolean {
  if (state !== 'due') return false;
  state = 'seen';
  AsyncStorage.setItem(KEY, 'seen').catch(() => {});
  return true;
}
