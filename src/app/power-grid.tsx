import { FreePlayGame } from '@/features/games/FreePlayGame';
import { POWER_GRID } from '@/features/pipe/game';

export default function Screen() {
  return <FreePlayGame game={POWER_GRID} />;
}
