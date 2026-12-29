// The Accounts page, ported from the web (frontend/src/features/accounts: accountColour.js, accountHelpers.js, AccountRow.jsx).
// Reading and wording only; what an account does to money is the server's job.
import { withPublicIds } from './entryLogic.js'

export { withPublicIds }

const BRANDS = [
  [/\bkotak\b/, '#D9151D'], [/\bsbi\b|state bank/, '#22409A'], [/\bicici\b/, '#AE282E'], [/\bhdfc\b/, '#004C8F'],
  [/\baxis\b/, '#97144D'], [/\bbob\b|baroda/, '#C8470A'], [/\bpnb\b|punjab national/, '#A20E37'], [/\bcanara\b/, '#0072B5'],
  [/\bubi\b|union bank/, '#0F5FA8'], [/\biob\b|indian overseas/, '#013CC8'], [/\bindian\b/, '#0A2F5C'], [/\bboi\b|bank of india/, '#0069AD'],
  [/\bindusind\b/, '#7A1F3D'], [/\byes bank\b/, '#0066B3'], [/\bidfc\b/, '#9C1D26'], [/\bzerodha\b/, '#2F6FBF'],
  [/\bgroww\b/, '#007A5A'], [/\bupstox\b/, '#5A2D91'], [/\bbitcoin\b|\bbtc\b/, '#9E5C00']
]

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (rgb) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`
/** `hex` with `percent` of `other` mixed in (what CSS color-mix does). */
const mix = (hex, other, percent) => {
  const a = channels(hex)
  const b = channels(other)
  return toHex(a.map((v, i) => v + (b[i] - v) * (percent / 100)))
}

const grey = (hex) => {
  const [r, g, b] = channels(hex)
  const y = 0.3 * r + 0.59 * g + 0.11 * b
  return mix(toHex([y, y, y]), '#000000', 25) // dark enough for white text
}

/** The three colours of the card gradient: the bank's brand colour, else the Settings accent darkened for white text. */
export function cardColours(name, accent = '#f58a38', inactive = false) {
  const brand = BRANDS.find(([re]) => re.test(String(name || '').toLowerCase()))?.[1]
  const base = brand || mix(accent, '#000000', 30)
  const colours = [mix(base, '#ffffff', 9), base, mix(base, '#000000', 14)]
  return inactive ? colours.map(grey) : colours // an inactive account is grey, like the web
}

export const cardGradient = (name, accent, inactive) => {
  const [light, base, dark] = cardColours(name, accent, inactive)
  return { backgroundColor: base, experimental_backgroundImage: `linear-gradient(135deg, ${light}, ${base} 55%, ${dark})` }
}

const FACES = { CASH: 'Cash in hand', BANK: 'Bank', CREDIT_CARD: 'Credit card', WALLET: 'Wallet', INVESTMENT: 'Investment' }
export const NEEDS_DIGITS = ['BANK', 'CREDIT_CARD']

export const nameOf = (account) => (account.type === 'CASH' ? 'Cash' : account.name)
export const typeName = (account) => FACES[account.type] || FACES.WALLET
export const owedOn = (account) => (account.type === 'CREDIT_CARD' ? Math.max(0, -Number(account.balance || 0)) : 0)
export const isActive = (account) => Number(account.isActive ?? 1) === 1
export const showsChip = (account) => NEEDS_DIGITS.includes(account.type)
export const missingDigits = (account) => NEEDS_DIGITS.includes(account.type) && !/^\d{4}$/.test(account.accountNumber || '')

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** The next time that day of the month comes round; the last day where a month is shorter. */
export function nextDueDate(day, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dueIn = (y, m) => new Date(y, m, Math.min(Number(day), new Date(y, m + 1, 0).getDate()))
  let due = dueIn(today.getFullYear(), today.getMonth())
  if (due < today) due = dueIn(today.getFullYear(), today.getMonth() + 1)
  return `${due.getDate()} ${MONTHS[due.getMonth()]}`
}

/** What the card shows on its right and below: the due line and limit of a card, the gain of an investment. */
export function cardFacts(account, formatAmount, now = new Date()) {
  const balance = Number(account.balance || 0)
  const owed = owedOn(account)
  const limit = Number(account.creditLimit || 0)
  if (account.type === 'CREDIT_CARD') {
    return {
      caption: owed ? 'Due' : 'Balance',
      amount: owed || balance,
      lines: [owed && account.dueDay ? `Pay by ${nextDueDate(account.dueDay, now)}` : owed ? '' : 'Nothing due', limit > 0 ? `${formatAmount(Math.max(0, limit - owed))} left` : ''].filter(Boolean),
      used: limit > 0 ? Math.min(1, owed / limit) : null
    }
  }
  if (account.type === 'INVESTMENT') {
    const invested = Number(account.investedAmount || 0)
    const gain = balance - invested
    return { caption: 'Value now', amount: balance, lines: [`Invested ${formatAmount(invested)}`, `${gain < 0 ? '' : '+'}${formatAmount(gain)}`], used: null }
  }
  return { caption: 'Balance', amount: balance, lines: [], used: null }
}

/** The list path of one account's entries; the server matches an account as source or target. */
export const entriesPath = (id, page = 1, limit = 20) => `/transactions?accountId=${encodeURIComponent(id)}&page=${page}&limit=${limit}`

/** The web's totals (state/summariseAccounts.js): card balances are negative when money is owed; inactive accounts still count in net. */
export const SECTIONS = [['CASH', 'Cash'], ['BANK', 'Banks'], ['CREDIT_CARD', 'Credit cards'], ['WALLET', 'Wallets'], ['INVESTMENT', 'Investments']]
const sum = (list) => list.reduce((total, a) => total + Number(a.balance || 0), 0)
export function summariseAccounts(accounts) {
  const open = (accounts || []).filter((a) => !a.isDeleted)
  const dues = -sum(open.filter((a) => a.type === 'CREDIT_CARD' && Number(a.balance) < 0)) || 0
  const sections = SECTIONS.map(([type, heading]) => {
    const list = open.filter((a) => a.type === type && isActive(a))
    return { type, heading, list, total: type === 'CREDIT_CARD' ? -sum(list) || 0 : sum(list) }
  }).filter((s) => s.list.length > 0)
  const inactive = open.filter((a) => !isActive(a))
  return { open, sections, inactive, inactiveTotal: sum(inactive), net: sum(open), dues }
}

/** What can be done with an account (web actionsFor): the same labels. Nothing is done from the phone yet. */
export function actionsFor(account) {
  const card = account.type === 'CREDIT_CARD'
  const investment = account.type === 'INVESTMENT'
  return {
    label: card ? 'Pay bill' : investment ? 'Add money' : 'Transfer',
    fixLabel: investment ? 'Update value' : 'Correct balance',
    canRemove: account.type !== 'CASH'
  }
}

const idOfRef = (ref) => (ref && typeof ref === 'object' ? ref.publicId || ref.id : ref)

/** A row on one account's page: transfers read from this account's side (out: "-" and "To X", in: "+" and "From X"). */
export function accountEntryView(txn, accountId, e) {
  if (String(txn?.type || '').toLowerCase() !== 'transfer') return e
  const from = idOfRef(txn.accountId)
  const to = idOfRef(txn.targetAccountId)
  if (accountId && from === accountId) return { ...e, sign: '−', tone: 'out', about: ['Transfer', txn.targetAccountId?.name && `To ${txn.targetAccountId.name}`].filter(Boolean).join(' · ') }
  if (accountId && to === accountId) return { ...e, sign: '+', tone: 'in', about: ['Transfer', txn.accountId?.name && `From ${txn.accountId.name}`].filter(Boolean).join(' · ') }
  return e
}
