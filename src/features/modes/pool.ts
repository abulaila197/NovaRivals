import { getLevel, LEVEL_COUNT, type Level } from '@/features/moon/levels';

/** Boards for rival games: picked from the 500 by size, with fresh colours/faces (index beyond 500 = a turned copy). */
const bySize: Record<number, number[]> = {};
for (let i = 0; i < LEVEL_COUNT; i++) {
  const n = getLevel(i).n;
  (bySize[n] ??= []).push(i);
}

export function boardOfSize(n: number, salt: number): Level {
  const list = bySize[n] ?? bySize[7];
  const i = list[Math.abs(Math.floor(salt * 7919 + Date.now() / 1000)) % list.length];
  // a turned + recoloured copy so it does not look like the free-play board
  const lv = getLevel(i + LEVEL_COUNT * (1 + (Math.abs(Math.floor(salt)) % 7)));
  return lv;
}

/** The boards of one match: one per round, at the tier's sizes. */
export function matchBoards(sizes: readonly number[], salt: number): Level[] {
  return sizes.map((n, i) => boardOfSize(n, salt * 10 + i + Math.random() * 1000));
}
