import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { GAME_LIST } from '@/features/games/registry';

// one game's card art at 3x on a clear page, padded for its shadow (baked to a picture by tools/card-art/bake.js)
export default function ZzArt() {
  const { g } = useLocalSearchParams<{ g: string }>();
  const game = GAME_LIST.find((x) => x.id === g) ?? GAME_LIST[0];
  const Art = game.CardArt;
  const S = 570, P = 0.15 * S;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: S + 2 * P, height: S + 2 * P, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' }}>
      <View nativeID="art" style={{ width: S, height: S, alignItems: 'center', justifyContent: 'center' }}><Art k={3} size={S} /></View>
    </View>
  );
}
