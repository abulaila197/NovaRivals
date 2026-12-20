import { interpolateColor } from 'react-native-reanimated';
import { FL, THEME_EVERY } from './tune';

/**
 * Sky Tower's themes (Yazan 2026-12-06): a new sky, wall and plank colour every THEME_EVERY floors, round and round.
 * Flat colours, no shine. The last 15 % of a theme's floors blend into the next one. Colours from the approved preview
 * (newapp/previews/round3-v1/themes.png); Aurora without its light bands.
 */
export type Deco = 'cloud' | 'stars' | 'glow';
export type Theme = { b1: string; b2: string; wall: string; wl: string; pl: string; po: string; num: string; deco: Deco; dc: string };
export const THEMES: Theme[] = [
  { b1: '#FCF1DE', b2: '#F5DDB9', wall: '#D49A68', wl: '#B47A48', pl: '#F4BC84', po: '#4A2A18', num: '#4A2A18', deco: 'cloud', dc: 'rgba(255,255,255,0.75)' },
  { b1: '#FFD3A8', b2: '#F39C8C', wall: '#B9705C', wl: '#97543F', pl: '#FFE6BC', po: '#5A2A1E', num: '#5A2A1E', deco: 'cloud', dc: 'rgba(255,236,220,0.7)' },
  { b1: '#2D3D70', b2: '#161D3B', wall: '#3E4B7C', wl: '#2A3563', pl: '#A9BDF0', po: '#10162E', num: '#FFFFFF', deco: 'stars', dc: '#FFFFFF' },
  { b1: '#24123E', b2: '#40205F', wall: '#4D3B72', wl: '#352657', pl: '#7FE3D2', po: '#160B26', num: '#FFFFFF', deco: 'stars', dc: '#FFFFFF' }, // Dec 20 (Yazan): stars only, no planets
  { b1: '#0F3A4A', b2: '#1E6C68', wall: '#6AB4C2', wl: '#4C93A2', pl: '#EAFBFF', po: '#0B2A33', num: '#FFFFFF', deco: 'glow', dc: '#9CF5C8' },
];
const N = THEMES.length;
type Key = Exclude<keyof Theme, 'deco'>;
const COLS: Record<Key, string[]> = Object.fromEntries((['b1', 'b2', 'wall', 'wl', 'pl', 'po', 'num', 'dc'] as Key[]).map((k) => [k, THEMES.map((t) => t[k])])) as Record<Key, string[]>;

/** theme position at camera bottom `cam` (world units): index + blend toward the next one */
export function themeAt(cam: number) {
  'worklet';
  const f = Math.max(0, cam / FL + 5) / THEME_EVERY;
  const i = Math.floor(f);
  const fr = f - i;
  return { i: i % N, j: (i + 1) % N, k: fr > 0.85 ? (fr - 0.85) / 0.15 : 0 };
}
/** one theme colour at camera bottom `cam`, blended on the UI thread */
export function themeColor(cam: number, key: Key) {
  'worklet';
  const { i, j, k } = themeAt(cam);
  const c = COLS[key];
  return k > 0 ? (interpolateColor(k, [0, 1], [c[i], c[j]]) as string) : c[i];
}
/** how much of theme n shows at camera bottom `cam` (0..1) */
export function themeShare(cam: number, n: number) {
  'worklet';
  const { i, j, k } = themeAt(cam);
  return (i === n ? 1 - k : 0) + (j === n ? k : 0);
}
