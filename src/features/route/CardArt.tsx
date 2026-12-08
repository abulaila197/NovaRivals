import { useMemo } from 'react';
import { View } from 'react-native';
import { Board } from './Board';
import { levelOf } from './levels';
import { reachedOf } from './model';

/** A 5 x 5 Crew Route board with walls, full-colour stops and the line part drawn (Zenith first) as the game's card art
 * (Yazan 2026-12-06, card A: no order row). */
const ROUTE = {
  n: 5,
  path: [0, 1, 2, 3, 4, 9, 8, 7, 6, 5, 10, 11, 12, 13, 14, 19, 18, 17, 16, 15, 20, 21, 22, 23, 24],
  stops: [0, 6, 12, 18, 24],
  walls: [[1, 2], [17, 0], [21, 0]] as [number, number][],
  oneway: [] as number[],
};
const noop = () => {};

export function RouteCardArt({ k, size }: { k: number; size: number }) {
  const level = useMemo(() => {
    const lv = levelOf(ROUTE, 1, 1, 'zenith');
    return { ...lv, faces: ['zenith', 'bibo', 'kit', 'argo', 'halo'] as typeof lv.faces };
  }, []);
  const line = ROUTE.path.slice(0, 15);
  return (
    <View pointerEvents="none" style={{ transform: [{ rotate: '-4deg' }] }}>
      <Board k={k * 0.7} size={size} rules={level.rules} faces={level.faces} line={line} reached={reachedOf(level.rules, line)} marks={{}} locked still onDown={noop} onMove={noop} onUp={noop} />
    </View>
  );
}
