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
        bg: '#0A0A0F',
        bg2: '#12121A',
        bg3: '#1A1A25',
        surface: '#16161F',
        border: '#2A2A3A',
        text: '#F0F0F5',
        text2: '#A0A0B5',
        text3: '#6B6B80',
        accent: '#7C5CFC',
        accent2: '#9B7EFD',
        primary: '#7C5CFC',
        green: '#22C55E',
        red: '#EF4444',
        amber: '#F59E0B',
      },
    },
  },
  plugins: [],
};
