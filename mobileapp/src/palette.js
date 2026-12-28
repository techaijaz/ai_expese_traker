// The web's colours (frontend/src/index.css) as plain values: light and dark surfaces, and six accents that are lighter in dark.
export const ACCENT_KEYS = ['lightblue', 'mint', 'orange', 'purple', 'tomato', 'brown']

// accent, then the two ends of its gradient
const ACCENTS = {
  light: {
    lightblue: ['#3b82f6', '#3b82f6', '#2563eb'],
    mint: ['#10b981', '#10b981', '#059669'],
    orange: ['#f58a38', '#ffa458', '#f07d26'],
    purple: ['#8b5cf6', '#8b5cf6', '#7c3aed'],
    tomato: ['#ef4444', '#ef4444', '#dc2626'],
    brown: ['#92400e', '#92400e', '#78350f']
  },
  dark: {
    lightblue: ['#60a5fa', '#60a5fa', '#3b82f6'],
    mint: ['#34d399', '#34d399', '#10b981'],
    orange: ['#ff9a52', '#ffa458', '#f07d26'],
    purple: ['#a78bfa', '#a78bfa', '#8b5cf6'],
    tomato: ['#f87171', '#f87171', '#ef4444'],
    brown: ['#d97706', '#d97706', '#92400e']
  }
}

const SURFACES = {
  dark: { bg: '#080b12', bg2: '#0e1220', bg3: '#141928', bg4: '#1c2235', bg5: '#232a3e', text: '#eef0f8', text2: '#8892b0', text3: '#7a85a8', border: 'rgba(255, 255, 255, 0.1)' }
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const rgba = (hex, a) => `rgba(${rgb(hex).join(', ')}, ${a})`
// the accent stirred into white, as the web's color-mix does for light surfaces
const tint = (hex, pct) => `#${rgb(hex).map((c) => Math.round(255 * (1 - pct) + c * pct).toString(16).padStart(2, '0')).join('')}`

const shade = (hex, pct) => `#${rgb(hex).map((c) => Math.round(c * pct).toString(16).padStart(2, '0')).join('')}`

// "system" is whatever the phone is set to; nothing saved yet is light
export const modeFor = (theme, phone) => (theme === 'dark' ? 'dark' : theme === 'system' && phone === 'dark' ? 'dark' : 'light')

export function palette(mode = 'light', accentKey = 'orange') {
  const dark = mode === 'dark'
  const set = ACCENTS[dark ? 'dark' : 'light']
  const [accent, accentLight, accentDark] = set[accentKey] || set.orange
  const surfaces = dark
    ? SURFACES.dark
    : { bg: tint(accent, 0.04), bg2: '#ffffff', bg3: tint(accent, 0.08), bg4: tint(accent, 0.13), bg5: tint(accent, 0.24), text: '#2b1608', text2: '#75553f', text3: '#8a6d59', border: rgba(accent, 0.18) }
  const p = {
    ...surfaces,
    accent, accentDark, accentLight, accentGlow: rgba(accent, 0.15), accentShadow: rgba(accent, 0.7),
    link: dark ? accent : accent === '#f58a38' ? '#e0701a' : accentDark,
    green: '#10b981', greenBg: 'rgba(16, 185, 129, 0.1)',
    red: '#ef4444', redBg: 'rgba(239, 68, 68, 0.1)',
    amber: '#f59e0b', amberBg: 'rgba(245, 158, 11, 0.1)',
    radius: { card: 26, tile: 15, pill: 999 },
    cardShadow: '0px 18px 40px -26px rgba(0, 0, 0, 0.35)',
    dark,
    // the orange-to-darker orange gradient of buttons
    gradient: { experimental_backgroundImage: `linear-gradient(95deg, ${accentLight}, ${accentDark})` }
  }
  // Square marks in lists: background and text colour
  // the category bar: accent, 65% on white, 45% on black, 38% on white, then the last surface step
  p.shades = [accent, tint(accent, 0.65), shade(accent, 0.45), tint(accent, 0.38), p.bg5]
  p.tones = {
    late: { bg: p.redBg, fg: p.red },
    soon: { bg: p.accentGlow, fg: p.accent },
    later: { bg: p.bg3, fg: p.text2 },
    in: { bg: p.greenBg, fg: p.green },
    out: { bg: p.redBg, fg: p.red },
    saved: { bg: p.accentGlow, fg: p.accent },
    warn: { bg: p.amberBg, fg: p.amber }
  }
  return p
}
