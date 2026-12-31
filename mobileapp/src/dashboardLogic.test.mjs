import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setRegion } from './format.js'
import { budgetRing, daysLeftIn, categoryRows, daysUntil, dueTone, dueWhen, netWorthLines, periodRows, recentRow, safeToSpend } from './dashboardLogic.js'

// same fixtures and numbers as frontend/src/utils/dashboardMath.test.js
const accounts = [
  { type: 'BANK', balance: '45000.00' },
  { type: 'CASH', balance: 1100 },
  { type: 'CREDIT_CARD', balance: -4836 },
  { type: 'INVESTMENT', balance: 90000 },
  { type: 'BANK', balance: 999, isDeleted: true }
]
const upcoming = [
  { kind: 'recurring', amount: 1450, dueDate: '2026-12-08' },
  { kind: 'emi', amount: 12500, dueDate: '2026-12-15' },
  { kind: 'card', amount: 4836, dueDate: '2026-12-20' },
  { kind: 'recurring', amount: 649, dueDate: '2027-01-05' }
]

test('safeToSpend takes card dues and this month bills off the money in hand', () => {
  assert.deepEqual(safeToSpend(accounts, upcoming, new Date(2026, 11, 11)), { money: 46100, cards: 4836, bills: 13950, safe: 27314, daysLeft: 20, perDay: 1365 })
})
test('safeToSpend gives nothing per day when more is due than there is', () => {
  const r = safeToSpend([{ type: 'BANK', balance: 100 }], upcoming, new Date(2026, 11, 31))
  assert.equal(r.safe, -13850)
  assert.equal(r.daysLeft, 1)
  assert.equal(r.perDay, 0)
})
test('safeToSpend with no accounts is zero, not NaN', () => assert.equal(safeToSpend([], [], new Date(2026, 11, 11)).safe, 0))

test('daysUntil counts calendar days', () => {
  assert.equal(daysUntil('2026-12-28', new Date(2026, 11, 23, 18, 30)), 5)
  assert.equal(daysUntil('2026-12-22', new Date(2026, 11, 23, 0, 5)), -1)
})
test('dueWhen words', () => {
  assert.equal(dueWhen(-1), '1 day late')
  assert.equal(dueWhen(-3), '3 days late')
  assert.equal(dueWhen(0), 'Due today')
  assert.equal(dueWhen(1), 'Due tomorrow')
  assert.equal(dueWhen(5), 'in 5 days')
})
test('dueTone thresholds', () => {
  assert.equal(dueTone(-1), 'late')
  assert.equal(dueTone(7), 'soon')
  assert.equal(dueTone(8), 'later')
})

test('budgetRing at 70 percent turns accent', () => {
  const r = budgetRing({ categoryName: 'Food', spentAmount: 70, budgetAmount: 100 }, 10)
  assert.equal(r.percent, 70)
  assert.equal(r.color, 'accent')
  assert.equal(r.note, '₹3.00 a day left')
})
test('budgetRing over the limit is red and says how much over', () => {
  const r = budgetRing({ categoryName: 'Food', spentAmount: 120, budgetAmount: 100 }, 10)
  assert.equal(r.over, true)
  assert.equal(r.color, 'red')
  assert.equal(r.note, '₹20.00 over')
})
test('budgetRing with no limit or name is safe', () => {
  const r = budgetRing({}, 10)
  assert.equal(r.name, 'Unknown')
  assert.equal(r.percent, 0)
})

test('categoryRows keeps four and adds the rest as Other', () => {
  const list = [50, 40, 30, 20, 10, 5].map((totalAmount, i) => ({ categoryName: `C${i}`, totalAmount }))
  const rows = categoryRows(list)
  assert.equal(rows.length, 5)
  assert.deepEqual(rows[4], { name: 'Other', value: 15, share: 10 })
})
test('categoryRows is empty when nothing was spent', () => {
  assert.deepEqual(categoryRows([]), [])
  assert.deepEqual(categoryRows([{ categoryName: 'A', totalAmount: 0 }]), [])
})

test('netWorthLines negative with no zero lines', () => {
  const r = netWorthLines({ netWorth: -500, liquidAssets: 0, investments: 0, physicalAssets: 0, receivables: 0, overdrawn: 0, breakdown: { creditCardDebt: 500 } }, [], new Date(2026, 11, 23))
  assert.equal(r.tag, 'Negative')
  assert.equal(r.net, -500)
  assert.deepEqual(r.plus, [])
  assert.deepEqual(r.minus, [{ label: 'Credit card dues', hint: null, value: 500 }])
})
test('netWorthLines card dues hint names the last due date', () => {
  const r = netWorthLines({ netWorth: 1000, liquidAssets: 2000, breakdown: { creditCardDebt: 1000 } }, [{ kind: 'card', amount: 600, dueDate: '2026-12-20' }, { kind: 'card', amount: 400, dueDate: '2027-01-05' }], new Date(2026, 11, 23))
  assert.equal(r.tag, 'Positive')
  assert.equal(r.minus[0].hint, '₹1,000 to pay by 5 Jan')
})
test('netWorthLines of nothing is zero with no tag', () => {
  const r = netWorthLines({}, undefined, new Date(2026, 11, 23))
  assert.equal(r.net, 0)
  assert.equal(r.tag, null)
})

test('periodRows compares with the month before', () => {
  const rows = periodRows({ currentMonth: { income: 1000, expense: 400, savings: 600 }, previousMonth: { income: 800, expense: 500 } })
  assert.deepEqual(rows.map((r) => r.label), ['Money in', 'Money out', 'Saved'])
  assert.equal(rows[0].note, '₹200.00 more than before')
  assert.equal(rows[1].note, '₹100.00 less than before')
  assert.equal(rows[2].note, '60% of money in')
})
test('periodRows with nothing to compare', () => {
  const rows = periodRows({ currentMonth: { income: 0, expense: 0, savings: 0 } })
  assert.equal(rows[0].note, 'Nothing to compare with')
  assert.equal(rows[2].note, 'Money in minus money out')
})

test('recentRow: borrowed money is money in', () => {
  const r = recentRow({ type: 'Debt', debtType: 'BORROWED', title: 'Loan', amount: 5, date: '2026-12-01' })
  assert.equal(r.isIn, true)
  assert.equal(r.sign, '+')
})
test('recentRow: transfer has no sign', () => {
  const r = recentRow({ type: 'transfer', title: 'Move', amount: 5, date: '2026-12-01' })
  assert.equal(r.sign, '')
  assert.equal(r.about, 'Transfer, 01/12/2026')
})
test('recentRow: expense shows category, account and date', () => {
  const r = recentRow({ type: 'expense', title: 'Tea', amount: 5, date: '2026-12-01', categoryId: { name: 'Food' }, accountId: { name: 'Cash' } })
  assert.equal(r.sign, '-')
  assert.equal(r.about, 'Food, Cash, 01/12/2026')
})

test('recentRow: date follows the chosen format', () => {
  setRegion({ dateFormat: 'YYYY-MM-DD' })
  const r = recentRow({ type: 'expense', title: 'Tea', amount: 5, date: '2026-12-01' })
  setRegion({ dateFormat: 'DD/MM/YYYY' })
  assert.ok(r.about.endsWith('2026-12-01'))
})

test('recentRow: paying a loan back out is money out, being paid back is money in', () => {
  assert.equal(recentRow({ type: 'repayment', debtType: 'REPAY_OUT', title: 'Paid Rahul', amount: 5, date: '2026-12-01' }).sign, '-')
  assert.equal(recentRow({ type: 'repayment', debtType: 'REPAY_IN', title: 'Rahul paid', amount: 5, date: '2026-12-01' }).sign, '+')
})

test('budgetRing believes the server: 99.6 percent is not red, and over is only when over', () => {
  const calm = budgetRing({ categoryName: 'Food', spentAmount: 996, budgetAmount: 1000, percent: 99, over: false }, 10)
  assert.equal(calm.percent, 99)
  assert.equal(calm.over, false)
  assert.equal(calm.color, 'amber')
  const hot = budgetRing({ categoryName: 'Food', spentAmount: 1002, budgetAmount: 1000, percent: 101, over: true }, 10)
  assert.equal(hot.color, 'red')
})
test('budgetRing colours match the web: amber from 80 percent, calm below', () => {
  assert.equal(budgetRing({ spentAmount: 80, budgetAmount: 100, percent: 80, over: false }, 10).color, 'amber')
  assert.equal(budgetRing({ spentAmount: 79, budgetAmount: 100, percent: 79, over: false }, 10).color, 'accent')
})
test('daysLeftIn counts today, as the web does (21 days on 11 December)', () => {
  assert.equal(daysLeftIn(new Date(2026, 11, 11)), 21)
  assert.equal(daysLeftIn(new Date(2026, 11, 31)), 1)
})
