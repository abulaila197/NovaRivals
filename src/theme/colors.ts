// Nova Rivals palette (Zoodoku-inspired cream, MedNova-style soft coloration)
export const C = {
  cream: '#FFF8EC',
  brownDark: '#3A1E10',
  brown: '#4A2A17',
  brownMid: '#5A3420',
  brownSoft: '#8A6A50',
  spark: '#F7C948',
  shadow: 'rgba(90,52,32,0.15)',
} as const;

export type ModeKey = 'free' | 'league' | 'tournament' | 'race';

export const MODE_COLORS: Record<ModeKey, { top: string; bottom: string; ledge: string }> = {
  free: { top: '#F2908F', bottom: '#E46F73', ledge: '#B04C53' },
  league: { top: '#F6D470', bottom: '#ECBE47', ledge: '#B88B26' },
  tournament: { top: '#F7B26D', bottom: '#EE9545', ledge: '#B46A27' },
  race: { top: '#95CC80', bottom: '#76B761', ledge: '#4F8A40' },
};
