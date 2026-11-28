import type { StringKey } from '@/i18n/strings';

/**
 * League and Tournament tiers (Yazan 2026-11-28): Bronze to Crown. Each tier is harder on both sides (bigger boards,
 * stronger and quicker rivals) and pays more. A tier opens only when the one before it is WON (1st in the League,
 * champion of the Tournament).
 */
export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'crown'] as const;
export type Tier = (typeof TIERS)[number];
export type ModeId = 'league' | 'tournament';

export type TierInfo = {
  /** board sizes of the 3 rounds of each match */
  sizes: [number, number, number];
  /** rivals are picked around this star rank */
  stars: number;
  /** League: your target chance to win a match in this tier (rival system, Yazan 2026-11-28) */
  target: number;
  /** League prizes for 1st/2nd/3rd, Tournament prizes for champion/finalist (Sparks) */
  league: [number, number, number];
  cup: { champion: number; final: number };
  /** medal colours: light, dark */
  col: [string, string];
};

export const TIER_INFO: Record<Tier, TierInfo> = {
  bronze: { sizes: [5, 5, 6], stars: 1, target: 0.75, league: [20, 12, 6], cup: { champion: 30, final: 15 }, col: ['#E7A86B', '#A8642F'] },
  silver: { sizes: [5, 6, 7], stars: 2, target: 0.68, league: [30, 18, 9], cup: { champion: 45, final: 22 }, col: ['#E3E7EC', '#8F99A6'] },
  gold: { sizes: [6, 7, 8], stars: 3, target: 0.6, league: [40, 24, 12], cup: { champion: 60, final: 30 }, col: ['#FFE07A', '#C99A1E'] },
  platinum: { sizes: [7, 8, 8], stars: 3.5, target: 0.56, league: [60, 36, 18], cup: { champion: 90, final: 45 }, col: ['#C9F1EC', '#5FA8A0'] },
  diamond: { sizes: [8, 9, 9], stars: 4.2, target: 0.52, league: [80, 48, 24], cup: { champion: 120, final: 60 }, col: ['#BFE3FF', '#4E8FD6'] },
  crown: { sizes: [9, 10, 10], stars: 5, target: 0.45, league: [100, 60, 30], cup: { champion: 150, final: 75 }, col: ['#FFB0A0', '#C0473A'] },
};

/** Tournament: your target chance to win the quarter-final, semi-final and final. */
export const TOUR_TARGET = [0.7, 0.6, 0.5] as const;

export const tierIndex = (t: Tier) => TIERS.indexOf(t);
export const isTier = (x: unknown): x is Tier => typeof x === 'string' && (TIERS as readonly string[]).includes(x);

/** The games that have Leagues and Tournaments (one so far). */
export const MODE_GAMES = [{ id: 'moon-camp', label: 'moonCamp' as StringKey }] as const;

const EN: Record<Tier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond', crown: 'Crown' };
const AR_M: Record<Tier, string> = { bronze: 'الدوري البرونزي', silver: 'الدوري الفضي', gold: 'الدوري الذهبي', platinum: 'الدوري البلاتيني', diamond: 'الدوري الماسي', crown: 'دوري التاج' };
const AR_F: Record<Tier, string> = { bronze: 'البطولة البرونزية', silver: 'البطولة الفضية', gold: 'البطولة الذهبية', platinum: 'البطولة البلاتينية', diamond: 'البطولة الماسية', crown: 'بطولة التاج' };
/** "Gold League" / "الدوري الذهبي", "Gold Tournament" / "البطولة الذهبية" (Arabic word order and gender differ). */
export function tierTitle(mode: ModeId, tier: Tier, lang: 'en' | 'ar') {
  if (lang === 'ar') return (mode === 'league' ? AR_M : AR_F)[tier];
  return `${EN[tier]} ${mode === 'league' ? 'League' : 'Tournament'}`;
}
