import { useMemo } from 'react';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { usePlayer } from '@/features/characters/store';
import type { Rival } from '@/features/rivals/rival';

/** The player's side in rival games: their main character in its saved skin and weapon, under the name they gave it. */
export function useYou(): Rival {
  const { player, charState } = usePlayer();
  const id: CharId = player.main && player.main in CHAR_BY_ID ? player.main : 'bibo';
  const st = charState(id);
  return useMemo(() => {
    const c = CHAR_BY_ID[id];
    const name = st.name ? { en: st.name, ar: st.name } : c.name;
    return { char: id, name, skin: st.skin, weapon: st.weapon };
  }, [id, st.name, st.skin, st.weapon]); // eslint-disable-line react-hooks/exhaustive-deps
}
