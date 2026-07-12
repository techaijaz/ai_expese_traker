export const ACCENT_OPTIONS = ['lightblue', 'mint', 'orange', 'purple', 'tomato'];

const ACCENTS = {
  lightblue: { accent: '#5B8DEF', accent2: '#4A7AD9', primary: '#5B8DEF' },
  mint: { accent: '#2DD4A0', accent2: '#20B88A', primary: '#2DD4A0' },
  orange: { accent: '#F5A623', accent2: '#D98E15', primary: '#F5A623' },
  purple: { accent: '#A78BFA', accent2: '#8B5CF6', primary: '#A78BFA' },
  tomato: { accent: '#FF6B6B', accent2: '#EF4444', primary: '#FF6B6B' },
};

const LIGHT = {
  bg: '#f8fafc',
  bg2: '#ffffff',
  bg3: '#f1f5f9',
  surface: '#ffffff',
  border: 'rgba(0,0,0,0.08)',
  text: '#0f172a',
  text2: '#475569',
  text3: '#64748b',
  green: '#10b981',
  red: '#ef4444',
  amber: '#f59e0b',
};

const DARK = {
  bg: '#0A0A0F',
  bg2: '#12121A',
  bg3: '#1A1A25',
  surface: '#16161F',
  border: '#2A2A3A',
  text: '#F0F0F5',
  text2: '#A0A0B5',
  text3: '#6B6B80',
  green: '#22C55E',
  red: '#EF4444',
  amber: '#F59E0B',
};

export function getThemePalette(mode, accentKey = 'lightblue') {
  const base = mode === 'light' ? LIGHT : DARK;
  const accent = ACCENTS[accentKey] || ACCENTS.lightblue;
  return { ...base, ...accent, accentKey };
}

export function resolveThemeMode(theme, systemScheme) {
  if (theme === 'system') {
    return systemScheme === 'light' ? 'light' : 'dark';
  }
  return theme;
}
