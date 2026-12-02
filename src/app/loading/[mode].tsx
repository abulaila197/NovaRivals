import { Redirect, useLocalSearchParams } from 'expo-router';

import { isModeKey, ModeLoading } from '@/features/loading/ModeLoading';

export default function Screen() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  if (!isModeKey(mode)) return <Redirect href="/" />;
  return <ModeLoading mode={mode} />;
}
