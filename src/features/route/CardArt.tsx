import { useMemo } from 'react';
import { View } from 'react-native';
import { Board } from './Board';
import { levelOf } from './levels';
import { reachedOf } from './model';

/** A tiny Crew Route board with the line part drawn (Zenith first) as the game's card art. */
const ROUTE = { n: 4, path: [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12], stops: [0, 5, 10, 15], walls: [] as [number, number][], oneway: [] as number[] };
const noop = () => {};

export function RouteCardArt({ k, size }: { k: number; size: number }) {
  const level = useMemo(() => {
    const lv = levelOf(ROUTE, 1, 1, 'zenith');
    return { ...lv, faces: ['zenith', 'bibo', 'kit', 'argo'] as typeof lv.faces };
  }, []);
  const line = ROUTE.path.slice(0, 11);
  return (
    <View pointerEvents="none" style={{ transform: [{ rotate: '-4deg' }] }}>
      <Board k={k * 0.7} size={size} rules={level.rules} faces={level.faces} line={line} reached={reachedOf(level.rules, line)} marks={{}} locked onDown={noop} onMove={noop} onUp={noop} />
    </View>
  );
}
