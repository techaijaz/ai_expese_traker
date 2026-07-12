import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../i18n';
import { useAuthContext } from './AuthContext';
import { getThemePalette, resolveThemeMode } from '../utils/themeColors';

const ThemeContext = createContext(null);

const STORAGE_KEYS = {
  theme: 'capistat-theme',
  accent: 'capistat-accent',
  language: 'i18nextLng',
};

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const { user } = useAuthContext();
  const [theme, setThemeState] = useState('system');
  const [accentColor, setAccentColorState] = useState('lightblue');
  const [language, setLanguageState] = useState('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [savedTheme, savedAccent, savedLang] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.theme),
          AsyncStorage.getItem(STORAGE_KEYS.accent),
          AsyncStorage.getItem(STORAGE_KEYS.language),
        ]);
        if (savedTheme) setThemeState(savedTheme);
        if (savedAccent) setAccentColorState(savedAccent);
        if (savedLang) {
          setLanguageState(savedLang);
          i18n.changeLanguage(savedLang);
        }
      } finally {
        setReady(true);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!user?.preferences) return;
    const { theme: prefTheme, accentColor: prefAccent, language: prefLang } = user.preferences;
    if (prefTheme) setThemeState(prefTheme);
    if (prefAccent) setAccentColorState(prefAccent);
    if (prefLang) {
      setLanguageState(prefLang);
      i18n.changeLanguage(prefLang);
    }
  }, [user?.preferences]);

  const setTheme = async (value) => {
    setThemeState(value);
    await AsyncStorage.setItem(STORAGE_KEYS.theme, value);
  };

  const setAccentColor = async (value) => {
    setAccentColorState(value);
    await AsyncStorage.setItem(STORAGE_KEYS.accent, value);
  };

  const setLanguage = async (value) => {
    setLanguageState(value);
    i18n.changeLanguage(value);
    await AsyncStorage.setItem(STORAGE_KEYS.language, value);
  };

  const resolvedMode = resolveThemeMode(theme, systemScheme);
  const colors = useMemo(
    () => getThemePalette(resolvedMode, accentColor),
    [resolvedMode, accentColor],
  );

  const value = {
    theme,
    setTheme,
    accentColor,
    setAccentColor,
    language,
    setLanguage,
    resolvedMode,
    colors,
    ready,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
