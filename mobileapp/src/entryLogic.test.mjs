import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withPublicIds, accountLabelOf, availableOf, buildPayload, closedNote, dateOf, directionSentence, fromAccounts, newForm, parseAmount, paysOut, personOptions, saveFailure, settle, titleFor, toAccounts, typeOf, validate, withDay, withKind, withTab } from './entryLogic.js'

const ACCOUNTS = [
  { publicId: 'a1', name: 'KOTAK', type: 'BANK', balance: '48250', isActive: 1, isDefault: 1 },
  { publicId: 'a2', name: 'SBI CC', type: 'CREDIT_CARD', balance: '-1000', creditLimit: '50000', isActive: 1 },
  { publicId: 'a3', name: 'Zerodha', type: 'INVESTMENT', balance: '0', isActive: 1 },
  { publicId: 'a4', name: 'Old', type: 'BANK', balance: '5', isActive: 0 },
  { publicId: 'a5', name: 'Gone', type: 'BANK', balance: '5', isActive: 1, isDeleted: 1 }
]
const UUID = (n) => `00000000-0000-4000-8000-00000000000${n}`
const NOW = new Date(2026, 11, 30, 14, 30)
const filled = (patch) => ({ ...newForm(), amount: '640', accountId: UUID(1), categoryId: UUID(2), ...patch })

test('amount: strict, no float surprises', () => {
  assert.equal(parseAmount('640'), 640)
  assert.equal(parseAmount('1,500'), 1500)
  assert.equal(parseAmount('12.5'), 12.5)
  assert.equal(parseAmount('12.345'), null)
  assert.equal(parseAmount('0'), null)
  assert.equal(parseAmount('-5'), null)
  assert.equal(parseAmount('1e3'), null)
  assert.equal(parseAmount(''), null)
  assert.equal(parseAmount('1000000000001'), null)
  assert.equal(parseAmount('1000000000000'), 1e12)
})

test('account lists: active only, and no investment account when money pays out', () => {
  const names = (list) => list.map((a) => a.name)
  assert.deepEqual(names(fromAccounts(ACCOUNTS, newForm())), ['KOTAK', 'SBI CC'])
  assert.deepEqual(names(fromAccounts(ACCOUNTS, { ...newForm(), tab: 'income' })), ['KOTAK', 'SBI CC', 'Zerodha'])
  assert.deepEqual(names(toAccounts(ACCOUNTS, { ...newForm(), tab: 'transfer', accountId: 'a1' })), ['SBI CC', 'Zerodha'])
  assert.equal(paysOut({ ...newForm(), tab: 'debt', kind: 'debt', direction: 'BORROWED' }), false)
  assert.equal(paysOut({ ...newForm(), tab: 'debt', kind: 'repayment', direction: 'REPAY_OUT' }), true)
})

test('settle: default account, and a stale account is replaced when the direction starts paying out', () => {
  assert.equal(settle(newForm(), ACCOUNTS).accountId, 'a1')
  const income = settle({ ...newForm(), tab: 'income', accountId: 'a3' }, ACCOUNTS)
  assert.equal(income.accountId, 'a3') // investment may receive
  const expense = settle({ ...income, tab: 'expense' }, ACCOUNTS)
  assert.equal(expense.accountId, 'a1') // but cannot pay
  const borrowed = settle({ ...newForm(), tab: 'debt', kind: 'debt', direction: 'BORROWED', accountId: 'a3' }, ACCOUNTS)
  assert.equal(borrowed.accountId, 'a3')
  assert.equal(settle({ ...borrowed, direction: 'LENT' }, ACCOUNTS).accountId, 'a1')
  // a picked account stays when accounts load again
  assert.equal(settle({ ...newForm(), accountId: 'a2' }, ACCOUNTS).accountId, 'a2')
  // "To" equal to "From" is cleared
  assert.equal(settle({ ...newForm(), tab: 'transfer', accountId: 'a1', toAccountId: 'a1' }, ACCOUNTS).toAccountId, '')
  assert.equal(settle({ ...newForm(), tab: 'transfer', accountId: 'a1', toAccountId: 'a2' }, ACCOUNTS).toAccountId, 'a2')
})

test('switching type clears the category and resets the direction', () => {
  const f = withTab({ ...newForm(), categoryId: 'c1' }, 'income')
  assert.equal(f.categoryId, '')
  const debt = withTab(f, 'debt')
  assert.equal(debt.direction, 'LENT')
  const repay = withKind(debt, 'repayment')
  assert.equal(repay.direction, 'REPAY_IN')
  assert.equal(typeOf(repay), 'repayment')
  assert.equal(withKind(repay, 'debt').direction, 'LENT')
  assert.equal(withTab(repay, 'expense').tab, 'expense')
  assert.equal(withTab(withTab(repay, 'expense'), 'debt').direction, 'REPAY_IN')
})

test('available: a card without a limit shows nothing instead of 0', () => {
  assert.equal(availableOf(ACCOUNTS[0]), 48250)
  assert.equal(availableOf(ACCOUNTS[1]), 49000)
  assert.equal(availableOf({ type: 'CREDIT_CARD', balance: '-10', creditLimit: '0' }), null)
  assert.equal(availableOf(undefined), null)
})

test('dates: no day picked is now; a picked day (any day) keeps the time of saving', () => {
  assert.equal(dateOf(newForm(), NOW), NOW)
  assert.equal(dateOf({ date: new Date(2026, 11, 29) }, NOW).getTime(), new Date(2026, 11, 29, 14, 30).getTime())
  assert.equal(dateOf({ date: new Date(2025, 0, 31) }, NOW).getTime(), new Date(2025, 0, 31, 14, 30).getTime())
  assert.equal(dateOf({ date: new Date(2027, 1, 1) }, NOW).getDate(), 1) // a future day is allowed, as on the web
  assert.equal(withDay(new Date(2026, 11, 28, 9, 5), new Date(2026, 0, 5)).getHours(), 9)
})

test('title: typed, else category or person, else a plain word; the server needs 2 to 100', () => {
  assert.equal(titleFor(filled({ title: ' Zomato ' }), {}), 'Zomato')
  assert.equal(titleFor(filled(), { category: 'Food' }), 'Food')
  assert.equal(titleFor(filled(), { category: 'X' }), 'Transaction')
  assert.equal(titleFor(filled({ tab: 'debt' }), { party: 'A' }), 'Transaction')
  assert.equal(titleFor(filled({ tab: 'debt' }), { party: 'Rahul' }), 'Rahul')
  assert.equal(titleFor(filled({ tab: 'transfer' }), {}), 'Transfer')
  assert.equal(titleFor(filled(), { category: 'x'.repeat(101) }), 'Transaction')
})

test('validate: the plain mistakes, each with its own sentence', () => {
  const ok = filled()
  assert.equal(validate(ok, ACCOUNTS.map((a) => ({ ...a, publicId: a.publicId }))), 'Choose another account.') // UUID ids are not in this list
  assert.equal(validate(ok), '')
  assert.match(validate({ ...ok, amount: '' }), /amount/)
  assert.match(validate({ ...ok, accountId: '' }), /account/)
  assert.match(validate({ ...ok, categoryId: '' }), /category/)
  assert.match(validate({ ...ok, title: 'a' }), /title/)
  assert.match(validate({ ...ok, notes: 'n'.repeat(501) }), /Notes/)
  const transfer = filled({ tab: 'transfer', toAccountId: UUID(1) })
  assert.match(validate(transfer), /two different/)
  assert.match(validate({ ...transfer, toAccountId: '' }), /moves? money to|to\./)
  assert.equal(validate({ ...transfer, toAccountId: UUID(3) }), '')
  assert.match(validate(filled({ tab: 'debt', kind: 'debt', direction: 'LENT' })), /person/)
  assert.equal(validate(filled({ tab: 'debt', kind: 'debt', direction: 'LENT', partyId: UUID(4) })), '')
})

const SHAPES = {
  expense: filled({ tab: 'expense' }),
  income: filled({ tab: 'income' }),
  transfer: filled({ tab: 'transfer', toAccountId: UUID(3), categoryId: UUID(2) }),
  lent: filled({ tab: 'debt', kind: 'debt', direction: 'LENT', partyId: UUID(4), categoryId: UUID(2) }),
  borrowed: filled({ tab: 'debt', kind: 'debt', direction: 'BORROWED', partyId: UUID(4) }),
  repayIn: filled({ tab: 'debt', kind: 'repayment', direction: 'REPAY_IN', partyId: UUID(4) }),
  repayOut: filled({ tab: 'debt', kind: 'repayment', direction: 'REPAY_OUT', partyId: UUID(4) })
}

test('payload: only the fields of the active type, nothing stale', () => {
  const p = (k) => buildPayload(SHAPES[k], { now: NOW, names: { category: 'Food', party: 'Rahul' } })
  assert.deepEqual(p('expense'), { date: NOW.toISOString(), accountId: UUID(1), type: 'expense', amount: 640, title: 'Food', categoryId: UUID(2), notes: '', tags: [], pendingStatus: 0 })
  assert.equal(p('income').type, 'income')
  assert.equal(p('income').categoryId, UUID(2))
  assert.equal(p('transfer').categoryId, null)
  assert.equal(p('transfer').targetAccountId, UUID(3))
  assert.equal(p('transfer').title, 'Transfer')
  for (const [key, type, debtType] of [['lent', 'debt', 'LENT'], ['borrowed', 'debt', 'BORROWED'], ['repayIn', 'repayment', 'REPAY_IN'], ['repayOut', 'repayment', 'REPAY_OUT']]) {
    const body = p(key)
    assert.equal(body.type, type)
    assert.equal(body.debtType, debtType)
    assert.equal(body.partyId, UUID(4))
    assert.equal(body.categoryId, null)
    assert.equal(body.title, 'Rahul')
    assert.equal('targetAccountId' in body, false)
  }
  assert.equal('partyId' in p('expense'), false)
  assert.equal('debtType' in p('transfer'), false)
})

test('payload: tags split, pending flag, notes trimmed, a picked day at the time of saving', () => {
  const body = buildPayload(filled({ tags: ' food, ,travel ', pending: true, notes: ' hi ', date: new Date(2026, 11, 29) }), { now: NOW, names: {} })
  assert.deepEqual(body.tags, ['food', 'travel'])
  assert.equal(body.pendingStatus, 1)
  assert.equal(body.notes, 'hi')
  assert.equal(body.date, new Date(2026, 11, 29, 14, 30).toISOString())
})

test('every built payload passes the backend create schema', async () => {
  let schema
  try {
    ({ validationTransactionBody: schema } = await import('../../backend/src/service/validationService.js'))
  } catch (err) {
    return assert.fail(`cannot load the backend schema: ${err.message}`)
  }
  for (const [name, form] of Object.entries(SHAPES)) {
    const body = buildPayload(form, { now: NOW, names: { category: 'Food', party: 'Rahul' } })
    const { error } = schema.validate(body)
    assert.equal(error, undefined, `${name}: ${error?.message}`)
  }
  const { error } = schema.validate(buildPayload(filled({ amount: '1,500.5', tags: 'a,b', notes: 'x' }), { now: NOW, names: {} }))
  assert.equal(error, undefined)
})

test('save failure: only a 4xx is a definite refusal', () => {
  assert.deepEqual(saveFailure({ status: 400, message: 'Insufficient balance' }), { saved: false, message: 'Insufficient balance' })
  assert.equal(saveFailure({ status: 422, message: 'ValidationError: "x"' }).saved, false)
  assert.doesNotMatch(saveFailure({ status: 422, message: 'ValidationError: "x"' }).message, /ValidationError/)
  for (const status of [0, 500, 502, 401, undefined]) assert.equal(saveFailure({ status, message: 'boom' }).saved, 'unknown', String(status))
  assert.match(saveFailure({ status: 0 }).message, /Check Transactions/)
})

test('people: open first, closed last and marked, with the balance in words', () => {
  const fmt = (n) => `₹${n}`
  const list = personOptions([
    { publicId: 'p1', name: 'Old', isNpa: true, netDebt: 10 },
    { publicId: 'p2', name: 'Rahul', netDebt: 2000 },
    { publicId: 'p3', name: 'Mira', netDebt: -50 },
    { publicId: 'p4', name: 'Zed', netDebt: 0 }
  ], fmt)
  assert.deepEqual(list.map((o) => o.label), ['Rahul · owes you ₹2000', 'Mira · you owe ₹50', 'Zed · no balance', 'Old (closed) · owes you ₹10'])
})

test('direction sentence and closed-person note match the web', () => {
  assert.equal(directionSentence('LENT', 'Rahul', 0), 'You give Rahul money. Your account goes down. Rahul will owe you more.')
  assert.equal(directionSentence('REPAY_IN', 'Rahul', 100), 'Rahul pays you back. Your account goes up. What Rahul owes you goes down.')
  assert.equal(directionSentence('BORROWED', '', 0), 'They give you money. Your account goes up.')
  const fmt = (n) => `₹${n}`
  const closed = { name: 'Old', isNpa: true, netDebt: 100 }
  assert.match(closedNote(closed, 'LENT', '50', fmt), /lowers your net worth by ₹50/)
  assert.equal(closedNote(closed, 'REPAY_IN', '50', fmt), '')
  assert.equal(closedNote({ name: 'Open', netDebt: 100 }, 'LENT', '50', fmt), '')
  assert.equal(closedNote(closed, 'LENT', '', fmt), '')
})

test('hidden parts are not sent: a title, note or tag typed on another tab', () => {
  const debt = buildPayload(filled({ tab: 'debt', kind: 'debt', direction: 'LENT', partyId: UUID(4), title: 'Old title', notes: 'old', tags: 'a', pending: true }), { now: NOW, names: { party: 'Rahul' } })
  assert.equal(debt.title, 'Rahul')
  assert.equal(debt.notes, '')
  assert.deepEqual(debt.tags, [])
  assert.equal(debt.pendingStatus, 0)
  const transfer = buildPayload(filled({ tab: 'transfer', toAccountId: UUID(3), notes: 'old', tags: 'a', pending: true, title: 'Card bill' }), { now: NOW, names: {} })
  assert.equal(transfer.title, 'Card bill')
  assert.equal(transfer.notes, '')
  assert.equal(transfer.pendingStatus, 0)
})

test('amount: a decimal comma is refused, real grouping is read', () => {
  assert.equal(parseAmount('12,50'), null)
  assert.equal(parseAmount('1,500'), 1500)
  assert.equal(parseAmount('1,00,000'), 100000)
  assert.equal(parseAmount('1,500.25'), 1500.25)
  assert.equal(parseAmount(',5'), null)
})

test('account label follows the type, also after leaving Debt', () => {
  let f = withTab(newForm(), 'debt')
  f = { ...f, direction: 'BORROWED' }
  assert.equal(accountLabelOf(f), 'Add to')
  f = withTab(f, 'expense')
  assert.equal(accountLabelOf(f), 'Account')
  assert.equal(accountLabelOf(withTab(f, 'income')), 'Add to')
  assert.equal(accountLabelOf(withTab(f, 'transfer')), 'From')
})

test('no default account: the person chooses; an investment default falls back to the first spendable', () => {
  const plain = ACCOUNTS.map((a) => ({ ...a, isDefault: 0 }))
  assert.equal(settle(newForm(), plain).accountId, '')
  const investDefault = plain.map((a) => (a.publicId === 'a3' ? { ...a, isDefault: 1 } : a))
  assert.equal(settle(newForm(), investDefault).accountId, 'a1')
})

test('the accounts list sends id, not publicId: both work', () => {
  const list = withPublicIds([{ id: 'x1', name: 'A' }, { publicId: 'x2', id: 'x2', name: 'B' }])
  assert.deepEqual(list.map((a) => a.publicId), ['x1', 'x2'])
  assert.deepEqual(withPublicIds(undefined), [])
  assert.equal(settle(newForm(), withPublicIds([{ id: 'x1', type: 'BANK', isActive: 1, isDefault: 1 }])).accountId, 'x1')
})
