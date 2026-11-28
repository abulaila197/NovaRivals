import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/** Where the player is in Moon Camp free play (0-based level index; grows forever). */
const KEY = 'nr.moon.v1';
export function useMoonProgress() {
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setLevel(v ? (JSON.parse(v) as { level: number }).level : 0))
      .catch(() => setLevel(0));
  }, []);
  const advance = useCallback(() => {
    setLevel((l) => {
      const n = (l ?? 0) + 1;
      AsyncStorage.setItem(KEY, JSON.stringify({ level: n })).catch(() => {});
      return n;
    });
  }, []);
  return { level, advance };
}
