import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { F } from '@/theme/fonts';
import { STRINGS, type Lang, type StringKey } from './strings';

const KEY = 'nr.lang';

type I18n = {
  lang: Lang;
  isRTL: boolean;
  t: (k: StringKey) => string;
  setLang: (l: Lang) => void;
  /** font for body text in the current language */
  bodyFont: string;
  heavyFont: string;
  /** title font: Lilita One has no Arabic, so Arabic titles use the heavy Arabic face */
  titleFont: string;
};

const Ctx = createContext<I18n | null>(null);

function deviceLang(): Lang {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'ar' || q === 'en') return q;
  }
  const code = getLocales()[0]?.languageCode;
  return code === 'ar' ? 'ar' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(deviceLang);

  useEffect(() => {
    // A URL override (web previews) wins over the saved choice.
    if (Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('lang')) return;
    AsyncStorage.getItem(KEY)
      .then((v) => { if (v === 'ar' || v === 'en') setLangState(v); })
      .catch(() => {});
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(KEY, l).catch(() => {});
  }, []);

  const value = useMemo<I18n>(() => {
    const ar = lang === 'ar';
    return {
      lang,
      isRTL: ar,
      t: (k) => STRINGS[lang][k],
      setLang,
      bodyFont: ar ? F.arBody : F.body,
      heavyFont: ar ? F.arHeavy : F.bodyHeavy,
      titleFont: ar ? F.arHeavy : F.title,
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}
