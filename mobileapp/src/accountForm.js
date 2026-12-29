// Add and Edit account, ported from the web (AddAccounts.jsx, schema/accountSchema.js). The server does the money:
// the opening-balance entry, the sign of a card's balance, the invested and current figures, the default flag.
// This file builds the request and checks what the web checks.
import { parseAmount } from './entryLogic.js'

export const NEW_TYPES = [['BANK', 'Bank'], ['CREDIT_CARD', 'Card'], ['WALLET', 'Wallet'], ['INVESTMENT', 'Invest']]
export const NETWORKS = [{ value: 'VISA', label: 'Visa' }, { value: 'RUPAY', label: 'RuPay' }, { value: 'MASTERCARD', label: 'Mastercard' }]
export const NEEDS_DIGITS = ['BANK', 'CREDIT_CARD']

export const canBeDefault = (type, network) => type !== 'INVESTMENT' && (type !== 'CREDIT_CARD' || network === 'RUPAY')

const text = (v) => (v === null || v === undefined ? '' : String(Number(v)))
const intText = (v) => (v === null || v === undefined || v === '' ? '' : String(v))

/** The empty form of a new account. Default unticked and no network chosen, as on the web. */
export const emptyForm = (type = 'BANK') => ({ type, name: '', accountNumber: '', balance: '', creditLimit: '', statementDay: '', dueDay: '', lastBillAmount: '', creditCardType: '', investedAmount: '', currentAmount: '', isDefault: false })

/** The form of an account being edited. `balance` stays '' until the opening balance has loaded: it is never today's balance. */
export const formFrom = (account, opening) => ({
  type: account.type,
  name: account.name || '',
  accountNumber: account.accountNumber || '',
  balance: opening === null || opening === undefined ? '' : text(opening),
  creditLimit: text(account.creditLimit),
  statementDay: intText(account.statementDay),
  dueDay: intText(account.dueDay),
  lastBillAmount: account.lastBillAmount === null || account.lastBillAmount === undefined ? '' : text(account.lastBillAmount),
  creditCardType: account.creditCardType || '',
  investedAmount: text(account.investedAmount),
  // only an investment has this; a card's negative balance must not leak into it
  currentAmount: account.type === 'INVESTMENT' ? text(account.currentAmount ?? account.balance) : '',
  isDefault: Number(account.isDefault) === 1
})

/** The type tab changed on a new account: what the new type cannot have is cleared, so nothing stale is sent. */
export function withType(form, type) {
  if (type === form.type) return form
  const next = { ...emptyForm(type), name: form.name, accountNumber: NEEDS_DIGITS.includes(type) ? form.accountNumber : '' }
  return { ...next, balance: type === 'INVESTMENT' ? '' : form.balance, creditLimit: type === 'CREDIT_CARD' ? form.creditLimit : '' }
}

/** The network changed: a default that the new network no longer allows is unticked. */
export function withNetwork(form, creditCardType) {
  return { ...form, creditCardType, isDefault: canBeDefault(form.type, creditCardType) ? form.isDefault : false }
}

const day = (s) => (/^\d{1,2}$/.test(s) && Number(s) >= 1 && Number(s) <= 31 ? Number(s) : null)
const blankOr = (s) => String(s ?? '').trim() === ''

/** Money: blank means 0 (or null when `nullable`); text that is not an amount is an error, never 0. */
const money = (s, nullable) => (blankOr(s) ? (nullable ? { value: null } : { value: 0 }) : (() => { const v = parseAmount(s, { allowZero: true }); return v === null ? { error: true } : { value: v } })())

const MONEY = ['balance', 'creditLimit', 'lastBillAmount', 'investedAmount', 'currentAmount']
const NULLABLE = ['lastBillAmount', 'currentAmount']
/** Whether a field differs from what is saved. Amounts compare as numbers: retyping 48,000 for 48000.00 is no change. */
export function changedKey(form, was, key) {
  if (!MONEY.includes(key)) return form[key] !== was[key]
  const a = money(form[key], NULLABLE.includes(key))
  const b = money(was[key], NULLABLE.includes(key))
  return a.error || b.error ? form[key] !== was[key] : a.value !== b.value
}

/**
 * The first thing wrong, as a sentence, or ''. On an edit only what changed is checked, so an old odd value cannot
 * block an unrelated edit (the 4 digits and the name are always checked, as on the web).
 */
export function validateAccount(form, { account, opening } = {}) {
  const openingLoaded = typeof opening === 'number'
  const edit = Boolean(account)
  const type = form.type
  const was = account ? formFrom(account, openingLoaded ? opening : null) : null // against what is saved, never against the form itself
  const changed = (key) => !edit || changedKey(form, was, key)
  const name = form.name.trim()
  if (type === 'CASH' && edit) { /* the name of Cash is not edited */ } else if (name.length < 2) return 'Name must be at least 2 characters'
  if (type !== 'CASH' && name.length > 50) return 'Name must be at most 50 characters'
  if (type !== 'CASH' && name.toLowerCase() === 'cash') return 'Account name can not be cash for this account type'
  if (NEEDS_DIGITS.includes(type) && !/^\d{4}$/.test(form.accountNumber)) return 'Enter exactly 4 digits.'
  const checks = type === 'INVESTMENT'
    ? [['investedAmount', 'Invested amount'], ['currentAmount', 'Current value']]
    : [['balance', type === 'CREDIT_CARD' ? 'Owed amount' : 'Balance'], ...(type === 'CREDIT_CARD' ? [['creditLimit', 'Credit limit'], ['lastBillAmount', 'The bill']] : [])]
  for (const [key, label] of checks) {
    if (type !== 'INVESTMENT' && key === 'balance' && edit && !openingLoaded) continue // not loaded: it is not saved
    if (changed(key) && money(form[key], key === 'lastBillAmount').error) return `${label} must be an amount, 0 or more.`
  }
  if (type === 'CREDIT_CARD') {
    const s = blankOr(form.statementDay)
    const d = blankOr(form.dueDay)
    if (!s && day(form.statementDay) === null) return 'Statement day must be from 1 to 31.'
    if (!d && day(form.dueDay) === null) return 'Due day must be from 1 to 31.'
    if (!s && d) return 'Due day is required if Statement day is provided'
    if (s && !d) return 'Statement day is required if Due day is provided'
  }
  return ''
}

/** The body of POST /accounts, from the active type only. A card's owed amount goes as a positive number. */
export function createRequest(form) {
  const type = form.type
  const investment = type === 'INVESTMENT'
  const card = type === 'CREDIT_CARD'
  const invested = money(form.investedAmount).value
  const current = blankOr(form.currentAmount) ? invested : money(form.currentAmount).value // blank "Value today" falls back to the invested amount
  return {
    method: 'POST',
    path: '/accounts',
    body: {
      name: form.name.trim(),
      type,
      balance: investment ? invested : money(form.balance).value,
      accountNumber: NEEDS_DIGITS.includes(type) ? form.accountNumber : '',
      isDefault: canBeDefault(type, form.creditCardType) && form.isDefault ? 1 : 0,
      creditLimit: card ? money(form.creditLimit).value : 0,
      creditCardType: card ? form.creditCardType || null : null,
      statementDay: card && !blankOr(form.statementDay) ? day(form.statementDay) : null,
      dueDay: card && !blankOr(form.dueDay) ? day(form.dueDay) : null,
      investedAmount: investment ? invested : 0,
      currentAmount: investment ? current : 0
    }
  }
}

/**
 * The body of PATCH /accounts/:id: only what changed, except the groups the server needs together. null when nothing changed.
 * `opening` is the opening balance as saved (null when it did not load): the balance is sent only when it is known and edited.
 */
export function editRequest(account, form, opening) {
  const was = formFrom(account, opening)
  const type = account.type
  const card = type === 'CREDIT_CARD'
  const investment = type === 'INVESTMENT'
  const body = {}
  const differs = (key) => changedKey(form, was, key)
  if (type !== 'CASH' && form.name.trim() !== account.name) body.name = form.name.trim()
  if (NEEDS_DIGITS.includes(type) && differs('accountNumber')) body.accountNumber = form.accountNumber
  if (!investment && opening !== null && opening !== undefined && differs('balance')) body.balance = money(form.balance).value
  if (card && differs('creditLimit')) body.creditLimit = money(form.creditLimit).value
  if (card && (differs('statementDay') || differs('dueDay'))) { // the server wants both days or neither
    body.statementDay = blankOr(form.statementDay) ? null : day(form.statementDay)
    body.dueDay = blankOr(form.dueDay) ? null : day(form.dueDay)
  }
  if (card && differs('lastBillAmount')) body.lastBillAmount = money(form.lastBillAmount, true).value
  if (investment && (differs('investedAmount') || differs('currentAmount'))) { // changing the invested figure moves the balance too, so both go
    body.investedAmount = money(form.investedAmount).value
    body.currentAmount = blankOr(form.currentAmount) ? body.investedAmount : money(form.currentAmount).value
  }
  if (card && differs('creditCardType')) {
    body.creditCardType = form.creditCardType || null
    if (Number(account.isDefault) === 1 && form.creditCardType !== 'RUPAY') body.isDefault = 0 // a default card must stay RuPay, or the server refuses
  }
  if (differs('isDefault') && canBeDefault(type, form.creditCardType)) body.isDefault = form.isDefault ? 1 : 0
  return Object.keys(body).length ? { method: 'PATCH', path: `/accounts/${account.publicId}`, body } : null
}
