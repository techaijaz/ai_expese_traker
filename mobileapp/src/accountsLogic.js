// The Accounts page, ported from the web (frontend/src/features/accounts: accountColour.js, accountHelpers.js, AccountRow.jsx).
// Reading and wording only; what an account does to money is the server's job.
import { parseAmount, withPublicIds } from './entryLogic.js'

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
    kind: card ? 'pay' : investment ? 'add' : 'transfer',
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

// ---- the buttons: Transfer, Pay bill, Add money, Correct balance, Update value, default, active, delete ----

const SPENDABLE = ['CASH', 'BANK', 'WALLET'] // accounts a bill or an investment top-up can be paid from
const usableAccount = (a) => a && !a.isDeleted && isActive(a)
export const MOVES = {
  transfer: { label: 'Transfer', pick: 'To', title: 'Funds Transfer', done: 'Money moved', submit: 'Move money' },
  pay: { label: 'Pay bill', pick: 'Pay from', title: 'Card bill payment', done: 'Bill paid' },
  add: { label: 'Add money', pick: 'From', title: 'Funds Transfer', done: 'Money added' }
}

/** The other account of a move. A transfer goes to anything but a card; a bill or an investment top-up comes from cash, bank or wallet. */
export function moveChoices(accounts, account, kind) {
  return (accounts || []).filter((a) => usableAccount(a) && a.publicId !== account.publicId && (kind === 'transfer' ? a.type !== 'CREDIT_CARD' : SPENDABLE.includes(a.type)))
}

/** The web preselects the default account, else the first. A bill starts at what is owed. */
export function moveStart(accounts, account, kind) {
  const choices = moveChoices(accounts, account, kind)
  const owed = owedOn(account)
  return { other: (choices.find((a) => Number(a.isDefault) === 1) || choices[0])?.publicId || '', amount: kind === 'pay' && owed ? String(owed) : '' }
}

/** The request of a move. For a bill or a top-up this account is the target. null while the amount is not one. */
export function moveRequest(kind, account, otherId, amountText) {
  const amount = parseAmount(amountText)
  if (amount === null || !otherId) return null
  const [accountId, targetAccountId] = kind === 'transfer' ? [account.publicId, otherId] : [otherId, account.publicId]
  return { method: 'POST', path: '/accounts/transfer-funds', body: { accountId, targetAccountId, amount, title: MOVES[kind].title } }
}

/** What Correct balance (or Update value, for an investment) starts from, how it reads, and its request. A card is written as what is owed. */
export function balanceView(account, text, formatAmount) {
  const investment = account.type === 'INVESTMENT'
  const card = account.type === 'CREDIT_CARD'
  const now = investment ? Number(account.balance || 0) : card ? owedOn(account) : Number(account.balance || 0)
  const value = parseAmount(text, { allowZero: true })
  const changed = value !== null && value !== now
  const difference = value === null ? 0 : (card ? -1 : 1) * (value - now)
  let hint = 'No change yet.'
  if (changed && investment) hint = `Gain becomes ${formatAmount(value - Number(account.investedAmount || 0))}. No entry is added.`
  else if (changed) hint = `A \"Balance Correction\" entry of ${difference > 0 ? '+' : ''}${formatAmount(difference)} will be added. Old entries stay as they are, and reports do not count it as income or spending.`
  const request = !changed ? null : investment
    ? { method: 'PATCH', path: `/accounts/${account.publicId}`, body: { currentAmount: value } }
    : { method: 'POST', path: `/accounts/${account.publicId}/correct-balance`, body: { balance: value } }
  return { start: String(now), changed, hint, request, done: investment ? 'Value updated' : 'Balance corrected' }
}

/** The menu under ⋯, with the web's rules: a card is default only if RuPay, an investment never, Cash cannot be inactive or deleted. */
export function menuFor(account) {
  const active = isActive(account)
  const card = account.type === 'CREDIT_CARD'
  const canDefault = active && Number(account.isDefault) !== 1 && account.type !== 'INVESTMENT' && (!card || account.creditCardType === 'RUPAY')
  const removable = account.type !== 'CASH'
  return [
    ['details', 'Details and entries'],
    ...(account.type === 'CASH' ? [['edit', 'Edit']] : []),
    ...(canDefault ? [['default', 'Set as default']] : []),
    ...(removable ? [['inactive', 'Set inactive']] : []),
    ...(removable ? [['delete', 'Delete']] : [])
  ]
}

export const patchRequest = (account, body) => ({ method: 'PATCH', path: `/accounts/${account.publicId}`, body })
export const deleteRequest = (account) => ({ method: 'DELETE', path: `/accounts/${account.publicId}`, body: undefined })

/** The lines of the delete sheet. `recurring` is null when the count could not be loaded: then the line is left out. */
export function deleteLines(account, formatAmount, recurring) {
  return [
    `Balance ${formatAmount(Number(account.balance || 0))} will leave your net balance.`,
    recurring > 0 ? (recurring === 1 ? '1 recurring payment uses this account. It will be paused.' : `${recurring} recurring payments use this account. They will be paused.`) : '',
    'Past transactions stay in your history.'
  ].filter(Boolean)
}

/** How many active recurring payments use the account (the server pauses them either way). */
export const recurringUsing = (tasks, account, status = 1) => (Array.isArray(tasks) ? tasks.filter((t) => Number(t.status) === status && [t.account, t.toAccount].some((a) => (a?.publicId || a?.id) === account.publicId)).length : null)

/** The end of the message after an account is turned off (its active repeating payments are paused) or on (the paused ones stay paused). '' when there are none or the list is unknown. */
export function pausedNote(tasks, account, activating) {
  const n = recurringUsing(tasks, account, activating ? 0 : 1)
  if (!n) return ''
  const base = `. ${n} repeating ${n === 1 ? 'payment' : 'payments'} using it ${n === 1 ? 'is' : 'are'} paused.`
  return activating ? `${base} Resume ${n === 1 ? 'it' : 'them'} from Recurring.` : base
}

/**
 * What a failed action means. A repeated move would move the money twice, so with no answer it says to check first;
 * a balance, a flag or a delete sets a value, so trying again is safe.
 */
export function actionFailure(err, repeatable, where = 'Transactions') {
  const status = Number(err?.status) || 0
  const text = String(err?.message || '')
  if (status === 422) return /ValidationError|^\"/.test(text) || !text ? 'Some details are not valid. Check them and try again.' : text
  if (status >= 400 && status < 500 && status !== 401) return text || 'This could not be done.'
  return repeatable ? 'Could not reach the server. Try again.' : `Could not confirm that this was saved. Check ${where} before trying again.`
}
