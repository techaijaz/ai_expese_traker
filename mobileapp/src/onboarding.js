// What the first-run screens work out and check. Copied from the web (detectRegion.js, onboardingSchema.js) so both start people the same way.
import { CURRENCIES } from './regions.js'

const SUPPORTED = CURRENCIES.map(([code]) => code)
const FALLBACK = 'IN'

const zonesOf = (country) => (country?.timezones || []).map((z) => z.zoneName)
const regionOf = (tag) => {
  try {
    return new Intl.Locale(tag).region
  } catch {
    return undefined
  }
}

// Month before day only where the country writes it that way (the United States)
const dateFormatFor = (code) => {
  try {
    const parts = new Intl.DateTimeFormat(`en-${code}`).formatToParts(new Date(2000, 10, 25))
    return parts.filter((p) => ['day', 'month'].includes(p.type))[0]?.type === 'month' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'
  } catch {
    return 'DD/MM/YYYY'
  }
}

// What a country implies for the rest. Only a start: every part can be changed.
export const suggestFor = (code, timeZone, countries) => {
  const country = countries.find((c) => c.isoCode === code)
  const zones = zonesOf(country)
  return {
    timezone: zones.includes(timeZone) ? timeZone : zones[0] || timeZone || 'UTC',
    currency: code === 'IN' ? 'INR' : SUPPORTED.includes(country?.currency) ? country.currency : 'USD',
    dateFormat: dateFormatFor(code),
    fiscalYear: code === 'IN' ? 'APR-MAR' : 'JAN-DEC'
  }
}

// Picking another country: what was chosen by hand (`chosen`: key names) stays, except a zone the new country does not have.
export const changeCountry = (code, { chosen = [], timezone, browserZone }, countries) => {
  const next = suggestFor(code, browserZone, countries)
  const kept = Object.fromEntries(Object.entries(next).filter(([key]) => !chosen.includes(key)))
  const zones = zonesOf(countries.find((c) => c.isoCode === code))
  kept.timezone = chosen.includes('timezone') && zones.includes(timezone) ? timezone : next.timezone
  return { country: code, ...kept }
}

// The time zone is the firm clue; the language's region only settles a zone that several countries share. Nothing found: India, `detected: false`.
export const detectRegion = ({ timeZone, languages = [] } = {}, countries) => {
  const sharing = countries.filter((c) => zonesOf(c).includes(timeZone))
  const wanted = languages.map(regionOf).filter(Boolean)
  const country = sharing.find((c) => wanted.includes(c.isoCode)) || sharing[0]
  const code = country?.isoCode || FALLBACK
  return { country: code, detected: Boolean(country), ...suggestFor(code, country ? timeZone : undefined, countries) }
}

const money = (label, v) => {
  const n = v === '' ? 0 : Number(v)
  if (Number.isNaN(n)) return { error: `${label} must be a number` }
  if (n < 0) return { error: `${label} cannot be negative` }
  return n > 1e12 ? { error: `${label} is too large` } : { n }
}
const day = (v) => {
  if (v === '') return { n: null }
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 && n <= 31 ? { n } : { error: '1 to 31' }
}

// The web's accountSchema without zod: { value } to send, or { errors } by field. The value holds only what the type uses.
export const accountFor = (a) => {
  const errors = {}
  const hasDigits = a.type === 'BANK' || a.type === 'CREDIT_CARD'
  const name = (a.name || '').trim()
  if (name.length < 2) errors.name = 'Name must be at least 2 characters'
  else if (name.length > 50) errors.name = 'Name is too long'
  else if (name.toLowerCase() === 'cash') errors.name = 'Account name cannot be "Cash"'
  if (hasDigits && !/^\d{4}$/.test(a.accountNumber || '')) errors.accountNumber = 'Must be exactly 4 digits'
  const balance = money('Balance', a.balance)
  if (balance.error) errors.balance = balance.error
  const value = { type: a.type, name, accountNumber: hasDigits ? a.accountNumber : '', balance: balance.n }

  if (a.type === 'CREDIT_CARD') {
    const limit = money('Credit limit', a.creditLimit)
    const statement = day(a.statementDay)
    const due = day(a.dueDay)
    if (limit.error) errors.creditLimit = limit.error
    if (statement.error) errors.statementDay = statement.error
    if (due.error) errors.dueDay = due.error
    else if (!statement.error && (statement.n === null) !== (due.n === null)) errors.dueDay = 'Fill both days, or neither'
    Object.assign(value, { creditLimit: limit.n, creditCardType: a.creditCardType, statementDay: statement.n, dueDay: due.n })
  }
  return Object.keys(errors).length ? { errors } : { value }
}
