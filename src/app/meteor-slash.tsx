import { SlashFreePlay } from '@/features/slash/FreeRun';

import { GameGuard } from '@/features/game/GameGuard';

export default function Screen() {
  return <GameGuard game="meteor-slash" load><SlashFreePlay /></GameGuard>;
}
