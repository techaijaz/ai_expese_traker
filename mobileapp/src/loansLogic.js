// The Loans page, ported from the web (frontend/src/features/loans). What each row says, the totals, the rules of the forms and
// every request body live here; the schedule, the balance and the lock on terms are the server's job.
import { actionFailure } from './accountsLogic.js'
import { daysUntil } from './dashboardLogic.js'
import { availableOf, fromAccounts, parseAmount, withDay } from './entryLogic.js'
import { formatDate, parseDate } from './format.js'
import { ymd } from './recurringLogic.js'

export const LOAN_TYPES = { HOME: 'Home', CAR: 'Car', PERSONAL: 'Personal', EDUCATION: 'Education', BUSINESS: 'Business', OTHER: 'Other' }
const MAX_MONEY = 1e12
const SHOWN = 6
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The monthly payment for a loan, as the bank works it out. */
export const emiOf = (principal, rate, months) => {
  const r = rate / 1200
  if (!(principal > 0) || !(months > 0)) return 0
  return r ? (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1) : principal / months
}

// ---- people (lend and borrow) ----

/** What the person owes you: above zero they owe you, below zero you owe them. */
export const owed = (party) => Number(party.netDebt) || 0

/** The rows of the People list, biggest first. A closed one (bad debt, or a loan you stopped counting) is marked and not counted. */
export function peopleRows(parties, money) {
  return parties
    .filter((p) => owed(p) !== 0)
    .sort((a, b) => Math.abs(owed(b)) - Math.abs(owed(a)))
    .map((p) => {
      const value = owed(p)
      const closed = Boolean(p.isNpa)
      const words = value > 0 ? 'Owes you' : 'You owe'
      const note = closed ? `${words}, not counted${p.closedAt ? ` · closed ${formatDate(p.closedAt)}` : ''}` : words
      return { publicId: p.publicId, name: p.name, amount: money(Math.abs(value)), tone: value > 0 ? 'green' : 'red', badge: closed ? (value > 0 ? 'Bad debt' : 'Closed') : '', line: note }
    })
}

export function peopleTotals(parties) {
  const sum = (test) => parties.filter(test).reduce((t, p) => t + Math.abs(owed(p)), 0)
  return {
    owedToYou: sum((p) => !p.isNpa && owed(p) > 0),
    youOwe: sum((p) => !p.isNpa && owed(p) < 0),
    badDebt: sum((p) => p.isNpa && owed(p) > 0),
    closedOwe: sum((p) => p.isNpa && owed(p) < 0)
  }
}

export function notCountedText(totals, money) {
  const parts = [totals.badDebt > 0 && `bad debt ${money(totals.badDebt)}`, totals.closedOwe > 0 && `closed, you owed ${money(totals.closedOwe)}`].filter(Boolean)
  return parts.length ? `Not counted: ${parts.join(' · ')}` : ''
}

// ---- bank loans ----

const isOpen = (loan) => loan.status !== 'CLOSED'

export function bankTotals(loans) {
  const open = loans.filter(isOpen)
  return { left: open.reduce((t, l) => t + Number(l.outstandingBalance), 0), emis: open.reduce((t, l) => t + Number(l.emiAmount), 0) }
}

/** Open loans first, the one with the nearest EMI at the top. */
export const sortLoans = (loans) =>
  [...loans].sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)) || String(a.nextDueDate || '').localeCompare(String(b.nextDueDate || '')))

export function bankRowView(loan, money, now = new Date()) {
  if (!isOpen(loan)) return { title: loan.bankName, line: 'Paid off', amount: '—', sub: '', late: false, progress: 100, closed: true }
  const principal = Number(loan.principal)
  const paidOff = principal > 0 ? Math.round(((principal - Number(loan.outstandingBalance)) / principal) * 100) : 0
  return {
    title: loan.bankName,
    line: `${money(Number(loan.emiAmount))} a month · next ${formatDate(loan.nextDueDate)}`,
    amount: money(Number(loan.outstandingBalance)),
    sub: `${loan.emisLeft} left`,
    late: daysUntil(loan.nextDueDate, now) < 0,
    progress: Math.min(100, Math.max(0, paidOff)),
    closed: false
  }
}

export function detailView(loan, money) {
  const account = loan.associatedAccountId
  const open = isOpen(loan)
  return {
    title: open ? money(Number(loan.outstandingBalance)) : 'Paid off',
    subtitle: [open && 'left to pay', `${money(Number(loan.principal))} at ${loan.interestRate}%`, LOAN_TYPES[loan.loanType], account && `${account.name}${account.deleted ? ' (deleted)' : ''}`].filter(Boolean).join(' · ')
  }
}

/** The EMI that will really be paid next: the earliest one still pending. */
export const nextPending = (schedule) => [...schedule].filter((s) => s.status === 'PENDING').sort((a, b) => a.installmentNo - b.installmentNo)[0]

export function scheduleView(schedule, all, money, now = new Date()) {
  const paid = schedule.filter((s) => s.status === 'PAID').length
  const pending = schedule.filter((s) => s.status !== 'PAID')
  const shown = all ? schedule : pending.slice(0, SHOWN)
  const lineOf = (s) => {
    if (s.status === 'PAID') return s.paidBefore ? 'Paid before it was added here' : 'Paid'
    return daysUntil(s.dueDate, now) < 0 ? 'Late' : `${money(Number(s.interestComponent))} interest`
  }
  return {
    heading: `EMIs · ${paid} of ${schedule.length} paid`,
    rows: shown.map((s) => ({ key: s.publicId, title: `EMI ${s.installmentNo} · ${formatDate(s.dueDate)}`, amount: money(Number(s.emiAmount)), line: lineOf(s), paid: s.status === 'PAID', late: s.status !== 'PAID' && daysUntil(s.dueDate, now) < 0 })),
    showAll: !all && schedule.length > shown.length ? `Show all ${schedule.length} EMIs` : ''
  }
}

// ---- Pay EMI ----

/** Accounts an EMI can be paid from (money goes out: not investments, not turned off). */
export const payAccounts = (accounts) => fromAccounts(accounts, { tab: 'debt', kind: 'repayment', direction: 'REPAY_OUT' })

/** The loan's own account if it can pay, else the default one; with neither the person chooses. */
export function payDefault(list, loan) {
  const own = loan?.associatedAccountId?.id
  return (list.find((a) => a.publicId === own) || list.find((a) => a.isDefault))?.publicId || ''
}

export const payRequest = (next, accountId) => ({ method: 'POST', path: '/formal-loans/pay-emi', body: { scheduleId: next.publicId, accountId } })
/** One pay result belongs to one installment of one loan: after a pay the next one is a new question. */
export const payKey = (loan, next) => `${loan.publicId}|${next.publicId}`
export const payLine = (next, money) => `EMI ${next.installmentNo} (due ${formatDate(next.dueDate)}) of ${money(Number(next.emiAmount))} is added as a repayment dated today.`

/** A warning only: the phone's balance may be old and the server decides. Nothing is said when the room is not known. */
export function shortNote(account, amount, money) {
  const room = availableOf(account)
  if (room === null || !(amount > room)) return ''
  return `${account.name} has ${money(room)}, less than ${money(amount)}. Choose another account or add money first.`
}

// ---- Prepay ----

export function prepayCheck(text, left, money) {
  if (!String(text ?? '').trim()) return { value: 0, problem: '', ok: false }
  const value = parseAmount(text)
  if (value === null) return { value: 0, problem: 'Enter an amount like 5000.', ok: false }
  if (value < 1) return { value, problem: 'The amount must be at least 1.', ok: false }
  if (value > left) return { value, problem: `That is more than the ${money(left)} left.`, ok: false }
  return { value, problem: '', ok: true }
}

export function simulateRequest(loan, value) {
  if (!(value >= 1) || value > Number(loan.outstandingBalance)) return null
  return { method: 'POST', path: '/formal-loans/simulate-prepayment', body: { loanId: loan.publicId, extraAmount: value } }
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** Why the date cannot be used, or ''. A prepayment cannot be dated ahead. */
export const prepayDateProblem = (date, now = new Date()) => (date && startOfDay(date) > startOfDay(now) ? 'The date cannot be in the future.' : '')

export function prepayRequest(loan, { amount, accountId, date }, now = new Date()) {
  const check = prepayCheck(amount, Number(loan.outstandingBalance), String)
  if (!check.ok || !accountId || prepayDateProblem(date, now)) return null
  return { method: 'POST', path: '/formal-loans/prepay', body: { loanId: loan.publicId, amount: check.value, accountId, date: withDay(now, date || now).toISOString() } }
}

export function savingsLine(sim, value, left, money) {
  if (value > 0 && value >= left) return 'This pays the loan off.'
  if (!sim) return ''
  const emis = Number(sim.emisSaved)
  return `Saves ${money(Number(sim.interestSaved))} of interest and ${emis} ${emis === 1 ? 'EMI' : 'EMIs'}.`
}

/** The month the last EMI falls in after a prepayment. The server sends no date, so it is counted from the first EMI's month (adding months to a 31st would overflow). */
export function endMonth(loan, schedule, sim) {
  if (!sim) return ''
  const lastPaid = Math.max(0, ...schedule.filter((s) => s.status === 'PAID').map((s) => s.installmentNo))
  const start = parseDate(String(loan.startDate).slice(0, 10))
  const index = start.getFullYear() * 12 + start.getMonth() + (lastPaid + Number(sim.newTenureMonths) - 1)
  return `${MONTHS[index % 12]} ${Math.floor(index / 12)}`
}

// ---- the loan form ----

export function emptyLoanForm(now = new Date()) {
  const month = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  return { bankName: '', loanType: 'PERSONAL', principal: '', interestRate: '', tenureMonths: '', startDate: new Date(month.getFullYear(), month.getMonth(), Math.min(now.getDate(), last)), associatedAccountId: '', pastPaid: true }
}

/** The terms are fixed once an EMI was paid here or a prepayment was made (the server says so with termsLocked). */
export const loanLocked = (loan, schedule) => Boolean(loan.termsLocked) || schedule.some((s) => s.status === 'PAID' && !s.paidBefore)

export const loanFormFrom = (loan, schedule) => ({
  bankName: loan.bankName,
  loanType: loan.loanType || 'PERSONAL',
  principal: String(Number(loan.principal)),
  interestRate: String(Number(loan.interestRate)),
  tenureMonths: String(Number(loan.tenureMonths)),
  startDate: parseDate(String(loan.startDate).slice(0, 10)),
  associatedAccountId: loan.associatedAccountId?.id || '',
  pastPaid: schedule.some((s) => s.paidBefore)
})

export function emiEstimate(form, money) {
  const principal = parseAmount(form.principal)
  const rate = parseAmount(form.interestRate, { allowZero: true })
  const months = Number(form.tenureMonths)
  if (principal === null || rate === null || !Number.isInteger(months) || months < 1) return ''
  return `EMI about ${money(Math.round(emiOf(principal, rate, months)))} a month`
}

const numberOf = (text) => Number(String(text).replace(/,/g, ''))

/** The first thing wrong with the form, or ''. */
export function validateLoan(form) {
  if (form.bankName.trim().length < 2) return 'The loan name needs at least 2 letters.'
  const principal = parseAmount(form.principal)
  if (!String(form.principal).trim()) return 'Enter the loan amount.'
  if (principal === null) return numberOf(form.principal) > MAX_MONEY ? 'That loan amount is too large.' : 'Enter the loan amount, like 500000.'
  if (principal < 1) return 'The loan amount must be at least 1.'
  const rate = parseAmount(form.interestRate, { allowZero: true })
  if (rate === null) return 'Enter the interest rate a year (0 is fine).'
  if (rate > 100) return 'The interest rate cannot be more than 100.'
  const months = Number(form.tenureMonths)
  if (!String(form.tenureMonths).trim() || !Number.isInteger(months) || months < 1 || months > 600) return 'Months must be a whole number from 1 to 600.'
  return ''
}

/** Create or change. A locked loan sends its own terms back untouched (the server refuses a change) and never re-marks old EMIs paid. */
export function loanSaveRequest(form, loan, schedule, now = new Date()) {
  if (validateLoan(form)) return null
  const locked = Boolean(loan) && loanLocked(loan, schedule)
  const terms = locked
    ? { principal: Number(loan.principal), interestRate: Number(loan.interestRate), tenureMonths: Number(loan.tenureMonths), startDate: String(loan.startDate).slice(0, 10) }
    : { principal: parseAmount(form.principal), interestRate: parseAmount(form.interestRate, { allowZero: true }), tenureMonths: Number(form.tenureMonths), startDate: ymd(form.startDate) }
  const backdated = terms.startDate < ymd(now)
  return {
    method: loan ? 'PATCH' : 'POST',
    path: loan ? `/formal-loans/${loan.publicId}` : '/formal-loans',
    body: { bankName: form.bankName.trim(), loanType: form.loanType, ...terms, associatedAccountId: form.associatedAccountId || null, pastPaid: !locked && backdated && Boolean(form.pastPaid) }
  }
}

/** Active accounts, plus the loan's own even when turned off or deleted, so an edit does not lose it. */
export function loanAccounts(accounts, loan) {
  const own = loan?.associatedAccountId
  const list = accounts.filter((a) => Number(a.isActive ?? 1) === 1 || a.publicId === own?.id)
  return own && !accounts.some((a) => a.publicId === own.id) ? [...list, { publicId: own.id, name: `${own.name}${own.deleted ? ' (deleted)' : ''}`, type: 'BANK', isActive: 1 }] : list
}

// ---- remove, Dashboard, failures ----

export const deleteRequest = (loan) => ({ method: 'DELETE', path: `/formal-loans/${loan.publicId}`, body: undefined })
export const deleteLines = (loan) => ({ title: `Remove ${loan.bankName}?`, text: 'The loan and its EMI list are removed. Payments you already made stay in Transactions.' })

/** The Dashboard offers Pay EMI only on the oldest EMI of each loan: the server takes them in order. Keys are `${loanId}|${dueDate}`. */
export function firstEmiPerLoan(upcoming) {
  const first = new Map()
  for (const row of upcoming) {
    if (row.kind !== 'emi') continue
    const seen = first.get(row.id)
    if (!seen || String(row.dueDate) < seen) first.set(row.id, String(row.dueDate))
  }
  return new Set([...first].map(([id, due]) => `${id}|${due}`))
}

export const failure = (err, repeatable) => actionFailure(err, repeatable, 'Loans')
