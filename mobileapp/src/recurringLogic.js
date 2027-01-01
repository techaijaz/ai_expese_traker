// The Recurring page, ported from the web (frontend/src/features/recurring). Which rule waits, the month's totals,
// the form's rules and the request bodies live here; dates and the schedule are the server's job.
import { actionFailure } from './accountsLogic.js'
import { daysUntil } from './dashboardLogic.js'
import { parseAmount, settle } from './entryLogic.js'
import { formatDate, parseDate } from './format.js'

export const MAX_AMOUNT = 100000000
export const MAX_NOTES = 250
export const FREQUENCIES = [['DAILY', 'Daily'], ['WEEKLY', 'Weekly'], ['MONTHLY', 'Monthly'], ['QUARTERLY', 'Every 3 months'], ['YEARLY', 'Yearly']]
export const EVERY = Object.fromEntries(FREQUENCIES)
export const TYPES = { EXPENSE: 'Expense', INCOME: 'Income', TRANSFER: 'Transfer' }
// how many times a month each comes round, on average
const PER_MONTH = { DAILY: 365 / 12, WEEKLY: 52 / 12, MONTHLY: 1, QUARTERLY: 1 / 3, YEARLY: 1 / 12 }
/** What recording one by hand is called. */
export const DONE = { EXPENSE: 'Mark paid', INCOME: 'Mark received', TRANSFER: 'Mark done' }

const pad = (n) => String(n).padStart(2, '0')
/** The day as the server takes it, from the phone's own date parts (toISOString would shift it in India). */
export const ymd = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const isActive = (r) => Number(r.status) === 1

/** Waiting on the person: one marked by hand that has come round, or an automatic one the server could not add (it stays on a past date). */
export function needsYou(r, now = new Date()) {
  if (!isActive(r)) return false
  const days = daysUntil(r.nextDueDate, now)
  return r.entryType === 'manual' ? days <= 0 : days < 0
}

export function whenText(date, now = new Date()) {
  const days = daysUntil(date, now)
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return days < 7 ? `In ${days} days` : formatDate(date)
}

export const doneWord = (r) => (r.entryType === 'manual' ? DONE[r.type] : 'Add now')
export const accountsText = (r) => [r.account?.name, r.toAccount?.name].filter(Boolean).join(' → ')

const byDate = (a, b) => a.nextDueDate.localeCompare(b.nextDueDate)

export function sectionsOf(rules, now = new Date()) {
  const active = rules.filter(isActive)
  return {
    waiting: active.filter((r) => needsYou(r, now)).sort(byDate),
    upcoming: active.filter((r) => !needsYou(r, now)).sort(byDate),
    paused: rules.filter((r) => !isActive(r))
  }
}

/** What goes out and comes in in an average month (active rules), and the next one that is not waiting. */
export function monthTotals(rules, now = new Date()) {
  const perMonth = (type) => Math.round(rules.filter((r) => isActive(r) && r.type === type).reduce((t, r) => t + Number(r.amount) * PER_MONTH[r.frequency], 0))
  return { out: perMonth('EXPENSE'), in: perMonth('INCOME'), next: sectionsOf(rules, now).upcoming[0] }
}

/** Everything one row shows. `money` formats an amount. */
export function rowView(r, money, now = new Date()) {
  const active = isActive(r)
  const sign = { INCOME: '+', EXPENSE: '−' }[r.type] || ''
  return {
    title: r.title,
    line: [EVERY[r.frequency], accountsText(r), r.entryType === 'manual' ? 'By hand' : 'Automatic'].filter(Boolean).join(' · '),
    amountText: `${sign}${money(Number(r.amount))}`,
    income: r.type === 'INCOME',
    when: active ? whenText(r.nextDueDate, now) : 'Paused',
    late: active && daysUntil(r.nextDueDate, now) < 0,
    icon: r.category?.icon || (r.type === 'TRANSFER' ? 'ArrowLeftRight' : 'RefreshCcw')
  }
}

// ---- the form ----

const formType = (form) => form.type.toLowerCase() // entryLogic names the kinds in lower case

/** Brings the form back to something valid: an account that cannot pay (an investment one for an expense) becomes the default, To never equals From and only a transfer has one. */
export const settleForm = (form, accounts) => {
  const { tab, ...rest } = settle({ ...form, tab: formType(form) }, accounts)
  return rest
}

export function emptyForm(accounts, now = new Date()) {
  return settleForm({ type: 'EXPENSE', title: '', amount: '', accountId: '', toAccountId: '', categoryId: '', frequency: 'MONTHLY', date: new Date(now.getFullYear(), now.getMonth(), now.getDate()), entryType: 'auto', notes: '' }, accounts)
}

export const formFrom = (r) => ({
  type: r.type,
  title: r.title,
  amount: String(Number(r.amount) || ''),
  accountId: r.account?.publicId || '',
  toAccountId: r.toAccount?.publicId || '',
  categoryId: r.category?.publicId || '',
  frequency: r.frequency,
  date: parseDate(r.nextDueDate),
  entryType: r.entryType,
  notes: r.notes || ''
})

/** The accounts to choose from; the rule's own From account stays choosable even when turned off or missing, and its To account only while it is a transfer. */
export function formAccounts(accounts, rule, type = rule?.type) {
  const own = [rule?.account, type === 'TRANSFER' && rule?.toAccount].filter(Boolean)
  const mine = new Set(own.map((a) => a.publicId))
  const list = accounts.map((a) => (mine.has(a.publicId) ? { ...a, keep: true } : a))
  const missing = own.filter((a) => !accounts.some((x) => x.publicId === a.publicId)).map((a) => ({ publicId: a.publicId, name: a.name, type: 'BANK', isActive: 1, keep: true }))
  return [...list, ...missing]
}

/** A change to the form. Only a new type or account can make the accounts not fit, so only those settle: typing a name never moves the account. */
export const patchForm = (form, patch, accounts) => {
  const next = { ...form, ...patch }
  return ('type' in patch || 'accountId' in patch || 'toAccountId' in patch) ? settleForm(next, accounts) : next
}

/** One pay result belongs to one date of one rule: after a pay the rule moves to its next date and the old words must not stay. */
export const payKey = (r) => `${r.publicId}|${r.nextDueDate}`

/** The category choices of a type, with the rule's own kept in even when the list lost it. */
export function categoryItems(grouped, type, rule) {
  const list = (grouped?.[type] || []).map((c) => ({ value: c.publicId || c.id, label: c.name }))
  const own = rule?.category
  if (own && rule.type === type && !list.some((o) => o.value === own.publicId)) list.push({ value: own.publicId, label: own.name })
  return list
}

/** The first thing wrong with the form, or ''. A new rule cannot start in the past; an existing one may sit on a late date. */
export function validate(form, rule = null, now = new Date()) {
  const title = form.title.trim()
  if (title.length < 3) return 'The name needs at least 3 letters.'
  if (title.length > 100) return 'The name can be up to 100 letters.'
  const amount = parseAmount(form.amount)
  if (amount === null) return 'Enter the amount as a number, for example 5000.'
  if (amount < 1) return 'The amount must be at least 1.'
  if (amount > MAX_AMOUNT) return 'The amount is too large.'
  if (!form.accountId) return 'Choose an account.'
  if (form.type === 'TRANSFER' && !form.toAccountId) return 'Choose the To account.'
  if (form.type !== 'TRANSFER' && !form.categoryId) return 'Choose a category.'
  if (!rule && ymd(form.date) < ymd(now)) return 'The start date is in the past.'
  if (form.notes.trim().length > MAX_NOTES) return `Notes can be up to ${MAX_NOTES} characters.`
  return ''
}

/** True when an edit changes nothing, so there is nothing to send. */
export function unchanged(form, rule) {
  const was = formFrom(rule)
  return ['type', 'accountId', 'toAccountId', 'categoryId', 'frequency', 'entryType'].every((k) => form[k] === was[k]) &&
    form.title.trim() === was.title && form.notes.trim() === was.notes &&
    parseAmount(form.amount) === Number(rule.amount) && ymd(form.date) === rule.nextDueDate
}

/** null until the form is valid. A new rule sends startDate; an edit sends nextDueDate only when it moved (the server counts later dates from it) and never status. */
export function saveRequest(form, rule = null, now = new Date()) {
  if (validate(form, rule, now)) return null
  const body = {
    title: form.title.trim(),
    amount: parseAmount(form.amount),
    type: form.type,
    frequency: form.frequency,
    accountId: form.accountId,
    toAccountId: form.type === 'TRANSFER' ? form.toAccountId : '',
    categoryId: form.categoryId,
    entryType: form.entryType,
    notes: form.notes.trim()
  }
  if (!rule) return { method: 'POST', path: '/recurring', body: { ...body, startDate: ymd(form.date) } }
  if (ymd(form.date) !== rule.nextDueDate) body.nextDueDate = ymd(form.date)
  return { method: 'PATCH', path: `/recurring/${rule.publicId}`, body }
}

// ---- the other actions ----

/** Adds the date the rule is due on; the server refuses a date that is not its current one, so a repeat cannot add twice. */
export const payRequest = (r) => ({ method: 'POST', path: `/recurring/${r.publicId}/pay`, body: { dueDate: r.nextDueDate } })
/** Says the status wanted, not "flip", so a request sent twice cannot undo itself. */
export const toggleRequest = (r) => ({ method: 'PATCH', path: `/recurring/${r.publicId}/toggle`, body: { status: isActive(r) ? 0 : 1 } })
export const deleteRequest = (r) => ({ method: 'DELETE', path: `/recurring/${r.publicId}`, body: undefined })
export const historyPath = (r) => `/recurring/${r.publicId}/history`

export const deleteLines = (r) => ({ title: `Delete ${r.title}?`, text: `${r.title} stops repeating. What it already added stays in Transactions.` })

/** The Dashboard's confirmation for a payment (kind 'recurring'). */
export const payLine = (p, money) => `${money(p.amount)} is added to ${p.accountName || 'its account'} as an expense dated today.`

/** Saving a new rule twice would make two, so it is not repeatable; pay, pause and delete are. */
export const failure = (err, repeatable) => actionFailure(err, repeatable, 'Recurring')
