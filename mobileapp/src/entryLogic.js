// The + form, ported from the web's TransactionPopup (create only). What a saved entry does to balances, people and
// loans is the server's job; this file only builds the request, checks what the server would refuse for plain
// reasons, and keeps the form consistent when the type or direction changes.
import { formatDate } from './format.js'

// api.js has no timeout; a hung save must not trap the person in the sheet. It then counts as "no answer".
export const SAVE_WAIT_MS = 30000
export const withTimeout = (promise) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('Timed out'), { status: 0 })), SAVE_WAIT_MS))])

export const ENTRY_SAVED = 'capistat:entry-saved' // DeviceEventEmitter name; Dashboard and Transactions listen

export const TABS = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['debt', 'Debt']]
export const LOAN_OPTIONS = [{ value: 'LENT', label: 'Lent' }, { value: 'BORROWED', label: 'Borrowed' }]
export const REPAY_OPTIONS = [{ value: 'REPAY_IN', label: 'Received' }, { value: 'REPAY_OUT', label: 'Paid back' }]
export const FIRST_DIRECTION = { debt: 'LENT', repayment: 'REPAY_IN' }
export const MAX_AMOUNT = 1e12
export const DAY_CHOICES = 7

export const ACTION_WORD = { expense: 'expense', income: 'income', transfer: 'transfer', debt: 'loan', repayment: 'repayment' }

/** The type the server gets: the Debt tab holds two kinds, a new loan (`debt`) and a repayment. */
export const typeOf = (form) => (form.tab === 'debt' ? form.kind : form.tab)

/** Which optional parts the form shows for this type; what is hidden is not sent, so a value typed on another tab cannot leak in. */
export const hasTitle = (form) => typeOf(form) !== 'debt' && typeOf(form) !== 'repayment'
export const hasExtras = (form) => typeOf(form) === 'expense' || typeOf(form) === 'income'

/** Where the money goes or comes from: From (transfer), Account (money leaves), Add to (money comes in). */
export const accountLabelOf = (form) => (typeOf(form) === 'transfer' ? 'From' : paysOut(form) ? 'Account' : 'Add to')

/** The word on the Save button. */
export const saveLabel = (form) => `Save ${ACTION_WORD[typeOf(form)]}`

export function newForm() {
  return { tab: 'expense', kind: 'debt', direction: 'LENT', amount: '', daysAgo: 0, categoryId: '', accountId: '', toAccountId: '', partyId: '', title: '', notes: '', tags: '', pending: false }
}

/** Money leaves the account: an expense, a loan given, a loan paid back. */
export const paysOut = (form) => {
  const type = typeOf(form)
  return type === 'expense' || (type === 'debt' && form.direction === 'LENT') || (type === 'repayment' && form.direction === 'REPAY_OUT')
}

/** GET /accounts sends each account's id as `id` (no `publicId`); every list and payload here uses `publicId`. */
export const withPublicIds = (accounts) => (Array.isArray(accounts) ? accounts : []).map((a) => ({ ...a, publicId: a.publicId || a.id }))

// `keep` marks the account an entry being edited already uses: it stays choosable even if it was turned off since
const usable = (a) => a && !a.isDeleted && (a.keep || Number(a.isActive ?? 1) === 1)
const spendable = (a) => a.type !== 'INVESTMENT' || a.keep

/** Accounts the money can come from or go to. Investment accounts cannot pay out; the server refuses them. */
export const fromAccounts = (accounts, form) => (accounts || []).filter((a) => usable(a) && (!paysOut(form) || spendable(a)))
/** Transfer destination: anything usable except the source. */
export const toAccounts = (accounts, form) => (accounts || []).filter((a) => usable(a) && a.publicId !== form.accountId)

const defaultAccountId = (accounts, form) => {
  const list = fromAccounts(accounts, form)
  const picked = list.find((a) => a.isDefault)
  // only a default that cannot pay (an investment account) falls back to the first one; with no default the person chooses
  return (picked || ((accounts || []).some((a) => usable(a) && a.isDefault) ? list[0] : undefined))?.publicId || ''
}

/**
 * Brings the form back to something valid after any change: an account that no longer fits (an investment account
 * once money pays out) is replaced by the default, an empty one gets the default, a "To" equal to "From" is cleared.
 */
export function settle(form, accounts) {
  const fits = fromAccounts(accounts, form).some((a) => a.publicId === form.accountId)
  const accountId = fits ? form.accountId : defaultAccountId(accounts, form)
  const toFits = form.tab === 'transfer' && toAccounts(accounts, { ...form, accountId }).some((a) => a.publicId === form.toAccountId)
  return { ...form, accountId, toAccountId: toFits ? form.toAccountId : '' }
}

export function withTab(form, tab) {
  if (tab === form.tab) return form
  // an expense category is not an income one, so the category starts again; the Debt tab opens on its first direction
  return { ...form, tab, categoryId: '', direction: tab === 'debt' ? FIRST_DIRECTION[form.kind] : form.direction }
}

export function withKind(form, kind) {
  return kind === form.kind ? form : { ...form, kind, direction: FIRST_DIRECTION[kind] }
}

/** Plain strict parse (zero only with allowZero, for a balance): "1,500" is 1500, "12.345" and "1e3" are refused, more than a trillion is refused. null when it is not an amount. */
export function parseAmount(text, { allowZero = false } = {}) {
  const raw = String(text ?? '').trim()
  // commas only as real grouping (1,500 or 1,00,000); a decimal comma (12,50) must not become 1250
  if (!/^(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d{0,2})?$/.test(raw)) return null
  const clean = raw.replace(/,/g, '')
  const value = Number(clean)
  return (allowZero ? value >= 0 : value > 0) && value <= MAX_AMOUNT ? value : null
}

/** What the person can still spend from an account, or null when it is not known (a card with no credit limit). */
export function availableOf(account) {
  if (!account) return null
  const balance = Number(account.balance) || 0
  if (account.type === 'CREDIT_CARD') {
    const limit = Number(account.creditLimit) || 0
    return limit > 0 ? limit + balance : null
  }
  return balance
}

/** Today, Yesterday, then the earlier days. `daysAgo` 0 means "now" when saved; an earlier day is that day's midnight. */
export function dayChoices(now = new Date(), count = DAY_CHOICES) {
  return Array.from({ length: count }, (_, n) => ({ value: n, label: n === 0 ? 'Today' : n === 1 ? 'Yesterday' : formatDate(entryDate(n, now)) }))
}

export function entryDate(daysAgo, now = new Date()) {
  return daysAgo === 0 ? now : new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo)
}

const splitTags = (text) => String(text || '').split(',').map((t) => t.trim()).filter(Boolean)
const TITLE_MIN = 2
const TITLE_MAX = 100
const NOTES_MAX = 500
const titleOk = (s) => s.length >= TITLE_MIN && s.length <= TITLE_MAX

/** The title the server needs (2 to 100 characters): what was typed, else the category or person, else a plain word. */
export function titleFor(form, names = {}) {
  const typed = hasTitle(form) ? form.title.trim() : ''
  if (typed) return typed
  const type = typeOf(form)
  const source = type === 'expense' || type === 'income' ? names.category : type === 'transfer' ? '' : names.party
  const name = String(source || '').trim()
  if (titleOk(name)) return name
  return form.tab === 'transfer' ? 'Transfer' : 'Transaction'
}

/** The first thing wrong with the form as a sentence, or ''. The server still has the last word (balance, inactive, investment). */
export function validate(form, accounts) {
  const type = typeOf(form)
  if (parseAmount(form.amount) === null) return 'Enter an amount above 0, with at most 2 decimals.'
  if (!form.accountId) return type === 'transfer' ? 'Choose the account to move money from.' : 'Choose an account.'
  if (type === 'transfer') {
    if (!form.toAccountId) return 'Choose the account to move money to.'
    if (form.toAccountId === form.accountId) return 'Choose two different accounts.'
  }
  if ((type === 'expense' || type === 'income') && !form.categoryId) return 'Choose a category.'
  if ((type === 'debt' || type === 'repayment') && !form.partyId) return 'Choose a person.'
  const typed = hasTitle(form) ? form.title.trim() : ''
  if (typed && !titleOk(typed)) return `The title must be ${TITLE_MIN} to ${TITLE_MAX} characters.`
  if (hasExtras(form) && form.notes.length > NOTES_MAX) return `Notes can be at most ${NOTES_MAX} characters.`
  if (accounts && !fromAccounts(accounts, form).some((a) => a.publicId === form.accountId)) return 'Choose another account.'
  return ''
}

/** The POST body, built from the active type only so a stale category or person from another tab cannot leak in. */
export function buildPayload(form, { now = new Date(), names } = {}) {
  const type = typeOf(form)
  const body = {
    date: entryDate(form.daysAgo, now).toISOString(),
    accountId: form.accountId,
    type,
    amount: parseAmount(form.amount),
    title: titleFor(form, names),
    categoryId: type === 'expense' || type === 'income' ? form.categoryId : null,
    notes: hasExtras(form) ? form.notes.trim() : '',
    tags: hasExtras(form) ? splitTags(form.tags) : [],
    pendingStatus: hasExtras(form) && form.pending ? 1 : 0
  }
  if (type === 'transfer') body.targetAccountId = form.toAccountId
  if (type === 'debt' || type === 'repayment') {
    body.partyId = form.partyId
    body.debtType = form.direction
  }
  return body
}

/**
 * What a failed save means. Only a 4xx is a definite "no": the form stays as it is. With no answer, a timeout or a
 * 5xx the entry may have been saved, and there is no way to ask the server, so the person is told to check first.
 */
export function saveFailure(err) {
  const status = Number(err?.status) || 0
  if (status === 422) return { saved: false, message: 'Some details are not valid. Check the amount, date and title, then try again.' }
  if (status >= 400 && status < 500 && status !== 401) return { saved: false, message: err.message || 'This entry could not be saved.' }
  return { saved: 'unknown', message: 'Could not confirm that this was saved. Check Transactions before saving again.' }
}

/** People for the Debt tab: open first, closed ones last and marked. */
export function personOptions(people, formatAmount) {
  const label = (p) => (p.isNpa && !/\((NPA|Closed)( \d+)?\)$/.test(p.name) ? `${p.name} (closed)` : p.name)
  const hint = (p) => {
    const owes = Number(p.netDebt) || 0
    return owes > 0 ? `owes you ${formatAmount(owes)}` : owes < 0 ? `you owe ${formatAmount(-owes)}` : 'no balance'
  }
  return [...(people || [])]
    .sort((a, b) => Number(Boolean(a.isNpa)) - Number(Boolean(b.isNpa)))
    .map((p) => ({ value: p.publicId, label: `${label(p)} · ${hint(p)}`, name: p.name, person: p }))
}

/** One plain sentence on what the chosen direction does to the account and to the person (same words as the web). */
export function directionSentence(debtType, name, netDebt) {
  const balance = Number(netDebt) || 0
  const them = name || 'them'
  const outgoing = (head) => `${head} Your account goes down.${name ? (balance < 0 ? ` What you owe ${name} goes down.` : ` ${name} will owe you more.`) : ''}`
  const incoming = (head) => `${head} Your account goes up.${name ? (balance > 0 ? ` What ${name} owes you goes down.` : ` You will owe ${name} more.`) : ''}`
  switch (debtType) {
    case 'LENT': return outgoing(`You give ${them} money.`)
    case 'REPAY_OUT': return outgoing(`You pay ${them} back.`)
    case 'BORROWED': return incoming(name ? `${name} gives you money.` : 'They give you money.')
    case 'REPAY_IN': return incoming(name ? `${name} pays you back.` : 'They pay you back.')
    default: return ''
  }
}

const MOVE = { LENT: 1, BORROWED: -1, REPAY_IN: -1, REPAY_OUT: 1 }

/**
 * A warning when the entry adds money to a closed person (their balance is not in net worth), else ''.
 * `already` is what an entry being edited has already done to this person, so an edit is judged by what it changes.
 */
export function closedNote(person, direction, amountText, formatAmount, already = 0) {
  const amount = parseAmount(amountText)
  if (!person?.isNpa || amount === null) return ''
  const move = (MOVE[direction] || 0) * amount - already
  const owes = Number(person.netDebt) || 0
  const away = (owes >= 0 && move > 0) || (owes <= 0 && move < 0)
  if (!away) return ''
  const sum = formatAmount(Math.abs(move))
  return move > 0
    ? `${person.name} is closed. Putting ${sum} here lowers your net worth by ${sum}.`
    : `${person.name} is closed. Taking ${sum} here raises your net worth by ${sum}.`
}
