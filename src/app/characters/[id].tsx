import { useLocalSearchParams } from 'expo-router';
import { CharacterDetail } from '@/features/characters/CharacterDetail';
import { CHAR_BY_ID, type CharId } from '@/features/characters/data';

export default function CharacterPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cid = (id && id in CHAR_BY_ID ? id : 'bibo') as CharId;
  return <CharacterDetail id={cid} />;
}
