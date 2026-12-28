// The choices of the preference screens. Onboarding and Settings both read from here, so they cannot drift apart.
// Names are the ones Settings always used; the mobile app's regions.js repeats them.
export const CURRENCIES = [
  ['INR', 'INR (₹)'],
  ['USD', 'USD ($)'],
  ['EUR', 'EUR (€)'],
  ['GBP', 'GBP (£)'],
  ['JPY', 'JPY (¥)'],
  ['AUD', 'AUD (A$)'],
  ['CAD', 'CAD (C$)'],
  ['SGD', 'SGD (S$)'],
  ['AED', 'AED (د.إ)'],
  ['CNY', 'CNY (¥)'],
];
export const LANGUAGES = [['en', 'English'], ['hi', 'हिंदी']];
export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD', 'DD-MM-YYYY'].map((f) => [f, f]);
export const FISCAL_YEARS = [['JAN-DEC', 'Jan - Dec'], ['APR-MAR', 'Apr - Mar']];
export const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']];
export const ACCENTS = [
  { key: 'lightblue', color: '#5B8DEF', name: 'Sky Blue' },
  { key: 'mint', color: '#2DD4A0', name: 'Mint' },
  { key: 'orange', color: '#F58A38', name: 'Orange' },
  { key: 'purple', color: '#A78BFA', name: 'Violet' },
  { key: 'tomato', color: '#FF6B6B', name: 'Tomato' },
  { key: 'brown', color: '#92400E', name: 'Brown' },
];
