import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accountEntryView, actionFailure, actionsFor, balanceView, cardColours, cardFacts, deleteLines, entriesPath, menuFor, missingDigits, moveChoices, moveRequest, MOVES, moveStart, nameOf, nextDueDate, owedOn, patchRequest, pausedNote, recurringUsing, summariseAccounts, withPublicIds } from './accountsLogic.js'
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


// the real /accounts shape: `id`, no `publicId`
const RAW = [
  { id: 'b1', name: 'KOTAK', type: 'BANK', balance: '48250', isActive: 1, isDefault: 1 },
  { id: 'c1', name: 'SBI CC', type: 'CREDIT_CARD', balance: '-1000', creditLimit: '50000', creditCardType: 'VISA', isActive: 1, isDefault: 0 },
  { id: 'i1', name: 'Zerodha', type: 'INVESTMENT', balance: '54200', investedAmount: '50000', isActive: 1 },
  { id: 'h1', name: 'Cash', type: 'CASH', balance: '10000', isActive: 1 },
  { id: 'o1', name: 'Old', type: 'BANK', balance: '5', isActive: 0 },
  { id: 'w1', name: 'Wallet', type: 'WALLET', balance: '0', isActive: 1 }
]
const ALL = withPublicIds(RAW)
const by = (id) => ALL.find((a) => a.publicId === id)
const UUID = (n) => `00000000-0000-4000-8000-00000000000${n}`
const fmtR = (n) => `₹${n}`

test('choices: a transfer goes to anything but a card, a bill or top-up comes from cash, bank or wallet', () => {
  const ids = (list) => list.map((a) => a.publicId)
  assert.deepEqual(ids(moveChoices(ALL, by('b1'), 'transfer')), ['i1', 'h1', 'w1']) // no card, no inactive, not itself
  assert.deepEqual(ids(moveChoices(ALL, by('c1'), 'pay')), ['b1', 'h1', 'w1'])
  assert.deepEqual(ids(moveChoices(ALL, by('i1'), 'add')), ['b1', 'h1', 'w1'])
})

test('a move starts on the default account; a bill starts at what is owed', () => {
  assert.deepEqual(moveStart(ALL, by('c1'), 'pay'), { other: 'b1', amount: '1000' })
  assert.deepEqual(moveStart(ALL, by('b1'), 'transfer'), { other: 'i1', amount: '' })
  assert.equal(moveStart(ALL, { ...by('c1'), balance: '0' }, 'pay').amount, '')
  assert.equal(moveStart([by('b1')], by('b1'), 'transfer').other, '')
})

test('move requests: the direction of each, and the exact body', () => {
  assert.deepEqual(moveRequest('transfer', by('b1'), 'h1', '12,400'), { method: 'POST', path: '/accounts/transfer-funds', body: { accountId: 'b1', targetAccountId: 'h1', amount: 12400, title: 'Funds Transfer' } })
  assert.deepEqual(moveRequest('pay', by('c1'), 'b1', '1000').body, { accountId: 'b1', targetAccountId: 'c1', amount: 1000, title: 'Card bill payment' })
  assert.deepEqual(moveRequest('add', by('i1'), 'b1', '500.5').body, { accountId: 'b1', targetAccountId: 'i1', amount: 500.5, title: 'Funds Transfer' })
  assert.equal(moveRequest('transfer', by('b1'), 'h1', '0'), null)
  assert.equal(moveRequest('transfer', by('b1'), '', '5'), null)
  assert.equal(moveRequest('transfer', by('b1'), 'h1', '12,50'), null)
  assert.deepEqual(Object.keys(MOVES), ['transfer', 'pay', 'add'])
})

test('correct balance: zero is allowed, a card is written as owed, an investment updates its value', () => {
  const bank = balanceView(by('b1'), '47900', fmtR)
  assert.equal(bank.start, '48250')
  assert.deepEqual(bank.request, { method: 'POST', path: '/accounts/b1/correct-balance', body: { balance: 47900 } })
  assert.match(bank.hint, /of ₹-350 will be added/)
  assert.equal(balanceView(by('b1'), '0', fmtR).request.body.balance, 0)
  assert.equal(balanceView(by('b1'), '48250', fmtR).request, null)
  assert.equal(balanceView(by('b1'), '', fmtR).request, null)
  const card = balanceView(by('c1'), '1500', fmtR)
  assert.equal(card.start, '1000')
  assert.equal(card.request.body.balance, 1500) // the server turns it into -1500
  assert.match(card.hint, /of ₹-500 will be added/) // owing more is money out
  const inv = balanceView(by('i1'), '55000', fmtR)
  assert.deepEqual(inv.request, { method: 'PATCH', path: '/accounts/i1', body: { currentAmount: 55000 } })
  assert.match(inv.hint, /Gain becomes ₹5000/)
})

test('menu: default only where the web allows it; Cash has Edit in the menu and no inactive or delete', () => {
  const keys = (a) => menuFor(a).map(([k]) => k)
  assert.deepEqual(keys(by('b1')), ['details', 'inactive', 'delete']) // already the default
  assert.deepEqual(keys({ ...by('b1'), isDefault: 0 }), ['details', 'default', 'inactive', 'delete'])
  assert.deepEqual(keys(by('c1')), ['details', 'inactive', 'delete']) // VISA card
  assert.ok(keys({ ...by('c1'), creditCardType: 'RUPAY' }).includes('default'))
  assert.deepEqual(keys(by('i1')), ['details', 'inactive', 'delete'])
  assert.deepEqual(keys(by('h1')), ['details', 'edit', 'default'])
  assert.equal(keys(by('h1')).includes('delete'), false)
  assert.equal(keys(by('h1')).includes('inactive'), false)
})

test('delete lines: the recurring line only when its count is known and above zero', () => {
  assert.equal(deleteLines(by('b1'), fmtR, null).length, 2)
  assert.equal(deleteLines(by('b1'), fmtR, 0).length, 2)
  assert.match(deleteLines(by('b1'), fmtR, 1)[1], /^1 recurring payment uses/)
  assert.match(deleteLines(by('b1'), fmtR, 3)[1], /^3 recurring payments use/)
  const tasks = [{ status: 1, account: { publicId: 'b1' } }, { status: 0, account: { publicId: 'b1' } }, { status: 1, toAccount: { publicId: 'b1' } }, { status: 1, account: { publicId: 'x' } }]
  assert.equal(recurringUsing(tasks, by('b1')), 2)
  assert.equal(recurringUsing(undefined, by('b1')), null)
})

test('failures: the server sentence is kept; a repeated move is never "just try again"', () => {
  assert.equal(actionFailure({ status: 400, message: 'Insufficient balance' }, false), 'Insufficient balance')
  assert.equal(actionFailure({ status: 422, message: 'Pick two different accounts' }, false), 'Pick two different accounts')
  assert.match(actionFailure({ status: 422, message: 'ValidationError: "amount" must be' }, false), /not valid/)
  assert.match(actionFailure({ status: 0, message: 'x' }, false), /Check Transactions/)
  assert.match(actionFailure({ status: 500, message: 'x' }, true), /Try again/)
})

test('every request passes the real backend schemas', async () => {
  let v
  try {
    v = await import('../../backend/src/service/validationService.js')
  } catch (err) {
    return assert.fail(`cannot load the backend schemas: ${err.message}`)
  }
  const ids = { b1: UUID(1), c1: UUID(2), i1: UUID(3) }
  const acc = (id) => ({ ...by(id), publicId: ids[id] })
  for (const [kind, account, other, text] of [['transfer', acc('b1'), ids.i1, '12400'], ['pay', acc('c1'), ids.b1, '1000'], ['add', acc('i1'), ids.b1, '500.5']]) {
    const { error } = v.validationTransferBody.validate(moveRequest(kind, account, other, text).body)
    assert.equal(error, undefined, `${kind}: ${error?.message}`)
  }
  assert.equal(v.validationCorrectBalanceBody.validate(balanceView(by('b1'), '0', fmtR).request.body).error, undefined)
  assert.equal(v.validationCorrectBalanceBody.validate(balanceView(by('c1'), '1500', fmtR).request.body).error, undefined)
  assert.equal(v.validationUpdateAccountBody.validate(patchRequest(by('b1'), { isDefault: 1 }).body).error, undefined)
  assert.equal(v.validationUpdateAccountBody.validate(patchRequest(by('b1'), { isActive: 0 }).body).error, undefined)
  assert.equal(v.validationUpdateAccountBody.validate(balanceView(by('i1'), '55000', fmtR).request.body).error, undefined)
})

test('turning an account off or on says how many repeating payments are paused', () => {
  const tasks = [
    { status: 1, account: { publicId: 'b1' } }, { status: 0, account: { publicId: 'b1' } }, { status: 0, toAccount: { publicId: 'b1' } },
    { status: 0, account: { publicId: 'x' } }
  ]
  const acc = { publicId: 'b1', name: 'HDFC' }
  // off: the active ones are paused now
  assert.equal(pausedNote(tasks, acc, false), '. 1 repeating payment using it is paused.')
  // on: the server does not resume them, so the paused ones are named
  assert.equal(pausedNote(tasks, acc, true), '. 2 repeating payments using it are paused. Resume them from Recurring.')
  assert.equal(pausedNote([tasks[1]], acc, true), '. 1 repeating payment using it is paused. Resume it from Recurring.')
  // nothing to say: no note; an unknown list (the request failed) adds nothing either
  assert.equal(pausedNote([tasks[3]], acc, true), '')
  assert.equal(pausedNote(null, acc, false), '')
  assert.equal(recurringUsing(tasks, acc, 0), 2)
})
