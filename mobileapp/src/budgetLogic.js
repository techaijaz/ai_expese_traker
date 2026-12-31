// The Budget page, ported from the web (frontend/src/features/budget). Spent, percent and which spending counts
// (subcategories included) are the server's job; only wording, sums and the request bodies live here.
import { actionFailure } from './accountsLogic.js'
import { parseAmount } from './entryLogic.js'
import { iconFor, listPath, monthTitle } from './transactionsLogic.js'

export const MAX_LIMIT = 100000000
export const MAX_NOTES = 250
export const RECENT_SHOWN = 5

const pad = (n) => String(n).padStart(2, '0')
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/** GET /budget/performance?month=YYYY-MM */
export const budgetPath = (month) => `/budget/performance?month=${month.getFullYear()}-${pad(month.getMonth() + 1)}`

export const isCurrentMonth = (month, now = new Date()) => month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth()

/** Days left in the current month, today included (30 December = 2); null for any other month. */
export function daysLeft(month, now = new Date()) {
  if (!isCurrentMonth(month, now)) return null
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1
}

/** Highest percent first, as the web lists them; equal ones by name so the order does not jump. */
export const sortRows = (rows) => [...rows].sort((a, b) => (Number(b.percent) || 0) - (Number(a.percent) || 0) || String(a.categoryName).localeCompare(String(b.categoryName)))

/** Budgeted, spent and the gap; sums are rounded so float noise cannot show "Over ₹0". */
export function totalsOf(rows) {
  const budgeted = round2(rows.reduce((t, r) => t + (Number(r.budgetAmount) || 0), 0))
  const spent = round2(rows.reduce((t, r) => t + (Number(r.spentAmount) || 0), 0))
  const gap = round2(budgeted - spent)
  return { budgeted, spent, over: gap < 0, gap: Math.abs(gap) }
}

/** red only when the server says over (a rounded percent can lie), amber from 80%, the accent otherwise: the web's meter. */
export const meterTone = (percent, over) => (over ? 'red' : percent >= 80 ? 'amber' : 'accent')

/** Everything one row shows, from a server row. `money` formats an amount. */
export function rowView(row, month, money, now = new Date()) {
  const budget = Number(row.budgetAmount) || 0
  const spent = Number(row.spentAmount) || 0
  const gap = round2(budget - spent)
  const over = row.over ?? gap < 0
  const percent = Math.round(Number(row.percent) || 0)
  const days = daysLeft(month, now)
  const perDay = days && gap > 0 ? ` · ${money(Math.floor(gap / days))} a day left` : ''
  return {
    id: row.id,
    name: row.categoryName || 'Unknown',
    icon: iconFor({ categoryId: { icon: row.categoryIcon || 'Folder' } }),
    line: `${money(spent)} of ${money(budget)}${perDay}`,
    leftText: over ? `${money(-gap)} over` : `${money(gap)} left`,
    over,
    percent,
    meter: Math.max(0, Math.min(100, percent)),
    tone: meterTone(percent, over)
  }
}

/**
 * The Category choices of the form: every expense category. One whose money another budget already counts is disabled
 * with the reason in its label: it has a budget, its parent has one, or one of its subcategories has one.
 * Ids are the public ones the server takes. Categories carry parentId as { publicId, name } or null.
 */
export function categoryOptions(categories, budgets) {
  const has = new Set(budgets.map((b) => b.categoryId))
  const idOf = (c) => c.publicId || c.id
  return categories.map((c) => {
    const id = idOf(c)
    const parent = c.parentId
    const child = categories.find((k) => k.parentId?.publicId === id && has.has(idOf(k)))
    const why = has.has(id) ? 'has a budget' : parent && has.has(parent.publicId) ? `${parent.name} already counts it` : child ? `${child.name} has its own budget` : ''
    return { value: id, label: why ? `${c.name} (${why})` : c.name, disabled: Boolean(why) }
  })
}

/** An empty form, or one filled from a row. The amount is text, as it is typed. */
export const emptyForm = () => ({ categoryId: '', amount: '', notes: '' })
export const formFrom = (row) => ({ categoryId: row.categoryId, amount: String(Number(row.budgetAmount) || ''), notes: row.notes || '' })

/** The first thing wrong with the form, or '' when it can be sent. */
export function validate(form, { editing = false } = {}) {
  if (!editing && !form.categoryId) return 'Choose a category.'
  const amount = parseAmount(form.amount)
  if (amount === null) return 'Enter the monthly limit as an amount, for example 5000.'
  if (amount < 1) return 'The monthly limit must be at least 1.'
  if (amount > MAX_LIMIT) return 'The monthly limit is too large.'
  if (form.notes.trim().length > MAX_NOTES) return `Notes can be up to ${MAX_NOTES} characters.`
  return ''
}

/** True when an edit changes nothing, so there is nothing to send. */
export const unchanged = (form, row) => parseAmount(form.amount) === (Number(row.budgetAmount) || 0) && form.notes.trim() === (row.notes || '')

/**
 * null until the form is valid. An edit sends only what changed (a budget's category does not change),
 * so saving a note never writes the amount back.
 */
export function saveRequest(form, row = null) {
  if (validate(form, { editing: Boolean(row) })) return null
  const amount = parseAmount(form.amount)
  const notes = form.notes.trim()
  if (!row) return { method: 'POST', path: '/budget', body: { categoryId: form.categoryId, amount, notes } }
  return {
    method: 'PATCH',
    path: `/budget/${row.id}`,
    body: { ...(amount !== (Number(row.budgetAmount) || 0) && { amount }), ...(notes !== (row.notes || '') && { notes }) }
  }
}

export const deleteRequest = (row) => ({ method: 'DELETE', path: `/budget/${row.id}`, body: undefined })

/** The detail's recent spending: the category's expenses in that month (the server counts its subcategories). */
export const entriesPath = (row, month) => listPath(month, { type: 'expense', category: row.categoryId }, 1)

/** The words of the delete confirmation. */
export const deleteLines = (row, money) => ({
  title: `Delete ${row.categoryName} budget?`,
  text: `The ${money(row.budgetAmount)} monthly limit goes away. Your ${row.categoryName} spending stays in Transactions.`
})

export const monthLine = (month, now = new Date()) => {
  const days = daysLeft(month, now)
  return days ? `${days} ${days === 1 ? 'day' : 'days'} left in ${monthTitle(month).split(' ')[0]}` : ''
}

/** A save or delete that got no answer is safe to try again: a repeated Add gets "already has a budget", never a second one. */
export const failure = (err) => actionFailure(err, true, 'Budget')

export const emptyEntries = (month) => `No spending in ${monthTitle(month).split(' ')[0]} yet.`
