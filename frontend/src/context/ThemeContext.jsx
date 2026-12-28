import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import i18n from 'i18next';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const location = useLocation();
  const user = useSelector((state) => state.auth.user);

  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('capistat-theme');
    if (saved) return saved;
    return 'system';
  });
  
  const [accentColor, setAccentColor] = useState(() => {
    return localStorage.getItem('capistat-accent') || 'orange';
  });

  const [language, setLanguage] = useState(() => {
    return localStorage.getItem('i18nextLng') || 'en';
  });

  // Hydrate from DB when user logs in or preferences are updated
  useEffect(() => {
    // Saved look lives in user.settings (what Settings and onboarding write)
    if (user?.settings) {
      const { theme: prefTheme, accentColor: prefAccent, language: prefLang } = user.settings;
      if (prefTheme && prefTheme !== theme) setTheme(prefTheme);
      if (prefAccent && prefAccent !== accentColor) setAccentColor(prefAccent);
      if (prefLang && prefLang !== language) setLanguage(prefLang);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.settings]);

  useEffect(() => {
    const root = document.documentElement;
    
    const applyTheme = (targetTheme) => {
      let activeTheme = targetTheme;
      if (targetTheme === 'system') {
        activeTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      
      if (activeTheme === 'dark') {
        root.classList.add('dark');
        root.classList.remove('light');
      } else {
        root.classList.add('light');
        root.classList.remove('dark');
      }
    };

    applyTheme(theme);

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme('system');
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [theme]);

  useEffect(() => {
    // Only save to localStorage when theme updates
    localStorage.setItem('capistat-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', accentColor);
    localStorage.setItem('capistat-accent', accentColor);
  }, [accentColor]);

  useEffect(() => {
    if (language) {
      i18n.changeLanguage(language);
      localStorage.setItem('i18nextLng', language);
    }
  }, [language]);

  return (
    <ThemeContext.Provider value={{ 
      theme, setTheme, 
      accentColor, setAccentColor, 
      language, setLanguage 
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
