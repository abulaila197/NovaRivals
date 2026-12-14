import { play } from '@/features/sound';
import { useRef, useState } from 'react';

import { Text } from '@/components/AppText';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useI18n } from '@/i18n';
import type { Lang } from '@/i18n/strings';

/**
 * Play comments ("Sweet!", "حلو!") for every game (Yazan 2026-12-03).
 * Each game has its own words in three steps (small, bigger, biggest). English and Arabic are written
 * separately: the Arabic lines are their own Egyptian words, never a translation of the English ones.
 */
export type CheerGame = 'moon' | 'star' | 'fuel' | 'slash' | 'crystal' | 'sky' | 'pipe' | 'route';
type Pool = [string[], string[], string[]];

const POOLS: Record<Lang, Record<CheerGame, Pool>> = {
  en: {
    moon: [['Nice!', 'Good spot!', 'Cozy!'], ['Smart camping!', 'Great!', 'On a roll!'], ['Camp master!', 'Brilliant!', 'Unstoppable!']],
    star: [['Linked!', 'Nice line!', 'Smooth!'], ['Starry!', 'Great links!', 'Shining!'], ['Superstar!', 'Galaxy brain!', 'Dazzling!']],
    fuel: [['Topped off!', 'Nice pour!', 'Full!'], ['Fueled!', 'Great pour!', 'Ready to fly!'], ['Liftoff!', 'Rocket ready!', 'Full throttle!']],
    slash: [['Slice!', 'Clean cut!', 'Nice!'], ['Smashing!', 'Sharp!', 'Great slash!'], ['Meteor storm!', 'Blade master!', 'Epic!']],
    crystal: [['Sweet!', 'Shiny!', 'Nice match!'], ['Great!', 'Sparkling!', 'Chain!'], ['Amazing!', 'Crystal crush!', 'Jackpot!']],
    sky: [['Hop!', 'Nice jump!', 'Up!'], ['Sky high!', 'Bouncy!', 'Great climb!'], ['To the stars!', 'Unreal!', 'Rocket legs!']],
    pipe: [['Click!', 'Connected!', 'Nice turn!'], ['Charged!', 'Buzzing!', 'Live wire!'], ['Full power!', 'Lights on!', 'Electric!']],
    route: [['Found you!', 'Next!', 'Nice path!'], ["Crew's coming!", 'Great route!', 'Smooth road!'], ['Whole crew!', 'Pathfinder!', 'Brilliant!']],
  },
  ar: {
    moon: [['حلو!', 'مكانها صح!', 'تمام كده!'], ['دماغ عالية!', 'ماشي زي الفل!', 'جامد!'], ['معلّم المخيم!', 'إيه الحلاوة دي!', 'مفيش زيك!']],
    star: [['اتوصلت!', 'خط حلو!', 'ناعمة!'], ['منوّر!', 'شغل نضيف!', 'بتلمع!'], ['نجم النجوم!', 'دماغ فضائية!', 'يا سلام!']],
    fuel: [['اتملت!', 'صبّة حلوة!', 'فل!'], ['البنزين تمام!', 'عاش!', 'جاهز يطير!'], ['انطلاق!', 'الصاروخ مولّع!', 'على آخره!']],
    slash: [['قطعة!', 'ضربة نضيفة!', 'حلو!'], ['مفيش رحمة!', 'حادة!', 'ضربة جامدة!'], ['عاصفة نيازك!', 'سيد السيف!', 'أسطوري!']],
    crystal: [['حلو!', 'بتلمع!', 'لقطة!'], ['جامد!', 'سلسلة!', 'ولّعت!'], ['تحفة!', 'كنز!', 'إيه ده كله!']],
    sky: [['نطّة!', 'نطّة حلوة!', 'لفوق!'], ['في السما!', 'سوستة!', 'طالع طالع!'], ['وصلت النجوم!', 'مش طبيعي!', 'رجلين صاروخ!']],
    pipe: [['اتركّبت!', 'وصلت!', 'لفّة حلوة!'], ['الكهربا جات!', 'مشحونة!', 'شغّالة!'], ['طاقة كاملة!', 'نوّرت!', 'كهربا يا جدع!']],
    route: [['لقيتك!', 'اللي بعده!', 'طريق حلو!'], ['الطاقم جاي!', 'ماشي صح!', 'سكة سالكة!'], ['الطاقم كله!', 'دليل الطريق!', 'عبقري!']],
  },
};

/** good moves in a row (no mistake between) that bring each step's comment */
const STEPS: Record<CheerGame, [number, number, number]> = {
  moon: [3, 6, 10], star: [2, 4, 7], fuel: [2, 4, 6], pipe: [3, 6, 10], route: [2, 4, 7],
  // these three cheer from their own combos (big() below), not from a run of moves
  slash: [99, 99, 99], crystal: [99, 99, 99], sky: [99, 99, 99],
};
/** two comments never come closer than this */
const GAP_MS = 1800;
const SHOW_MS = 900;

export type Cheer = { id: number; text: string; tier: 0 | 1 | 2 };

export function useCheer(game: CheerGame) {
  const { lang } = useI18n();
  const [cheer, setCheer] = useState<Cheer | null>(null);
  const run = useRef(0);
  const lastAt = useRef(0);
  const last = useRef('');

  const say = (tier: 0 | 1 | 2) => {
    const now = Date.now();
    if (now - lastAt.current < GAP_MS) return;
    lastAt.current = now;
    const pool = POOLS[lang][game][tier].filter((w) => w !== last.current);
    const text = pool[Math.floor(Math.random() * pool.length)];
    last.current = text;
    const id = now + Math.random();
    setCheer({ id, text, tier });
    setTimeout(() => setCheer((x) => (x && x.id === id ? null : x)), SHOW_MS);
  };

  // screenshot / video builds only: the driver can show a comment
  if (process.env.EXPO_PUBLIC_SHOTS === '1') (globalThis as { __nrCheer?: unknown }).__nrCheer = say;
  return {
    cheer,
    /** a good move (n of them at once): a run of them brings a comment */
    good: (n = 1) => {
      const was = run.current;
      run.current += n;
      // a run of good moves climbs in pitch (Yazan 2026-12-14 sounds)
      play(`streak${Math.min(5, run.current - 1) as 0 | 1 | 2 | 3 | 4 | 5}`, 0.6);
      const [a, b, c] = STEPS[game];
      const now = run.current;
      if (was < c && now >= c) say(2);
      else if (was < b && now >= b) say(1);
      else if (was < a && now >= a) say(0);
      else if (now > c && Math.floor((now - c) / 5) > Math.floor((was - c) / 5)) say(2);
    },
    /** a mistake ends the run */
    bad: () => { if (run.current >= 2) play('streakReset', 0.6); run.current = 0; },
    /** a combo the game measures itself */
    big: (tier: 0 | 1 | 2) => say(tier),
    reset: () => { run.current = 0; },
  };
}

/** the comment over the board, in Crystal Rush's original look (Yazan 2026-12-03): one size, gold, soft brown shadow */
export function CheerPop({ cheer, k, top }: { cheer: Cheer | null; k: number; top: number }) {
  const { titleFont } = useI18n();
  if (!cheer) return null;
  return (
    <Animated.View key={cheer.id} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', zIndex: 9, top, left: 0, right: 0, alignItems: 'center' }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: titleFont, fontSize: 34 * k, lineHeight: 48 * k, color: '#FFD23F', textShadowColor: 'rgba(58,30,16,0.8)', textShadowOffset: { width: 0, height: 2 * k }, textShadowRadius: 5 * k }}>{cheer.text}</Text>
    </Animated.View>
  );
}
