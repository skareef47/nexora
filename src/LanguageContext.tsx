import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_LANGUAGE, getLanguage, SUPPORTED_LANGUAGES, type LanguageId, type UiLanguage } from './languages';
import { STRINGS, fill, type UiStrings } from './strings';

export const LANGUAGE_STORAGE_KEY = 'nexora-lang-v1';

export interface LanguageContextValue {
  langId: LanguageId;
  lang: UiLanguage;
  strings: UiStrings;
  setLangId: (id: LanguageId) => void;
  t: (template: string, values?: Record<string, string | number>) => string;
}

function loadInitialLanguageId(): LanguageId {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as LanguageId | null;
    return saved && SUPPORTED_LANGUAGES.some((l) => l.id === saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

const ENGLISH: LanguageContextValue = {
  langId: 'en',
  lang: getLanguage('en'),
  strings: STRINGS.en,
  setLangId: () => undefined,
  t: (template: string, values?: Record<string, string | number>) => fill(template, values ?? {}),
};

/**
 * Default value is English so components rendered standalone (unit tests)
 * keep working without a provider; the app always mounts the provider.
 */
const LanguageContext = createContext<LanguageContextValue>(ENGLISH);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [langId, setLangId] = useState<LanguageId>(loadInitialLanguageId);
  const lang = getLanguage(langId);

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, langId);
    } catch {
      // Storage unavailable (private mode) — language still applies for the session.
    }
    document.documentElement.lang = lang.locale;
  }, [langId, lang.locale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      langId,
      lang,
      strings: STRINGS[langId],
      setLangId,
      t: (template: string, values?: Record<string, string | number>) => fill(template, values ?? {}),
    }),
    [langId, lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
