// Option lists and defaults of the Region card, copied from the web (RegionalSpecs.jsx and settingsSchema.jsx).
export const CURRENCIES = [
  ['INR', 'INR (₹)'], ['USD', 'USD ($)'], ['EUR', 'EUR (€)'], ['GBP', 'GBP (£)'], ['JPY', 'JPY (¥)'],
  ['AUD', 'AUD (A$)'], ['CAD', 'CAD (C$)'], ['SGD', 'SGD (S$)'], ['AED', 'AED (د.إ)'], ['CNY', 'CNY (¥)']
]
export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD', 'DD-MM-YYYY']
export const FISCAL_YEARS = [['JAN-DEC', 'Jan - Dec'], ['APR-MAR', 'Apr - Mar']]

export const regionFrom = (user) => ({
  currency: user?.settings?.currency || 'INR',
  fiscalYear: user?.settings?.fiscalYear || 'APR-MAR',
  dateFormat: user?.settings?.dateFormat || 'DD/MM/YYYY',
  country: user?.country || 'IN',
  timezone: user?.timezone || 'UTC'
})

// The zone to use for a country: this phone's own when the country has it (New York, not the first on the list, Hawaii), else the first.
export const zoneFor = (zones, deviceZone) => (zones.includes(deviceZone) ? deviceZone : zones[0] || 'UTC')

// Language, theme and accent choices of the first-run screen, the same as the web's Appearance (preferences/options.js).
export const LANGUAGES = [['en', 'English'], ['hi', 'हिंदी']]
export const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']]
export const ACCENTS = [
  { key: 'lightblue', color: '#5B8DEF', name: 'Sky Blue' },
  { key: 'mint', color: '#2DD4A0', name: 'Mint' },
  { key: 'orange', color: '#F58A38', name: 'Orange' },
  { key: 'purple', color: '#A78BFA', name: 'Violet' },
  { key: 'tomato', color: '#FF6B6B', name: 'Tomato' },
  { key: 'brown', color: '#92400E', name: 'Brown' }
]
