/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        bg2: 'var(--bg2)',
        bg3: '#1A1A25',
        surface: 'var(--surface)',
        border: 'var(--border)',
        text: 'var(--text)',
        text2: 'var(--text2)',
        text3: 'var(--text3)',
        accent: 'var(--accent)',
        accent2: '#9B7EFD',
        primary: 'var(--primary)',
        green: 'var(--green)',
        red: 'var(--red)',
        amber: 'var(--amber)',
      },
    },
  },
  plugins: [],
};
