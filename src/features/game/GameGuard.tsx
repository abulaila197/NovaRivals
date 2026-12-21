import AsyncStorage from '@react-native-async-storage/async-storage';
import { Component, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { leaveToGames } from './ui';
import { holdGameRate } from '@/lib/frameRate';
import { reportError } from '@/lib/crash';
import { GameLoad } from '@/features/loading/GameLoad';
import { loadGameSounds } from '@/features/sound';

/** while a game is on screen, Android holds one steady refresh rate (lib/frameRate) */
function SteadyRate() {
  useEffect(() => holdGameRate(), []);
  return null;
}

/**
 * A safety net around one game (Yazan 2026-12-13: two crashes between levels). If a board hits an error while it
 * draws, only that game stops: a small card offers to play the board again or go back to the games, and the rest of
 * the app (your Sparks, progress, the header) carries on. The error is kept on the phone (nr.lastError.v1) so Admin
 * can show what happened. The words are in both languages, with plain colours, so the card works whatever failed.
 */
export const LAST_ERROR_KEY = 'nr.lastError.v1';
/** load: open behind the game loading page when its pictures are not in memory (Free play only: in a match the rival's
 * clock must not run while the page is up, and the VS intro gives the pictures time anyway) */
type Props = { game: string; load?: boolean; children: ReactNode };
type State = { error: Error | null; n: number };

export class GameGuard extends Component<Props, State> {
  state: State = { error: null, n: 0 };
  constructor(props: Props) {
    super(props);
    // the game's own sounds are read while it opens (under its loading page / the match's VS intro)
    loadGameSounds(props.game);
  }
  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }
  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    const note = { game: this.props.game, at: new Date().toISOString(), msg: `${error.name}: ${error.message}`, stack: `${error.stack ?? ''}\n${info.componentStack ?? ''}`.slice(0, 4000) };
    AsyncStorage.setItem(LAST_ERROR_KEY, JSON.stringify(note)).catch(() => {});
    reportError(error, `game:${this.props.game}`);
  }
  render() {
    const { error, n } = this.state;
    // a new key after "Play again" starts the board from scratch
    if (!error) return <View key={n} pointerEvents="box-none" style={StyleSheet.absoluteFill}><SteadyRate />{this.props.load ? <GameLoad game={this.props.game}>{this.props.children}</GameLoad> : this.props.children}</View>;
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: '#F3E5CC', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <View style={{ width: '100%', maxWidth: 360, backgroundColor: '#FFF8EC', borderRadius: 22, padding: 20, gap: 12 }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: '#3A1E10', textAlign: 'center' }}>This board hit a problem</Text>
          <Text style={{ fontSize: 16, color: '#6B4A36', textAlign: 'center' }}>اللعبة وقفت فجأة، جرب تاني</Text>
          <Pressable onPress={() => this.setState({ error: null, n: n + 1 })} style={{ backgroundColor: '#6BBF59', borderRadius: 14, paddingVertical: 12, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#FFFFFF' }}>Play again · العب تاني</Text>
          </Pressable>
          <Pressable onPress={leaveToGames} style={{ backgroundColor: '#EADBC2', borderRadius: 14, paddingVertical: 12, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#3A1E10' }}>Back to games · ارجع للألعاب</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}
