import { CURRENCIES, DATE_FORMATS } from './regions.js'

// The person's currency and date format (Settings → Region). Set once from the saved user, read by every card.
let region = { currency: 'INR', dateFormat: 'DD/MM/YYYY' }
export function setRegion({ currency, dateFormat } = {}) {
  if (CURRENCIES.some(([code]) => code === currency)) region.currency = currency
  if (DATE_FORMATS.includes(dateFormat)) region.dateFormat = dateFormat
}

const pad = (n) => String(n).padStart(2, '0')

// 'YYYY-MM-DD' means that day here, whatever the phone's time zone; anything longer is a moment in time.
export const parseDate = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value))
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value)
}

export function formatDate(value, format = region.dateFormat) {
  const d = parseDate(value)
  if (Number.isNaN(d.getTime())) return ''
  const parts = { DD: pad(d.getDate()), MM: pad(d.getMonth() + 1), YYYY: d.getFullYear() }
  return format.replace(/DD|MM|YYYY/g, (token) => parts[token])
}

// INR looks like the web's en-IN, written by hand so it reads the same on the phone and in tests; other currencies use Intl like the web.
export function formatAmount(amount, digits = 2, currency = region.currency) {
  const value = Number.isFinite(Number(amount)) ? Number(amount) : 0
  if (currency !== 'INR') {
    const shown = Math.abs(value) < 0.5 / 10 ** digits ? 0 : value // no '-$0.00'
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(shown)
    } catch {
      const symbol = /\((.+)\)/.exec(CURRENCIES.find(([code]) => code === currency)?.[1] || '')?.[1] || currency
      return `${shown < 0 ? '-' : ''}${symbol}${Math.abs(shown).toFixed(digits)}`
    }
  }
  const [whole, fraction] = Math.abs(value).toFixed(digits).split('.')
  const grouped = whole.length > 3 ? `${whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${whole.slice(-3)}` : whole
  const negative = value < 0 && Number(`${whole}.${fraction || 0}`) !== 0
  return `${negative ? '-' : ''}₹${grouped}${fraction ? `.${fraction}` : ''}`
}
