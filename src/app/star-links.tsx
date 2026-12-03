import { FreePlayGame } from '@/features/games/FreePlayGame';
import { STAR_LINKS } from '@/features/star/game';

export default function Screen() {
  return <FreePlayGame game={STAR_LINKS} />;
}
