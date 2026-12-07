import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { arabic } from './translations';

type Language = 'en' | 'ar';
type Theme = 'light' | 'dark';
const readPreference = (key: string, fallback: string) => {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
};
const Preferences = createContext({
  language: 'en' as Language, theme: 'light' as Theme,
  toggleLanguage: () => {}, toggleTheme: () => {},
  t: (text: string) => text,
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => readPreference('silentdrift-language', 'en') === 'ar' ? 'ar' : 'en');
  const [theme, setTheme] = useState<Theme>(() => readPreference('silentdrift-theme', 'light') === 'dark' ? 'dark' : 'light');
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try {
      localStorage.setItem('silentdrift-language', language);
      localStorage.setItem('silentdrift-theme', theme);
    } catch { /* Preferences still work when browser storage is unavailable. */ }
  }, [language, theme]);
  return <Preferences.Provider value={{
    language, theme,
    toggleLanguage: () => setLanguage(l => l === 'en' ? 'ar' : 'en'),
    toggleTheme: () => setTheme(t => t === 'light' ? 'dark' : 'light'),
    t: text => language === 'ar' ? arabic[text] ?? text : text,
  }}>{children}</Preferences.Provider>;
}

export const usePreferences = () => useContext(Preferences);
