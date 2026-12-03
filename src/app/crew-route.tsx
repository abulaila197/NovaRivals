import { FreePlayGame } from '@/features/games/FreePlayGame';
import { CREW_ROUTE } from '@/features/route/game';

export default function Screen() {
  return <FreePlayGame game={CREW_ROUTE} />;
}
