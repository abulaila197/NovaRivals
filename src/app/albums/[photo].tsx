import { Redirect, useLocalSearchParams } from 'expo-router';
import { PHOTO_BY_ID } from '@/features/albums/data';
import { PuzzleScreen } from '@/features/albums/PuzzleScreen';

export default function PhotoRoute() {
  const { photo, l } = useLocalSearchParams<{ photo: string; l?: string }>();
  const p = photo ? PHOTO_BY_ID[photo] : undefined;
  if (!p) return <Redirect href="/albums" />;
  return <PuzzleScreen key={p.id} photo={p} fromLayer={l === '1'} />;
}
