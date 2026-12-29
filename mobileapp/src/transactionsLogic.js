// The Transactions page, ported from the web (frontend/src/features/transactions/entry.js, TransactionList.jsx,
// useTransactionData.js). Only reading and wording lives here: what a delete does to balances is the server's job.
import { ICONS } from './kit/icons.js'
import { parseDate } from './format.js'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const LABELS = { income: 'Income', expense: 'Expense', transfer: 'Transfer', debt: 'Debt', repayment: 'Repayment' }
const TYPE_ICONS = { income: 'Wallet', transfer: 'ArrowLeftRight', debt: 'Handshake', repayment: 'Handshake' }
const pad = (n) => String(n).padStart(2, '0')
const typeOf = (txn) => String(txn?.type || 'expense').toLowerCase()

export const TYPES = [['all', 'All'], ['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['debt', 'Debt'], ['repayment', 'Repayment']]
export const PAGE_SIZE = 20

/** Whether the money came in: income, money borrowed, or a loan being paid back to you. The Dashboard uses this too. */
export function cameIn(txn) {
  const type = typeOf(txn)
  const debtType = String(txn?.debtType || '').toUpperCase()
  return type === 'income' || (type === 'debt' && debtType === 'BORROWED') || (type === 'repayment' && ['REPAY_IN', 'REPAYMENT_IN'].includes(debtType))
}

/** Opening, initial and correction entries are shown, but are not "earned" or "spent". */
export const isBalanceEntry = (txn) => ['opening balance', 'initial balance', 'balance correction'].includes(String(txn?.title || txn?.description || '').trim().toLowerCase())

/** The category icon when it is one we draw, a mark for the type otherwise, and Tag for a name we do not know. */
export function iconFor(txn) {
  const name = txn?.categoryId?.icon
  if (name) return ICONS[name] ? name : 'Tag'
  return ICONS[TYPE_ICONS[typeOf(txn)]] ? TYPE_ICONS[typeOf(txn)] : 'Package'
}

/** How one transaction reads, the same on its row and in its details. */
export function readEntry(txn) {
  const type = typeOf(txn)
  const label = LABELS[type] || 'Expense'
  const account = txn?.accountId?.name || 'Main Account'
  const route = txn?.targetAccountId?.name ? `${account} → ${txn.targetAccountId.name}` : account
  const isTransfer = type === 'transfer'
  const inward = cameIn(txn)
  return {
    type,
    label,
    account,
    route,
    title: txn?.title || 'Untitled',
    about: [txn?.categoryId?.name || label, txn?.partyId?.name, route].filter(Boolean).join(' · '),
    sign: isTransfer ? '' : inward ? '+' : '−',
    tone: isTransfer ? 'transfer' : inward ? 'in' : 'out',
    icon: iconFor(txn),
    pending: Number(txn?.pendingStatus) === 1,
    frozen: Boolean(txn?.accountDeleted),
    isEmi: type === 'repayment' && String(txn?.title || '').startsWith('EMI Payment - ')
  }
}

const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** "Today · 30 Dec", "Yesterday · 29 Dec", "Mon · 28 Dec", with the year for another year. */
export function dayLabel(key, now = new Date()) {
  const d = parseDate(key)
  const text = `${d.getDate()} ${MONTHS[d.getMonth()]}`
  if (key === dayKey(now)) return `Today · ${text}`
  if (key === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return `Yesterday · ${text}`
  return `${DAYS[d.getDay()]} · ${text}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}`
}

/**
 * Newest day first, with what came in and went out on each. The pages are loaded from the first one on, so
 * only the last day can be cut short, and only while `more` is true; a cut day has no honest total.
 */
export function groupByDay(rows, more = false, now = new Date()) {
  const sorted = [...rows].filter(Boolean).sort((a, b) => parseDate(b.date) - parseDate(a.date))
  const days = []
  for (const row of sorted) {
    const key = dayKey(parseDate(row.date))
    if (days.at(-1)?.key !== key) days.push({ key, label: dayLabel(key, now), rows: [], earned: 0, spent: 0, whole: true })
    const day = days.at(-1)
    day.rows.push(row)
    if (!isBalanceEntry(row)) {
      if (typeOf(row) === 'income') day.earned += Number(row.amount || 0)
      if (typeOf(row) === 'expense') day.spent += Number(row.amount || 0)
    }
  }
  if (more && days.length) days.at(-1).whole = false
  return days.map((d) => (d.whole ? d : { ...d, earned: 0, spent: 0 }))
}

// ---- months and the calls ----

export const monthStart = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), 1)
/** Months are stepped from the first of the month, so 31 January + 1 is February and not March. */
export const stepMonth = (month, by) => new Date(month.getFullYear(), month.getMonth() + by, 1)
export const monthTitle = (month) => `${FULL_MONTHS[month.getMonth()]} ${month.getFullYear()}`

const startParam = (month) => `${dayKey(month)}T00:00:00`
const endDay = (month) => new Date(month.getFullYear(), month.getMonth() + 1, 0)
const endParam = (month) => `${dayKey(endDay(month))}T23:59:59`

const encode = (params) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')

// 'all' means no filter for these four; it is a real word to search for
const unless = (v) => (v === 'all' ? undefined : v)
const filterParams = (f) => ({ categoryId: unless(f.category), accountId: unless(f.account), type: unless(f.type), partyId: unless(f.party), search: f.search?.trim() })

/** GET /transactions for a month and the filters, `page` from 1. The web asks for 20 a page. */
export const listPath = (month, f = {}, page = 1) =>
  `/transactions?${encode({ page, limit: PAGE_SIZE, ...filterParams(f), dateFrom: startParam(month), dateTo: endParam(month) })}`

/** GET /reports/overview: what came in and went out in the same month and filters. */
export const totalsPath = (month, f = {}) =>
  `/reports/overview?${encode({ period: 'custom', startDate: dayKey(month), endDate: dayKey(endDay(month)), ...filterParams(f) })}`

/** Money in, out and saved from the overview; null where the server did not say, never a made-up zero. */
export function totalsOf(overview) {
  const now = overview?.currentMonth
  if (!now || now.income == null || now.expense == null) return { income: null, expense: null, saved: null }
  return { income: Number(now.income), expense: Number(now.expense), saved: Number(now.income) - Number(now.expense) }
}

/**
 * Fetches pages 1..`pages` of the month (stopping at the last one that exists) and joins them, each entry once.
 * `loaded` is the number of the last page fetched, so the next "Load older" asks for loaded + 1.
 */
export async function fetchPages(request, month, f, pages) {
  let rows = []
  let last = { pages: 1, total: 0 }
  let loaded = 0
  for (let page = 1; page <= pages; page++) {
    const res = await request(listPath(month, f, page))
    rows = appendRows(rows, res?.transactions || [])
    last = res?.pagination || last
    loaded = page
    if (page >= (last.pages || 1)) break
  }
  return { rows, pagination: last, loaded }
}

export const appliedFilters = (f) => ['type', 'account', 'category', 'party'].filter((k) => f[k] && f[k] !== 'all')

/** Rows already shown plus a new page, each entry once (a delete between two pages moves the rest up). */
export function appendRows(shown, page) {
  const seen = new Set(shown.map((r) => r.publicId || r.id))
  return [...shown, ...page.filter((r) => !seen.has(r.publicId || r.id))]
}

/**
 * What a delete will do, in words, for the confirmation. The server does the work; this only describes it.
 * `money` formats an amount.
 */
export function deleteNote(txn, money) {
  const e = readEntry(txn)
  const amount = money(txn.amount)
  const target = txn?.targetAccountId?.name
  const person = txn?.partyId?.name
  const debtType = String(txn?.debtType || '').toUpperCase()
  const lines = []
  if (e.type === 'transfer') lines.push(`${e.account} goes up by ${amount}${target ? ` and ${target} goes down by ${amount}` : ''}.`)
  else if (e.type === 'income' || cameIn(txn)) lines.push(`The balance of ${e.account} goes down by ${amount}.`)
  else lines.push(`The balance of ${e.account} goes up by ${amount}.`)
  if ((e.type === 'debt' || e.type === 'repayment') && person) lines.push(`What is owed between you and ${person} changes back.`)
  if (e.isEmi) lines.push('The instalment is due again.')
  if (e.type === 'debt' && !person && debtType) lines.push('What is owed changes back.')
  return lines.join(' ')
}
