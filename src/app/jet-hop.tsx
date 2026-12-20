import { JetFreePlay } from '@/features/jet/FreeRun';

import { GameGuard } from '@/features/game/GameGuard';

export default function Screen() {
  return <GameGuard game="jet-hop" load><JetFreePlay /></GameGuard>;
}
