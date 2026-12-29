import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accountEntryView, actionsFor, cardColours, cardFacts, entriesPath, missingDigits, nameOf, nextDueDate, owedOn, withPublicIds , summariseAccounts } from './accountsLogic.js'
import { palette } from './palette.js'

const fmt = (n) => `₹${n}`

test('card colours: brand by name, Settings accent otherwise, light to dark', () => {
  const [light, base, dark] = cardColours('KOTAK Mahindra')
  assert.equal(base, '#D9151D')
  assert.ok(light > base || light !== base)
  assert.notEqual(dark, base)
  assert.equal(cardColours('SBI CC')[1], '#22409A')
  assert.equal(cardColours('Cash')[1], '#ac6127') // #f58a38 with 30% black
  assert.equal(cardColours('Mystery Bank', '#000000')[1], '#000000')
  assert.equal(cardColours(undefined)[1], '#ac6127')
})

test('names, due money and digits', () => {
  assert.equal(nameOf({ type: 'CASH', name: 'x' }), 'Cash')
  assert.equal(owedOn({ type: 'CREDIT_CARD', balance: '-1000' }), 1000)
  assert.equal(owedOn({ type: 'CREDIT_CARD', balance: '50' }), 0)
  assert.equal(owedOn({ type: 'BANK', balance: '-5' }), 0)
  assert.equal(missingDigits({ type: 'BANK', accountNumber: '12' }), true)
  assert.equal(missingDigits({ type: 'BANK', accountNumber: '4821' }), false)
  assert.equal(missingDigits({ type: 'CASH' }), false)
})

test('due date: this month if still to come, else next; short months use their last day', () => {
  assert.equal(nextDueDate(15, new Date(2026, 11, 30)), '15 Jan')
  assert.equal(nextDueDate(31, new Date(2026, 1, 10)), '28 Feb')
  assert.equal(nextDueDate(30, new Date(2026, 11, 30)), '30 Dec')
})

test('card facts: card, investment, bank', () => {
  const card = cardFacts({ type: 'CREDIT_CARD', balance: '-1000', creditLimit: '50000', dueDay: 15 }, fmt, new Date(2026, 11, 30))
  assert.deepEqual([card.caption, card.amount, card.lines, card.used], ['Due', 1000, ['Pay by 15 Jan', '₹49000 left'], 0.02])
  const clear = cardFacts({ type: 'CREDIT_CARD', balance: '0', creditLimit: '0' }, fmt)
  assert.deepEqual([clear.caption, clear.lines, clear.used], ['Balance', ['Nothing due'], null])
  const inv = cardFacts({ type: 'INVESTMENT', balance: '54200', investedAmount: '50000' }, fmt)
  assert.deepEqual([inv.caption, inv.lines], ['Value now', ['Invested ₹50000', '+₹4200']])
  assert.deepEqual(cardFacts({ type: 'BANK', balance: '5' }, fmt).lines, [])
})

test('entries path and ids', () => {
  assert.equal(entriesPath('a b', 2), '/transactions?accountId=a%20b&page=2&limit=20')
  assert.equal(withPublicIds([{ id: 'z' }])[0].publicId, 'z')
})


const A = (type, balance, extra = {}) => ({ type, balance, isActive: 1, ...extra })

test('totals follow the web: dues apart, inactive still counted in net, deleted ignored', () => {
  const s = summariseAccounts([A('BANK', '48250'), A('INVESTMENT', '54200'), A('CASH', '10000'), A('CREDIT_CARD', '-1000'), A('BANK', '5', { isActive: 0 }), A('BANK', '99', { isDeleted: 1 })])
  assert.equal(s.dues, 1000)
  assert.equal(s.net, 48250 + 54200 + 10000 - 1000 + 5)
  assert.equal(s.net + s.dues, 112455) // "You have": everything except card dues
  assert.deepEqual(s.sections.map((x) => [x.heading, x.total]), [['Cash', 10000], ['Banks', 48250], ['Credit cards', 1000], ['Investments', 54200]])
  assert.equal(s.inactive.length, 1)
  assert.equal(s.inactiveTotal, 5)
  assert.deepEqual(summariseAccounts(undefined).sections, [])
})

test('labels match the web, not the mock', () => {
  assert.equal(actionsFor({ type: 'BANK' }).label, 'Transfer')
  assert.equal(actionsFor({ type: 'CASH' }).canRemove, false)
  assert.equal(actionsFor({ type: 'CREDIT_CARD' }).label, 'Pay bill')
  assert.deepEqual([actionsFor({ type: 'INVESTMENT' }).label, actionsFor({ type: 'INVESTMENT' }).fixLabel], ['Add money', 'Update value'])
})

test('a transfer reads from the side of the account being looked at', () => {
  const txn = { type: 'transfer', accountId: { publicId: 'a1', name: 'KOTAK' }, targetAccountId: { id: 'a2', name: 'SBI CC' } }
  const base = { sign: '', tone: 'transfer', about: 'x' }
  assert.deepEqual([accountEntryView(txn, 'a1', base).sign, accountEntryView(txn, 'a1', base).about], ['−', 'Transfer · To SBI CC'])
  assert.deepEqual([accountEntryView(txn, 'a2', base).sign, accountEntryView(txn, 'a2', base).tone, accountEntryView(txn, 'a2', base).about], ['+', 'in', 'Transfer · From KOTAK'])
  assert.equal(accountEntryView({ type: 'expense' }, 'a1', base), base)
})

test('inactive cards are grey, and every accent colour makes valid card colours', () => {
  const [l, b, d] = cardColours('KOTAK', '#f58a38', true)
  for (const hex of [l, b, d]) assert.match(hex, /^#[0-9a-f]{6}$/)
  assert.ok(parseInt(b.slice(1, 3), 16) === parseInt(b.slice(3, 5), 16))
  const look = palette()
  for (const hex of [look.accent, look.accentLight, look.accentDark]) assert.match(cardColours('Mystery', hex)[1], /^#[0-9a-f]{6}$/)
})
