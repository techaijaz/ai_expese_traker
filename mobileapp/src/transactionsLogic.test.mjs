// Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appendRows, appliedFilters, cameIn, dayLabel, deleteNote, fetchPages, groupByDay, iconFor, listPath, monthTitle, readEntry, stepMonth, totalsOf, totalsPath } from './transactionsLogic.js'

const money = (n) => `₹${n}`
const row = (over) => ({ publicId: String(Math.random()), type: 'expense', amount: 100, title: 'Lunch', date: '2026-12-30T10:00:00', accountId: { name: 'KOTAK' }, ...over })

test('money in or out, the same rule as the web', () => {
  assert.equal(cameIn(row({ type: 'income' })), true)
  assert.equal(cameIn(row({ type: 'expense' })), false)
  assert.equal(cameIn(row({ type: 'debt', debtType: 'BORROWED' })), true)
  assert.equal(cameIn(row({ type: 'debt', debtType: 'LENT' })), false)
  assert.equal(cameIn(row({ type: 'repayment', debtType: 'REPAY_IN' })), true)
  assert.equal(cameIn(row({ type: 'repayment', debtType: 'REPAYMENT_IN' })), true)
  assert.equal(cameIn(row({ type: 'repayment', debtType: 'REPAY_OUT' })), false)
  assert.equal(cameIn(row({ type: 'repayment', debtType: 'REPAYMENT_OUT' })), false)
})

test('a row says who, where to and what is pending', () => {
  const e = readEntry(row({ type: 'transfer', title: 'Card bill', accountId: { name: 'KOTAK' }, targetAccountId: { name: 'SBI CC' }, pendingStatus: 1 }))
  assert.equal(e.route, 'KOTAK → SBI CC')
  assert.equal(e.about, 'Transfer · KOTAK → SBI CC')
  assert.equal(e.sign, '')
  assert.equal(e.tone, 'transfer')
  assert.equal(e.pending, true)
  const lent = readEntry(row({ type: 'debt', debtType: 'LENT', partyId: { name: 'Rahul' } }))
  assert.equal(lent.sign, '−')
  assert.equal(lent.about, 'Debt · Rahul · KOTAK')
  assert.equal(readEntry(row({ type: 'income' })).sign, '+')
  assert.equal(readEntry({}).title, 'Untitled')
  assert.equal(readEntry({}).account, 'Main Account')
})

test('an entry of a deleted account is frozen and an EMI is known by its title', () => {
  assert.equal(readEntry(row({ accountDeleted: true })).frozen, true)
  assert.equal(readEntry(row({ type: 'repayment', title: 'EMI Payment - HDFC Home' })).isEmi, true)
  assert.equal(readEntry(row({ type: 'expense', title: 'EMI Payment - x' })).isEmi, false)
})

test('icons: the category icon, a mark for the type, Tag for an unknown name', () => {
  assert.equal(iconFor(row({ categoryId: { icon: 'Utensils' } })), 'Utensils')
  assert.equal(iconFor(row({ categoryId: { icon: 'NoSuchIcon' } })), 'Tag')
  assert.equal(iconFor(row({ type: 'income' })), 'Wallet')
  assert.equal(iconFor(row({ type: 'transfer' })), 'ArrowLeftRight')
  assert.equal(iconFor(row({ type: 'debt' })), 'Handshake')
  assert.equal(iconFor(row({ type: 'expense' })), 'Package')
})

test('every icon a category can have is drawn', async () => {
  const { CATEGORY_ICONS } = await import('../../backend/src/util/categoryIcons.js')
  const { ICONS } = await import('./kit/icons.js')
  assert.deepEqual(CATEGORY_ICONS.filter((n) => !ICONS[n]), [])
})

test('days: newest first, with what came in and went out, balance entries left out', () => {
  const now = new Date(2026, 11, 30, 12)
  const days = groupByDay([
    row({ date: '2026-12-29T09:00:00', type: 'income', amount: 85000, title: 'Salary' }),
    row({ date: '2026-12-30T08:00:00', amount: 640 }),
    row({ date: '2026-12-29T20:00:00', amount: 1200 }),
    row({ date: '2026-12-29T21:00:00', type: 'income', amount: 500, title: 'Opening balance' }),
    row({ date: '2026-12-29T22:00:00', type: 'transfer', amount: 12400 })
  ], false, now)
  assert.deepEqual(days.map((d) => d.label), ['Today · 30 Dec', 'Yesterday · 29 Dec'])
  assert.equal(days[0].spent, 640)
  assert.equal(days[1].earned, 85000)
  assert.equal(days[1].spent, 1200)
  assert.equal(days[1].rows.length, 4)
})

test('a day cut by the next page has no total, the other days keep theirs', () => {
  const now = new Date(2026, 11, 30)
  const rows = [row({ date: '2026-12-30T08:00:00', amount: 10 }), row({ date: '2026-12-29T08:00:00', amount: 20 })]
  const days = groupByDay(rows, true, now)
  assert.equal(days[0].spent, 10)
  assert.equal(days[1].whole, false)
  assert.equal(days[1].spent, 0)
})

test('day names: another weekday and another year', () => {
  const now = new Date(2026, 11, 30)
  assert.equal(dayLabel('2026-12-28', now), 'Mon · 28 Dec')
  assert.equal(dayLabel('2025-03-05', now), 'Wed · 5 Mar 2025')
})

test('months step from the first, so a long month does not skip one', () => {
  const jan31 = new Date(2026, 0, 31)
  assert.equal(monthTitle(stepMonth(jan31, 1)), 'February 2026')
  assert.equal(monthTitle(stepMonth(new Date(2026, 0, 1), -1)), 'December 2025')
})

test('the list call asks for the month and only the filters that are set, encoded', () => {
  const path = listPath(new Date(2026, 11, 1), { type: 'expense', account: 'abc', category: 'all', search: ' rent & bills ' }, 2)
  assert.equal(path, '/transactions?page=2&limit=20&accountId=abc&type=expense&search=rent%20%26%20bills&dateFrom=2026-12-01T00%3A00%3A00&dateTo=2026-12-31T23%3A59%3A59')
})

test('the totals call covers the same days and filters', () => {
  const path = totalsPath(new Date(2026, 1, 1), { party: 'p1' })
  assert.equal(path, '/reports/overview?period=custom&startDate=2026-02-01&endDate=2026-02-28&partyId=p1')
})

test('totals say nothing rather than zero when the server did not answer', () => {
  assert.deepEqual(totalsOf(null), { income: null, expense: null, saved: null })
  assert.deepEqual(totalsOf({}), { income: null, expense: null, saved: null })
  assert.deepEqual(totalsOf({ currentMonth: { income: 100, expense: 30 } }), { income: 100, expense: 30, saved: 70 })
  assert.deepEqual(totalsOf({ currentMonth: { income: 0, expense: 0 } }), { income: 0, expense: 0, saved: 0 })
})

test('the filters that are on, and rows are appended once', () => {
  assert.deepEqual(appliedFilters({ type: 'expense', account: 'all', category: 'c1', party: '' }), ['type', 'category'])
  const a = { publicId: '1' }, b = { publicId: '2' }, c = { publicId: '3' }
  assert.deepEqual(appendRows([a, b], [b, c]).map((r) => r.publicId), ['1', '2', '3'])
})

test('the delete note matches what the server does, for every kind of entry', () => {
  assert.equal(deleteNote(row({ amount: 640 }), money), 'The balance of KOTAK goes up by ₹640.')
  assert.equal(deleteNote(row({ type: 'income', amount: 85000 }), money), 'The balance of KOTAK goes down by ₹85000.')
  assert.equal(deleteNote(row({ type: 'transfer', amount: 5, targetAccountId: { name: 'SBI CC' } }), money), 'KOTAK goes up by ₹5 and SBI CC goes down by ₹5.')
  assert.equal(deleteNote(row({ type: 'debt', debtType: 'LENT', partyId: { name: 'Rahul' }, amount: 5000 }), money), 'The balance of KOTAK goes up by ₹5000. What is owed between you and Rahul changes back.')
  assert.equal(deleteNote(row({ type: 'debt', debtType: 'BORROWED', partyId: { name: 'Rahul' }, amount: 5000 }), money), 'The balance of KOTAK goes down by ₹5000. What is owed between you and Rahul changes back.')
  assert.equal(deleteNote(row({ type: 'repayment', debtType: 'REPAY_OUT', partyId: { name: 'Rahul' }, amount: 100 }), money), 'The balance of KOTAK goes up by ₹100. What is owed between you and Rahul changes back.')
  assert.equal(deleteNote(row({ type: 'repayment', debtType: 'REPAY_IN', partyId: { name: 'Rahul' }, amount: 100 }), money), 'The balance of KOTAK goes down by ₹100. What is owed between you and Rahul changes back.')
  assert.match(deleteNote(row({ type: 'repayment', debtType: 'REPAY_OUT', title: 'EMI Payment - HDFC', amount: 9000 }), money), /The instalment is due again\.$/)
})

// a fake server with 45 entries, 20 to a page, newest first
const server = (count = 45) => {
  const all = Array.from({ length: count }, (_, i) => ({ publicId: `t${i + 1}`, title: `Entry ${i + 1}` }))
  const calls = []
  const request = async (path) => {
    const page = Number(/page=(\d+)/.exec(path)[1])
    calls.push(page)
    return { transactions: all.slice((page - 1) * 20, page * 20), pagination: { total: all.length, page, pages: Math.ceil(all.length / 20), limit: 20 } }
  }
  return { all, calls, request }
}
const month = new Date(2026, 11, 1)

test('paging: page 1, then 2, then 3 gives all 45 entries once', async () => {
  const { request } = server()
  let shown = []
  let loaded = 0
  const first = await fetchPages(request, month, {}, 1)
  shown = first.rows
  loaded = first.loaded
  assert.equal(loaded, 1)
  assert.equal(first.pagination.pages, 3)
  for (const next of [2, 3]) {
    const more = await request(listPath(month, {}, loaded + 1))
    loaded += 1
    assert.equal(more.pagination.page, next)
    shown = appendRows(shown, more.transactions)
  }
  assert.deepEqual(shown.map((r) => r.publicId), Array.from({ length: 45 }, (_, i) => `t${i + 1}`))
})

test('paging: a reload of the pages shown loses nothing, and stops at the last page', async () => {
  const { request, calls } = server(45)
  const all = await fetchPages(request, month, {}, 3)
  assert.equal(all.rows.length, 45)
  assert.equal(all.loaded, 3)
  // after deletes only 30 are left: asking for 3 pages still ends at 2
  const fewer = server(30)
  const reloaded = await fetchPages(fewer.request, month, {}, 3)
  assert.equal(reloaded.rows.length, 30)
  assert.equal(reloaded.loaded, 2)
  assert.deepEqual(fewer.calls, [1, 2])
  assert.deepEqual(calls, [1, 2, 3])
})

test('paging: a two page month knows there is nothing more after page 2', async () => {
  const { request } = server(30)
  const r = await fetchPages(request, month, {}, 2)
  assert.equal(r.loaded >= r.pagination.pages, true)
})

test('searching the word "all" is sent, only the filters treat all as no filter', () => {
  const path = listPath(month, { type: 'all', search: 'all' })
  assert.match(path, /search=all/)
  assert.doesNotMatch(path, /type=/)
})
