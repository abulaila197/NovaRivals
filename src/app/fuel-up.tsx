import { FUEL_UP } from '@/features/fuel/game';
import { FreePlayGame } from '@/features/games/FreePlayGame';

export default function Screen() {
  return <FreePlayGame game={FUEL_UP} />;
}
