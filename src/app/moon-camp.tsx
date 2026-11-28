import { FreePlayGame } from '@/features/games/FreePlayGame';
import { MOON_CAMP } from '@/features/moon/game';

export default function Screen() {
  return <FreePlayGame game={MOON_CAMP} />;
}
