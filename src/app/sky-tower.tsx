import { SkyFreePlay } from '@/features/sky/FreeRun';

import { GameGuard } from '@/features/game/GameGuard';

export default function Screen() {
  return <GameGuard game="sky-tower" load><SkyFreePlay /></GameGuard>;
}
