// Editing an entry on the phone, with the same rules as the web (TransactionPopup + transactionFormUtils).
// The request carries only what the person changed, so notes, tags, status, the title and the time of day of an entry
// are never wiped by a form that did not show them. What an edit does to balances and people is the server's job.
import { ACTION_WORD, newForm, parseAmount, typeOf, hasExtras, hasTitle, titleFor, validate } from './entryLogic.js'
import { parseDate } from './format.js'
import { readEntry } from './transactionsLogic.js'

const idOf = (ref) => String((ref && typeof ref === 'object' ? ref.publicId || ref.id : ref) || '')
const DIRECTION = { REPAYMENT_OUT: 'REPAY_OUT', REPAYMENT_IN: 'REPAY_IN' }
const MONEY_OUT = { debt: ['LENT'], repayment: ['REPAY_OUT', 'REPAYMENT_OUT'] }
const pad = (n) => String(n).padStart(2, '0')
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const splitTags = (text) => String(text || '').split(',').map((t) => t.trim()).filter(Boolean)

/** Why an entry cannot be edited, or ''. The server refuses these as well; the button is only kept away. */
export function lockOf(txn) {
  const e = readEntry(txn)
  if (e.frozen) return 'This account was deleted, so this entry stays as it is and cannot be changed.'
  if (e.isEmi) return 'A loan EMI cannot be edited. Delete it to make the instalment due again, then pay it again.'
  if (e.type === 'repayment' && String(txn.title || '').startsWith('Prepayment - ')) return 'A loan prepayment cannot be edited.'
  return ''
}

/** The + form's fields, filled from a saved entry. `date` is the entry's own moment. */
export function formFromEntry(txn) {
  const type = String(txn.type || 'expense').toLowerCase()
  const personal = type === 'debt' || type === 'repayment'
  const debtType = String(txn.debtType || '').toUpperCase()
  return {
    ...newForm(),
    tab: personal ? 'debt' : type,
    kind: personal ? type : 'debt',
    direction: personal ? DIRECTION[debtType] || debtType : 'LENT',
    amount: String(Number(txn.amount)),
    date: parseDate(txn.date),
    categoryId: idOf(txn.categoryId),
    accountId: idOf(txn.accountId),
    toAccountId: idOf(txn.targetAccountId),
    partyId: idOf(txn.partyId),
    title: String(txn.title || ''),
    notes: String(txn.notes || ''),
    tags: Array.isArray(txn.tags) ? txn.tags.join(', ') : '',
    pending: Number(txn.pendingStatus) === 1
  }
}

/** The entry's own accounts stay choosable (marked inactive if they are) even when a new entry could not use them. */
export function ownAccounts(accounts, txn) {
  const own = new Set([idOf(txn.accountId), idOf(txn.targetAccountId)])
  return accounts.map((a) => (own.has(a.publicId) ? { ...a, keep: true, inactive: Number(a.isActive ?? 1) === 0 } : a))
}

/** What the entry did to one account (negative: took money out). Editing frees that up again, as the server counts it. */
export function entryEffectOn(txn, accountId) {
  if (!txn || !accountId) return 0
  const amount = Number(txn.amount) || 0
  const type = String(txn.type || '').toLowerCase()
  const debtType = String(txn.debtType || '').toUpperCase()
  let effect = 0
  if (idOf(txn.accountId) === String(accountId)) effect += type === 'expense' || type === 'transfer' || (MONEY_OUT[type] || []).includes(debtType) ? -amount : amount
  if (type === 'transfer' && idOf(txn.targetAccountId) === String(accountId)) effect += amount
  return effect
}

/** What can be spent from the chosen account, counting what this entry already took; null when it is not known. */
export function availableForEdit(available, txn, accountId) {
  return available === null ? null : Math.round((available - entryEffectOn(txn, accountId)) * 100) / 100
}

/** Which parts of the form differ from the saved entry. Amounts are compared as numbers, so 450 and "450.00" are the same. */
export function changedFields(form, txn) {
  const was = formFromEntry(txn)
  const type = typeOf(form)
  const typeChanged = type !== typeOf(was)
  const out = new Set()
  if (typeChanged) out.add('type')
  if (parseAmount(form.amount) !== parseAmount(was.amount)) out.add('amount')
  if (dayKey(form.date) !== dayKey(was.date)) out.add('date')
  if (form.accountId !== was.accountId) out.add('account')
  if (type === 'transfer' && (typeChanged || form.toAccountId !== was.toAccountId)) out.add('to')
  if ((type === 'expense' || type === 'income') && (typeChanged || form.categoryId !== was.categoryId)) out.add('category')
  if ((type === 'debt' || type === 'repayment') && (typeChanged || form.partyId !== was.partyId)) out.add('person')
  if ((type === 'debt' || type === 'repayment') && (typeChanged || form.direction !== was.direction)) out.add('direction')
  if (hasTitle(form) && form.title.trim() !== was.title.trim()) out.add('title')
  if (hasExtras(form)) {
    if (form.notes.trim() !== was.notes.trim()) out.add('notes')
    if (splitTags(form.tags).join('|') !== splitTags(was.tags).join('|')) out.add('tags')
    if (form.pending !== was.pending) out.add('pending')
  }
  return out
}

/** The day picked, at the entry's own time of day, so the order of that day's entries does not jump. */
export function withDay(original, picked) {
  return new Date(picked.getFullYear(), picked.getMonth(), picked.getDate(), original.getHours(), original.getMinutes(), original.getSeconds(), original.getMilliseconds())
}

const MOVE = { LENT: 1, BORROWED: -1, REPAY_IN: -1, REPAY_OUT: 1 }

/** What the saved entry already did to this person's balance (0 for another person), so the closed-person warning judges only the change. */
export function alreadyMoved(txn, partyId) {
  if (!txn || !partyId || idOf(txn.partyId) !== String(partyId)) return 0
  const debtType = String(txn.debtType || '').toUpperCase()
  return (MOVE[DIRECTION[debtType] || debtType] || 0) * (Number(txn.amount) || 0)
}

/** True when the saved entry has notes, tags or Pending status, so the form opens with them showing. */
export const hasExtrasSaved = (txn) => Boolean(txn && (txn.notes || (Array.isArray(txn.tags) && txn.tags.length) || Number(txn.pendingStatus) === 1))

/** The PATCH body: only what changed (everything the new type needs when the type changed). null when nothing changed. */
export function editBody(form, txn, { names } = {}) {
  const changed = changedFields(form, txn)
  if (!changed.size) return null
  const was = formFromEntry(txn)
  const type = typeOf(form)
  const body = {}
  if (changed.has('type')) body.type = type
  if (changed.has('amount')) body.amount = parseAmount(form.amount)
  if (changed.has('date')) body.date = withDay(was.date, form.date).toISOString()
  if (changed.has('account')) body.accountId = form.accountId
  if (changed.has('to')) body.targetAccountId = form.toAccountId
  if (changed.has('category')) body.categoryId = form.categoryId
  else if (changed.has('type') && type !== 'expense' && type !== 'income') body.categoryId = null
  if (changed.has('person')) body.partyId = form.partyId
  if (changed.has('direction')) body.debtType = form.direction
  if (changed.has('title')) body.title = titleFor(form, names)
  if (changed.has('notes')) body.notes = form.notes.trim()
  if (changed.has('tags')) body.tags = splitTags(form.tags)
  if (changed.has('pending')) body.pendingStatus = form.pending ? 1 : 0
  return body
}

/**
 * The first thing wrong with an edited form, or ''. `accounts` already has the entry's own accounts marked (ownAccounts).
 * An entry that never had a category (an opening balance) does not need one.
 */
export function validateEdit(form, txn, accounts) {
  const keepsNone = typeOf(form) === typeOf(formFromEntry(txn)) && !idOf(txn.categoryId)
  return validate(keepsNone ? { ...form, categoryId: form.categoryId || 'none' } : form, accounts)
}

/** The request for the chosen changes, or null when there are none. */
export function editRequest(form, txn, opts) {
  const body = editBody(form, txn, opts)
  return body ? { method: 'PATCH', path: `/transactions/${txn.publicId || txn.id}`, body } : null
}

/** The word on the button: "Update expense", or why it is off. */
export const updateLabel = (form, txn) => (changedFields(form, txn).size ? `Update ${ACTION_WORD[typeOf(form)]}` : 'Nothing changed yet')

/** The category an entry already has stays choosable even if it was deleted since; same for its person. */
export function withOwn(options, value, name) {
  return !value || !name || options.some((o) => o.value === value) ? options : [...options, { value, label: name }]
}

// ---- the calendar ----

/** A month as rows of seven: null for the empty cells before the 1st and after the last day. */
export function monthGrid(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
}
