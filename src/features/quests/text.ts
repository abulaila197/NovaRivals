import { GAMES } from '@/features/games/registry';
import type { Tier } from '@/features/modes/tiers';
import type { Lang, StringKey } from '@/i18n/strings';
import type { Mission } from './data';

/**
 * Mission lines. English and Arabic are written separately (Yazan's rule: Arabic is never a translation of the
 * English), each in its own natural wording.
 */
const TIER_EN: Record<Tier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond', crown: 'Crown' };
const TIER_AR: Record<Tier, string> = { bronze: 'البرونزي', silver: 'الفضي', gold: 'الذهبي', platinum: 'البلاتيني', diamond: 'الماسي', crown: 'التاج' };

export function missionText(m: Mission, lang: Lang, t: (k: StringKey) => string) {
  const g = m.game ? t(GAMES[m.game].label) : '';
  const n = m.n;
  if (lang === 'ar') {
    const inG = g ? ` في ${g}` : '';
    const tier = m.tier ? ` (${TIER_AR[m.tier]} أو أعلى)` : '';
    const many = (one: string, few: string) => (n === 1 ? one : `${few.replace('{n}', String(n))}`);
    switch (m.kind) {
      case 'free': return g ? `خلّص ${n} مستويات لعب حر في ${g}` : `خلّص ${n} مستويات لعب حر في أي لعبة`;
      case 'variety': return `العب لعب حر في ${n} ألعاب مختلفة`;
      case 'win': return many('اكسب ماتش قدام منافس', 'اكسب {n} ماتشات قدام المنافسين') + inG + tier;
      case 'sweep': return many('اكسب ماتش 2-0', 'اكسب {n} ماتشات 2-0') + inG + tier;
      case 'clean': return many('اكسب ماتش من غير ولا غلطة', 'اكسب {n} ماتشات من غير ولا غلطة') + inG;
      case 'hitWin': return many('اكسب ماتش بعد ما المنافس يضربك بتأثيره', 'اكسب {n} ماتشات بعد ما المنافس يضربك بتأثيره') + inG + tier;
      case 'hitWin2': return many('اكسب ماتش رغم ضربتين من المنافس', 'اكسب {n} ماتشات رغم ضربتين من المنافس') + tier;
      case 'streak': return `اكسب ${n} ماتشات ورا بعض`;
      case 'cast': return many('استخدم تأثيرك مرة', 'استخدم تأثيرك {n} مرات') + inG;
      case 'leagueTop3': return `خلّص دوري${m.tier ? ` ${TIER_AR[m.tier]} أو أعلى` : ''} في أول 3${inG}`;
      case 'leagueWin': return `اكسب دوري${m.tier ? ` ${TIER_AR[m.tier]} أو أعلى` : ''}${inG}`;
      case 'tourFinal': return `اوصل لنهائي بطولة${m.tier ? ` (${TIER_AR[m.tier]} أو أعلى)` : ''}${inG}`;
      case 'tourWin': return `خد كأس بطولة${m.tier ? ` (${TIER_AR[m.tier]} أو أعلى)` : ''}${inG}`;
      case 'coop': return many('عدّي جولة تعاون للآخر', 'عدّي {n} جولات تعاون للآخر') + inG;
      case 'photo': return many('كمّل صورة في الألبومات', 'كمّل {n} صور في الألبومات');
      case 'pieces': return `ركّب ${n} قطع في الألبومات`;
      case 'box': return many('افتح صندوق مكافأة', 'افتح {n} صناديق مكافأة');
      case 'helper': return many('استخدم مساعدة', 'استخدم {n} مساعدات');
      case 'invite': return many('ابعت اللعبة لصاحبك', 'ابعت اللعبة لـ{n} من صحابك');
      case 'chSend': return many('ابعت تحدي لصاحبك', 'ابعت {n} تحديات لصحابك');
      case 'chWin': return many('اغلب تحدي واحد من صحابك', 'اغلب {n} تحديات من صحابك');
      case 'level': return `اوصل لمستوى ${n} في حسابك`;
      case 'chars': return `يبقى عندك ${n} شخصيات`;
      case 'photos': return many('يبقى عندك صورة كاملة في الألبومات', 'يبقى عندك {n} صور كاملة في الألبومات');
    }
  }
  const inG = g ? ` in ${g}` : '';
  const tier = m.tier ? ` (${TIER_EN[m.tier]} or higher)` : '';
  const tierPre = m.tier ? `${TIER_EN[m.tier]}+ ` : '';
  const s = n === 1 ? '' : 'es';
  switch (m.kind) {
    case 'free': return g ? `Finish ${n} Free play levels in ${g}` : `Finish ${n} Free play levels in any game`;
    case 'variety': return `Play Free play in ${n} different games`;
    case 'win': return (n === 1 ? 'Win a rival match' : `Win ${n} rival matches`) + inG + tier;
    case 'sweep': return (n === 1 ? 'Win a match 2-0' : `Win ${n} matches 2-0`) + inG + tier;
    case 'clean': return `Win ${n === 1 ? 'a match' : `${n} match${s}`} without a single mistake${inG}`;
    case 'hitWin': return `Win ${n === 1 ? 'a match' : `${n} match${s}`} after a rival's effect hits you${inG}${tier}`;
    case 'hitWin2': return `Win ${n === 1 ? 'a match' : `${n} match${s}`} after taking 2 rival hits${tier}`;
    case 'streak': return `Win ${n} matches in a row`;
    case 'cast': return (n === 1 ? 'Use your effect once' : `Use your effect ${n} times`) + inG;
    case 'leagueTop3': return `Finish top 3 in a ${tierPre}League${inG}`;
    case 'leagueWin': return `Win a ${tierPre}League${inG}`;
    case 'tourFinal': return `Reach a ${tierPre}Tournament final${inG}`;
    case 'tourWin': return `Win a ${tierPre}Tournament${inG}`;
    case 'coop': return (n === 1 ? 'Clear a Co-op run' : `Clear ${n} Co-op runs`) + inG;
    case 'photo': return n === 1 ? 'Finish an album photo' : `Finish ${n} album photos`;
    case 'pieces': return `Place ${n} album pieces`;
    case 'box': return n === 1 ? 'Open a reward box' : `Open ${n} reward boxes`;
    case 'helper': return n === 1 ? 'Use a helper' : `Use ${n} helpers`;
    case 'invite': return n === 1 ? 'Invite a friend to Nova Rivals' : `Invite ${n} friends to Nova Rivals`;
    case 'chSend': return n === 1 ? 'Send a friend a challenge' : `Send friends ${n} challenges`;
    case 'chWin': return n === 1 ? "Beat a friend's challenge" : `Beat ${n} of your friends' challenges`;
    case 'level': return `Reach player level ${n}`;
    case 'chars': return `Own ${n} characters`;
    case 'photos': return n === 1 ? 'Have a finished album photo' : `Have ${n} finished album photos`;
  }
}
