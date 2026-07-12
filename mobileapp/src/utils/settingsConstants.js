export const CURRENCY_OPTIONS = [
  { value: 'INR', label: 'INR (₹)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'GBP', label: 'GBP (£)' },
  { value: 'JPY', label: 'JPY (¥)' },
  { value: 'AUD', label: 'AUD (A$)' },
  { value: 'CAD', label: 'CAD (C$)' },
  { value: 'SGD', label: 'SGD (S$)' },
  { value: 'AED', label: 'AED (د.إ)' },
  { value: 'CNY', label: 'CNY (¥)' },
];

export const DATE_FORMAT_OPTIONS = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
  { value: 'YYYY/MM/DD', label: 'YYYY/MM/DD' },
  { value: 'DD-MM-YYYY', label: 'DD-MM-YYYY' },
];

export const FISCAL_YEAR_OPTIONS = [
  { value: 'JAN-DEC', label: 'Jan - Dec' },
  { value: 'APR-MAR', label: 'Apr - Mar' },
];

export const COUNTRY_OPTIONS = [
  { value: 'IN', label: '🇮🇳 India', flag: '🇮🇳', name: 'India' },
  { value: 'US', label: '🇺🇸 United States', flag: '🇺🇸', name: 'United States' },
  { value: 'GB', label: '🇬🇧 United Kingdom', flag: '🇬🇧', name: 'United Kingdom' },
  { value: 'CA', label: '🇨🇦 Canada', flag: '🇨🇦', name: 'Canada' },
  { value: 'AU', label: '🇦🇺 Australia', flag: '🇦🇺', name: 'Australia' },
  { value: 'SG', label: '🇸🇬 Singapore', flag: '🇸🇬', name: 'Singapore' },
  { value: 'AE', label: '🇦🇪 UAE', flag: '🇦🇪', name: 'UAE' },
  { value: 'DE', label: '🇩🇪 Germany', flag: '🇩🇪', name: 'Germany' },
  { value: 'FR', label: '🇫🇷 France', flag: '🇫🇷', name: 'France' },
  { value: 'JP', label: '🇯🇵 Japan', flag: '🇯🇵', name: 'Japan' },
];

export const TIMEZONE_BY_COUNTRY = {
  IN: ['Asia/Kolkata'],
  US: ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles'],
  GB: ['Europe/London'],
  CA: ['America/Toronto', 'America/Vancouver'],
  AU: ['Australia/Sydney', 'Australia/Melbourne'],
  SG: ['Asia/Singapore'],
  AE: ['Asia/Dubai'],
  DE: ['Europe/Berlin'],
  FR: ['Europe/Paris'],
  JP: ['Asia/Tokyo'],
};

export const ACCENT_SWATCHES = [
  { key: 'lightblue', color: '#5B8DEF', name: 'Sky Blue' },
  { key: 'mint', color: '#2DD4A0', name: 'Mint' },
  { key: 'orange', color: '#F5A623', name: 'Amber' },
  { key: 'purple', color: '#A78BFA', name: 'Violet' },
  { key: 'tomato', color: '#FF6B6B', name: 'Tomato' },
];

export function getLabelForValue(options, value) {
  const found = options.find((o) => o.value === value);
  return found?.label || value;
}
