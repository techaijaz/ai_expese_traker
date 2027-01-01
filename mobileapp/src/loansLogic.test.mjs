import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  LOAN_TYPES, bankRowView, bankTotals, deleteLines, deleteRequest, detailView, emiEstimate, emiOf, emptyLoanForm, endMonth, failure, firstEmiPerLoan, loanAccounts, loanFormFrom,
  loanLocked, loanSaveRequest, nextPending, notCountedText, owed, payAccounts, payDefault, payKey, payLine, payRequest, peopleRows, peopleTotals, prepayCheck, prepayRequest,
  savingsLine, scheduleView, shortNote, simulateRequest, sortLoans, validateLoan
} from './loansLogic.js'
const v = await import('../../backend/src/service/validationService.js')
const { validationFormalLoanBody, validationFormalLoanEMIPayBody, validationFormalLoanPrepayBody, validationFormalLoanSimulateBody } = v.default ?? v

const money = (n) => `₹${n}`
const NOW = new Date(2026, 11, 11, 10, 30)
const UUID = '6f1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6c'
const UUID2 = '7a1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6d'
const loan = (o = {}) => ({
  publicId: UUID, bankName: 'SBI Home', loanType: 'HOME', principal: 400000, interestRate: 9, tenureMonths: 24, emiAmount: 18000, outstandingBalance: 300000,
  status: 'ACTIVE', startDate: '2026-01-05', nextDueDate: '2027-01-05', emisLeft: 13, associatedAccountId: { id: UUID2, name: 'HDFC', deleted: false }, termsLocked: false, ...o
})
const inst = (no, o = {}) => ({ publicId: `s${no}`, installmentNo: no, dueDate: `2026-${String(no).padStart(2, '0')}-05`, emiAmount: 18000, principalComponent: 15000, interestComponent: 3000, status: 'PENDING', paidBefore: false, ...o })
const accounts = [
  { publicId: UUID2, name: 'HDFC', type: 'BANK', isActive: 1, isDefault: 1, balance: 12000 },
  { publicId: 'z', name: 'Zerodha', type: 'INVESTMENT', isActive: 1, balance: 5 },
  { publicId: 'w', name: 'Old wallet', type: 'WALLET', isActive: 0, balance: 0 }
]

test('EMI estimate and kinds', () => {
  assert.equal(Math.round(emiOf(100000, 12, 12)), 8885)
  assert.equal(emiOf(120000, 0, 12), 10000)
  assert.equal(emiOf(0, 8, 12), 0)
  assert.equal(emiOf(1000, 8, 0), 0)
  assert.equal(LOAN_TYPES.HOME, 'Home')
})

test('people: owed, rows sorted by size, closed ones marked and not counted', () => {
  const parties = [
    { publicId: 'a', name: 'Ravi', netDebt: '5000.00', isNpa: false },
    { publicId: 'b', name: 'Asha', netDebt: '-2000.00', isNpa: false },
    { publicId: 'c', name: 'Mohan', netDebt: '1500.00', isNpa: true, closedAt: '2026-11-01' },
    { publicId: 'd', name: 'Old friend', netDebt: '0.00' },
    { publicId: 'e', name: 'Sita', netDebt: '-300.00', isNpa: true }
  ]
  assert.equal(owed(parties[1]), -2000)
  const rows = peopleRows(parties, money)
  assert.deepEqual(rows.map((r) => r.name), ['Ravi', 'Asha', 'Mohan', 'Sita'])
  assert.deepEqual(rows[0], { publicId: 'a', name: 'Ravi', amount: '₹5000', tone: 'green', badge: '', line: 'Owes you' })
  assert.equal(rows[1].tone, 'red')
  assert.equal(rows[1].line, 'You owe')
  assert.equal(rows[2].badge, 'Bad debt')
  assert.match(rows[2].line, /^Owes you, not counted · closed /)
  assert.equal(rows[3].badge, 'Closed')
  const t = peopleTotals(parties)
  assert.deepEqual(t, { owedToYou: 5000, youOwe: 2000, badDebt: 1500, closedOwe: 300 })
  assert.equal(notCountedText(t, money), 'Not counted: bad debt ₹1500 · closed, you owed ₹300')
  assert.equal(notCountedText({ badDebt: 0, closedOwe: 0 }, money), '')
})

test('bank loans: totals count active ones only; active first by next EMI', () => {
  const loans = [loan({ publicId: 'gone', status: 'CLOSED', outstandingBalance: 0 }), loan({ publicId: 'b', nextDueDate: '2027-02-05', outstandingBalance: 200000, emiAmount: 9000 }), loan({ publicId: 'a' })]
  assert.deepEqual(bankTotals(loans), { left: 500000, emis: 27000 })
  assert.deepEqual(sortLoans(loans).map((l) => l.publicId), ['a', 'b', 'gone'])
  assert.deepEqual(bankTotals([]), { left: 0, emis: 0 })
})

test('a bank row: next EMI, late, paid off, progress', () => {
  const v = bankRowView(loan(), money, NOW)
  assert.equal(v.title, 'SBI Home')
  assert.match(v.line, /^₹18000 a month · next /)
  assert.equal(v.amount, '₹300000')
  assert.equal(v.sub, '13 left')
  assert.equal(v.late, false)
  assert.equal(v.progress, 25)
  assert.equal(bankRowView(loan({ nextDueDate: '2026-12-02' }), money, NOW).late, true)
  const closed = bankRowView(loan({ status: 'CLOSED', outstandingBalance: 0, nextDueDate: null }), money, NOW)
  assert.deepEqual([closed.line, closed.amount, closed.late, closed.closed], ['Paid off', '—', false, true])
  assert.equal(bankRowView(loan({ principal: 0 }), money, NOW).progress, 0)
})

test('the detail: balance, what it is, the next EMI', () => {
  assert.deepEqual(detailView(loan(), money), { title: '₹300000', subtitle: 'left to pay · ₹400000 at 9% · Home · HDFC' })
  assert.equal(detailView(loan({ status: 'CLOSED' }), money).title, 'Paid off')
  assert.match(detailView(loan({ associatedAccountId: { id: 'x', name: 'Old', deleted: true } }), money).subtitle, /Old \(deleted\)$/)
  assert.equal(nextPending([inst(1, { status: 'PAID' }), inst(2), inst(3)]).installmentNo, 2)
  assert.equal(nextPending([inst(1, { status: 'PAID' })]), undefined)
})

test('the schedule: first six pending, or all; what each row says', () => {
  const schedule = [inst(1, { status: 'PAID', paidBefore: true }), inst(2, { status: 'PAID' }), ...[3, 4, 5, 6, 7, 8, 9, 10].map((n) => inst(n))]
  const v = scheduleView(schedule, false, money, NOW)
  assert.equal(v.heading, 'EMIs · 2 of 10 paid')
  assert.equal(v.rows.length, 6)
  assert.equal(v.rows[0].title.startsWith('EMI 3 · '), true)
  assert.equal(v.showAll, 'Show all 10 EMIs')
  const all = scheduleView(schedule, true, money, NOW)
  assert.equal(all.rows.length, 10)
  assert.equal(all.showAll, '')
  assert.equal(all.rows[0].line, 'Paid before it was added here')
  assert.equal(all.rows[1].line, 'Paid')
  assert.equal(all.rows[2].line, 'Late') // 5 Mar 2026 has passed
  const future = scheduleView([inst(1, { dueDate: '2027-05-05' })], false, money, NOW)
  assert.equal(future.rows[0].line, '₹3000 interest')
})

test('paid EMIs stay reachable: Show all appears whenever something is hidden', () => {
  const mostlyPaid = [...Array.from({ length: 20 }, (_, i) => inst(i + 1, { status: 'PAID' })), inst(21), inst(22), inst(23)]
  const v = scheduleView(mostlyPaid, false, money, NOW)
  assert.equal(v.rows.length, 3)
  assert.equal(v.showAll, 'Show all 23 EMIs')
  const allPaid = Array.from({ length: 24 }, (_, i) => inst(i + 1, { status: 'PAID' }))
  assert.equal(scheduleView(allPaid, false, money, NOW).rows.length, 0)
  assert.equal(scheduleView(allPaid, false, money, NOW).showAll, 'Show all 24 EMIs')
  assert.equal(scheduleView(allPaid, true, money, NOW).rows.length, 24)
  assert.equal(scheduleView([inst(1), inst(2)], false, money, NOW).showAll, '') // everything is already shown
})

test('Pay EMI: accounts that can pay, the loan\'s own first, and the snapshot', () => {
  const list = payAccounts(accounts, loan())
  assert.deepEqual(list.map((a) => a.publicId), [UUID2]) // not the investment, not the inactive wallet
  assert.equal(payDefault(list, loan()), UUID2)
  // the loan's account cannot pay (inactive now): the default is used
  const own = loan({ associatedAccountId: { id: 'w', name: 'Old wallet', deleted: false } })
  assert.equal(payDefault(payAccounts(accounts, own), own), UUID2)
  // a deleted account of the loan is not offered
  assert.equal(payAccounts(accounts, loan({ associatedAccountId: { id: 'gone', name: 'X', deleted: true } })).some((a) => a.publicId === 'gone'), false)
  const next = inst(3)
  assert.deepEqual(payRequest(next, UUID2), { method: 'POST', path: '/formal-loans/pay-emi', body: { scheduleId: 's3', accountId: UUID2 } })
  assert.equal(validationFormalLoanEMIPayBody.validate({ scheduleId: UUID, accountId: UUID2 }).error, undefined)
  assert.equal(payKey(loan(), next), `${UUID}|s3`)
  assert.equal(payLine(next, money), 'EMI 3 (due 5 Mar 2026) of ₹18000 is added as a repayment dated today.'.replace('5 Mar 2026', payLine(next, money).match(/due (.*?)\)/)[1]))
})

test('a short account is a warning, never a block (the server decides)', () => {
  assert.equal(shortNote(accounts[0], 18000, money), 'HDFC has ₹12000, less than ₹18000. Choose another account or add money first.')
  assert.equal(shortNote(accounts[0], 5000, money), '')
  assert.equal(shortNote({ name: 'Card', type: 'CREDIT_CARD', balance: -100, creditLimit: 0 }, 5000, money), '') // unknown: say nothing
  assert.equal(shortNote(undefined, 5, money), '')
})

test('Prepay: the amount checks, the request and the date', () => {
  assert.deepEqual(prepayCheck('', 300000, money), { value: 0, problem: '', ok: false })
  assert.equal(prepayCheck('0.5', 300000, money).problem, 'The amount must be at least 1.')
  assert.equal(prepayCheck('300001', 300000, money).problem, 'That is more than the ₹300000 left.')
  assert.deepEqual(prepayCheck('50,000', 300000, money), { value: 50000, problem: '', ok: true })
  assert.equal(simulateRequest(loan(), 50000).body.extraAmount, 50000)
  assert.equal(simulateRequest(loan(), 0), null)
  assert.equal(simulateRequest(loan(), 300001), null)
  assert.equal(validationFormalLoanSimulateBody.validate(simulateRequest(loan(), 50000).body).error, undefined)
  const req = prepayRequest(loan(), { amount: '50000', accountId: UUID2, date: new Date(2026, 11, 11) }, NOW)
  assert.equal(req.path, '/formal-loans/prepay')
  assert.equal(req.body.amount, 50000)
  assert.equal(req.body.date, new Date(2026, 11, 11, 10, 30).toISOString()) // the day picked at the time of day now
  assert.equal(validationFormalLoanPrepayBody.validate(req.body).error, undefined)
  assert.equal(prepayRequest(loan(), { amount: '50000', accountId: UUID2, date: new Date(2026, 11, 12) }, NOW), null) // tomorrow
  assert.equal(prepayRequest(loan(), { amount: '50000', accountId: '', date: NOW }, NOW), null)
})

test('Prepay preview: the saving, paying off, and when the loan ends', () => {
  assert.equal(savingsLine({ interestSaved: 14200, emisSaved: 3 }, 50000, 300000, money), 'Saves ₹14200 of interest and 3 EMIs.')
  assert.equal(savingsLine({ interestSaved: 100, emisSaved: 1 }, 5, 300000, money), 'Saves ₹100 of interest and 1 EMI.')
  assert.equal(savingsLine({ interestSaved: 1, emisSaved: 1 }, 300000, 300000, money), 'This pays the loan off.')
  assert.equal(savingsLine(null, 50, 300000, money), '')
  // 2 EMIs paid, 10 left after the prepayment: EMI 12 is the last; first EMI 31 Jan keeps counting months
  const schedule = [inst(1, { status: 'PAID' }), inst(2, { status: 'PAID' })]
  assert.equal(endMonth(loan({ startDate: '2026-01-31' }), schedule, { newTenureMonths: 10 }), 'Dec 2026')
  assert.equal(endMonth(loan({ startDate: '2026-11-30' }), [], { newTenureMonths: 3 }), 'Jan 2027')
  assert.equal(endMonth(loan(), schedule, null), '')
})

test('the loan form: defaults, lock and the estimate', () => {
  const f = emptyLoanForm(NOW)
  assert.equal(f.loanType, 'PERSONAL')
  assert.equal(f.pastPaid, true)
  assert.equal(f.startDate.getFullYear() * 12 + f.startDate.getMonth(), NOW.getFullYear() * 12 + NOW.getMonth() + 1) // next month
  const edit = loanFormFrom(loan(), [inst(1, { status: 'PAID', paidBefore: true })])
  assert.deepEqual([edit.bankName, edit.principal, edit.interestRate, edit.tenureMonths, edit.associatedAccountId, edit.pastPaid], ['SBI Home', '400000', '9', '24', UUID2, true])
  assert.equal(loanLocked(loan(), [inst(1)]), false)
  assert.equal(loanLocked(loan({ termsLocked: true }), [inst(1)]), true) // a prepayment, which the list does not show
  assert.equal(loanLocked(loan(), [inst(1, { status: 'PAID' })]), true)
  assert.equal(loanLocked(loan(), [inst(1, { status: 'PAID', paidBefore: true })]), false)
  assert.equal(emiEstimate({ principal: '120000', interestRate: '0', tenureMonths: '12' }, money), 'EMI about ₹10000 a month')
  assert.equal(emiEstimate({ principal: '', interestRate: '', tenureMonths: '' }, money), '')
})

test('the loan form names the first thing wrong', () => {
  const ok = { ...emptyLoanForm(NOW), bankName: 'SBI', principal: '120000', interestRate: '0', tenureMonths: '12' }
  assert.equal(validateLoan(ok), '')
  assert.match(validateLoan({ ...ok, bankName: 'S' }), /2 letters/)
  assert.match(validateLoan({ ...ok, principal: '' }), /amount/i)
  assert.match(validateLoan({ ...ok, principal: '0.5' }), /at least 1/)
  assert.match(validateLoan({ ...ok, principal: '2000000000000' }), /too large/)
  assert.match(validateLoan({ ...ok, interestRate: '' }), /rate/i)
  assert.match(validateLoan({ ...ok, interestRate: '101' }), /100/)
  assert.match(validateLoan({ ...ok, tenureMonths: '0' }), /months/i)
  assert.match(validateLoan({ ...ok, tenureMonths: '601' }), /600/)
  assert.match(validateLoan({ ...ok, tenureMonths: '12.5' }), /months/i)
})

test('loan bodies pass the real server schema; a locked edit sends the original terms', () => {
  const f = { ...emptyLoanForm(NOW), bankName: ' HDFC ', principal: '1,20,000', interestRate: '8.5', tenureMonths: '12', startDate: new Date(2026, 5, 5), associatedAccountId: UUID2 }
  const create = loanSaveRequest(f, null, [], NOW)
  assert.deepEqual([create.method, create.path], ['POST', '/formal-loans'])
  assert.deepEqual([create.body.bankName, create.body.principal, create.body.interestRate, create.body.tenureMonths, create.body.startDate], ['HDFC', 120000, 8.5, 12, '2026-06-05'])
  assert.equal(create.body.pastPaid, true) // the first EMI date is past and it was ticked
  assert.equal(validationFormalLoanBody.validate(create.body).error, undefined)
  assert.equal(loanSaveRequest({ ...f, startDate: new Date(2027, 5, 5) }, null, [], NOW).body.pastPaid, false) // nothing is past
  assert.equal(loanSaveRequest({ ...f, associatedAccountId: '' }, null, [], NOW).body.associatedAccountId, null)
  assert.equal(loanSaveRequest({ ...f, bankName: '' }, null, [], NOW), null)
  assert.equal(validateLoan({ ...f, interestRate: '0' }), '') // 0% is a rate

  const l = loan({ termsLocked: true })
  const edit = loanSaveRequest({ ...loanFormFrom(l, []), bankName: 'SBI Home 2', principal: '1' }, l, [], NOW)
  assert.deepEqual([edit.method, edit.path], ['PATCH', `/formal-loans/${UUID}`])
  assert.deepEqual([edit.body.bankName, edit.body.principal, edit.body.interestRate, edit.body.tenureMonths, edit.body.startDate, edit.body.pastPaid], ['SBI Home 2', 400000, 9, 24, '2026-01-05', false])
  assert.equal(validationFormalLoanBody.validate(edit.body).error, undefined)
  // unlocked: what was typed is sent
  const free = loanSaveRequest({ ...loanFormFrom(loan(), []), principal: '500000' }, loan(), [], NOW)
  assert.equal(free.body.principal, 500000)
})

test('remove, the Dashboard\'s EMI button, and failures', () => {
  assert.deepEqual(deleteRequest(loan()), { method: 'DELETE', path: `/formal-loans/${UUID}`, body: undefined })
  assert.equal(deleteLines(loan()).title, 'Remove SBI Home?')
  assert.match(deleteLines(loan()).text, /stay in Transactions/)
  const upcoming = [
    { kind: 'emi', id: 'L1', dueDate: '2026-12-02', title: 'SBI EMI' }, { kind: 'emi', id: 'L1', dueDate: '2027-01-05', title: 'SBI EMI' },
    { kind: 'recurring', id: 'r', dueDate: '2026-12-03' }, { kind: 'emi', id: 'L2', dueDate: '2026-12-20', title: 'Car EMI' }, { kind: 'card', id: 'c', dueDate: '2026-12-01' }
  ]
  const first = firstEmiPerLoan(upcoming)
  assert.equal(first.has('L1|2026-12-02'), true)
  assert.equal(first.has('L1|2027-01-05'), false)
  assert.equal(first.has('L2|2026-12-20'), true)
  assert.equal(first.has('r|2026-12-03'), false)
  assert.match(failure({ status: 0, message: 'Network' }, false), /Check Loans/)
  assert.equal(failure({ status: 400, message: 'Pay the earlier EMIs first: this is not the next one due.' }, true), 'Pay the earlier EMIs first: this is not the next one due.')
})

test('the loan\'s own account stays choosable in the form even when it is gone', () => {
  const own = loan({ associatedAccountId: { id: 'gone', name: 'Old bank', deleted: true } })
  const list = loanAccounts(accounts, own)
  assert.equal(list.find((a) => a.publicId === 'gone').name, 'Old bank (deleted)')
  assert.equal(list.some((a) => a.publicId === 'w'), false) // inactive, not the loan's: not offered
  assert.deepEqual(loanAccounts(accounts, null).map((a) => a.publicId), [UUID2, 'z'])
})
