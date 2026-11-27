// Arabic labels: one line only, short wording, never wrap.
export const STRINGS = {
  en: {
    modeFree: 'Free play',
    modeLeague: 'League',
    modeTournament: 'Tournament',
    modeRace: 'Race',
    characters: 'Characters',
    quests: 'Quests',
    shop: 'Shop',
    signatures: 'Signatures',
    settings: 'Settings',
    sparks: 'Sparks',
  },
  ar: {
    modeFree: 'لعب حر',
    modeLeague: 'الدوري',
    modeTournament: 'البطولة',
    modeRace: 'السباق',
    characters: 'الشخصيات',
    quests: 'المهام',
    shop: 'المتجر',
    signatures: 'التواقيع',
    settings: 'الإعدادات',
    sparks: 'الشرارات',
  },
} as const;

export type Lang = keyof typeof STRINGS;
export type StringKey = keyof (typeof STRINGS)['en'];
