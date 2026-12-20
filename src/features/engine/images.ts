import { loadData, Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

/**
 * Pictures for the Skia game engine (Yazan 2026-12-07: smooth games). Each picture is read and decoded ONCE and kept
 * while something uses it, so a game, a cut-in or an effect never decodes a picture while it plays.
 * Memory (Dec 20 plan, tier 3): every user (useSkImages, the game loading page) holds the pictures it uses; when the
 * last one lets go (you left the game) they are dropped a little later (KEEP_MS, so Play again or a quick return
 * stays instant) and the phone frees them.
 */
const cache = new Map<number, Promise<SkImage | null>>();
const done = new Map<number, SkImage>();
const users = new Map<number, number>();
const KEEP_MS = 20000;

export function loadImage(src: number): Promise<SkImage | null> {
  let p = cache.get(src);
  if (!p) {
    p = loadData(src, (d) => Skia.Image.MakeImageFromEncoded(d)).catch(() => null);
    // a picture that failed is tried again next time instead of staying missing for the whole run
    p.then((img) => { if (img) done.set(src, img); else cache.delete(src); });
    cache.set(src, p);
  }
  return p;
}

/** true when every picture is already decoded in memory (nothing to wait for) */
export const readyNow = (srcs: number[]) => srcs.every((s) => done.has(s));

/** holds pictures while a screen uses them; returns the matching let-go */
export function hold(srcs: number[]) {
  for (const s of srcs) users.set(s, (users.get(s) ?? 0) + 1);
  return () => {
    for (const s of srcs) users.set(s, (users.get(s) ?? 1) - 1);
    setTimeout(() => {
      for (const s of srcs) if ((users.get(s) ?? 0) <= 0) { users.delete(s); cache.delete(s); done.delete(s); }
    }, KEEP_MS);
  };
}

/** what the engine keeps decoded now (Admin memory line): pictures and their size in memory (4 bytes a pixel) */
export function imageStats() {
  let bytes = 0;
  done.forEach((img) => { bytes += img.width() * img.height() * 4; });
  return { count: done.size, mb: bytes / (1024 * 1024) };
}

/** loads a set of pictures, telling how many are in (0..1) as each one arrives */
export async function loadImages<K extends string>(map: Record<K, number>, onProgress?: (v: number) => void): Promise<Record<K, SkImage>> {
  const keys = Object.keys(map) as K[];
  let n = 0;
  const imgs = await Promise.all(keys.map((k) => loadImage(map[k]).then((img) => { n++; onProgress?.(n / Math.max(1, keys.length)); return img; })));
  const out = {} as Record<K, SkImage>;
  keys.forEach((k, i) => { if (imgs[i]) out[k] = imgs[i]!; });
  return out;
}

/** the set straight from memory when every picture is in (no empty first frame), else null */
function fromMemory<K extends string>(map: Record<K, number>): Record<K, SkImage> | null {
  const keys = Object.keys(map) as K[];
  if (!keys.every((k) => done.has(map[k]))) return null;
  const out = {} as Record<K, SkImage>;
  for (const k of keys) out[k] = done.get(map[k])!;
  return out;
}

export function useSkImages<K extends string>(map: Record<K, number>, deps: unknown[] = []): Record<K, SkImage> | null {
  const [imgs, setImgs] = useState<Record<K, SkImage> | null>(() => fromMemory(map));
  useEffect(() => {
    let live = true;
    const free = hold(Object.values(map) as number[]);
    const now = fromMemory(map);
    if (now) setImgs(now);
    else loadImages(map).then((m) => { if (live) setImgs(m); });
    return () => { live = false; free(); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return imgs;
}
