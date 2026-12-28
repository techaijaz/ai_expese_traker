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
