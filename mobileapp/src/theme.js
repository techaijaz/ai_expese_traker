// The web app's light theme (frontend/src/index.css) as plain values, the one place styles read from.
export const theme = {
  bg: '#fffaf7', bg2: '#ffffff', bg3: '#fef6ef', bg4: '#fef0e5', bg5: '#fde3cf',
  text: '#2b1608', text2: '#75553f', text3: '#8a6d59',
  border: 'rgba(245, 138, 56, 0.18)',
  accent: '#f58a38', accentDark: '#f07d26', accentLight: '#ffa458', accentGlow: 'rgba(245, 138, 56, 0.15)', link: '#e0701a',
  green: '#10b981', greenBg: 'rgba(16, 185, 129, 0.1)',
  red: '#ef4444', redBg: 'rgba(239, 68, 68, 0.1)',
  amber: '#f59e0b', amberBg: 'rgba(245, 158, 11, 0.1)',
  radius: { card: 26, tile: 15, pill: 999 },
  cardShadow: '0px 18px 40px -26px rgba(0, 0, 0, 0.35)'
}

// Square marks in lists: background and text colour
export const tones = {
  late: { bg: theme.redBg, fg: theme.red },
  soon: { bg: theme.accentGlow, fg: theme.accent },
  later: { bg: theme.bg3, fg: theme.text2 },
  in: { bg: theme.greenBg, fg: theme.green },
  out: { bg: theme.redBg, fg: theme.red },
  saved: { bg: theme.accentGlow, fg: theme.accent },
  warn: { bg: theme.amberBg, fg: theme.amber }
}

// The web's orange gradient for buttons
export const experimentalGradient = { experimental_backgroundImage: `linear-gradient(95deg, ${theme.accentLight}, ${theme.accentDark})` }
