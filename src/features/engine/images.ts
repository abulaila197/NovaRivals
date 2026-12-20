import { loadData, Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

/**
 * Pictures for the Skia game engine (Yazan 2026-12-07: smooth games). Each picture is read and decoded ONCE per app
 * run and kept, so a game, a cut-in or an effect never decodes a picture while it plays.
 */
const cache = new Map<number, Promise<SkImage | null>>();

export function loadImage(src: number): Promise<SkImage | null> {
  let p = cache.get(src);
  if (!p) {
    p = loadData(src, (d) => Skia.Image.MakeImageFromEncoded(d)).catch(() => null);
    // a picture that failed is tried again next time instead of staying missing for the whole run
    p.then((img) => { if (!img) cache.delete(src); });
    cache.set(src, p);
  }
  return p;
}

/** loads a set of pictures; null until every one is ready */
export async function loadImages<K extends string>(map: Record<K, number>): Promise<Record<K, SkImage>> {
  const keys = Object.keys(map) as K[];
  const imgs = await Promise.all(keys.map((k) => loadImage(map[k])));
  const out = {} as Record<K, SkImage>;
  keys.forEach((k, i) => { if (imgs[i]) out[k] = imgs[i]!; });
  return out;
}

export function useSkImages<K extends string>(map: Record<K, number>, deps: unknown[] = []): Record<K, SkImage> | null {
  const [imgs, setImgs] = useState<Record<K, SkImage> | null>(null);
  useEffect(() => {
    let live = true;
    loadImages(map).then((m) => { if (live) setImgs(m); });
    return () => { live = false; };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return imgs;
}
