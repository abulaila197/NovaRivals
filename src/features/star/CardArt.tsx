import { useMemo } from 'react';
import { View } from 'react-native';
import { Board } from './Board';
import { parseLevel } from './levels';

/** A tiny solved Star Links board (the tutorial's) as the game's card art. */
const ART = 'aaaabeeebbbbbbcddddcdcccc';
const noop = () => {};

export function StarCardArt({ k, size }: { k: number; size: number }) {
  const level = useMemo(() => parseLevel(ART, 1, 777, 0, ['bibo', 'bloop', 'pixel', 'kit', 'linky']), []);
  return (
    <View pointerEvents="none" style={{ transform: [{ rotate: '-4deg' }] }}>
      <Board k={k * 0.7} size={size} level={level} paths={level.paths} head={null} pulseEmpty={false} locked onDown={noop} onMove={noop} onUp={noop} />
    </View>
  );
}
