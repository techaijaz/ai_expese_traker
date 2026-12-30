import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alreadyMoved, availableForEdit, hasExtrasSaved, changedFields, editBody, editRequest, entryEffectOn, formFromEntry, lockOf, monthGrid, ownAccounts, updateLabel, validateEdit, withOwn } from './editLogic.js'
import { closedNote, fromAccounts, settle, withDay, withTab } from './entryLogic.js'

const UUID = (n) => `00000000-0000-4000-8000-00000000000${n}`
let schema
test.before(async () => { ({ validationUpdateTransactionBody: schema } = await import('../../backend/src/service/validationService.js')) })
const ok = (body) => assert.equal(schema.validate(body).error, undefined, JSON.stringify(body))

// rows exactly as GET /transactions sends them
const expense = { publicId: UUID(9), type: 'expense', amount: '450.00', title: 'Dinner', date: '2026-12-28T14:30:00.000Z', debtType: null, notes: 'Team dinner', tags: ['work'], pendingStatus: 0, accountId: { publicId: UUID(1), name: 'HDFC' }, targetAccountId: null, categoryId: { publicId: UUID(2), name: 'Food' }, partyId: null }
const lent = { ...expense, type: 'debt', debtType: 'LENT', title: 'Lent to Ali', categoryId: null, partyId: { publicId: UUID(3), name: 'Ali' }, notes: '', tags: [] }
const move = { ...expense, type: 'transfer', title: 'Move', categoryId: null, targetAccountId: { publicId: UUID(4), name: 'SBI' } }
const form = (txn, patch = {}) => ({ ...formFromEntry(txn), ...patch })

test('the form is filled from the saved entry', () => {
  const f = formFromEntry(expense)
  assert.equal(f.tab, 'expense')
  assert.equal(f.amount, '450')
  assert.equal(f.accountId, UUID(1))
  assert.equal(f.categoryId, UUID(2))
  assert.equal(f.tags, 'work')
  const d = formFromEntry(lent)
  assert.deepEqual([d.tab, d.kind, d.direction, d.partyId], ['debt', 'debt', 'LENT', UUID(3)])
  assert.deepEqual([formFromEntry({ ...lent, type: 'repayment', debtType: 'REPAYMENT_IN' }).kind, formFromEntry({ ...lent, type: 'repayment', debtType: 'REPAYMENT_IN' }).direction], ['repayment', 'REPAY_IN'])
  assert.equal(formFromEntry(move).toAccountId, UUID(4))
  assert.equal(formFromEntry({ ...expense, accountId: UUID(1), categoryId: UUID(2) }).accountId, UUID(1)) // bare ids work too
})

test('nothing changed sends nothing, and says so on the button', () => {
  assert.equal(editBody(form(expense), expense), null)
  assert.equal(editRequest(form(expense), expense), null)
  assert.equal(updateLabel(form(expense), expense), 'Nothing changed yet')
  assert.equal(editBody(form(expense, { amount: '450.00' }), expense), null) // 450 and 450.00 are the same amount
})

test('only the changed fields are sent: notes, tags, status, title and the time are never wiped', () => {
  const body = editBody(form(expense, { amount: '600' }), expense)
  assert.deepEqual(body, { amount: 600 })
  ok(body)
  assert.deepEqual(editBody(form(expense, { notes: '  new  ' }), expense), { notes: 'new' })
  assert.deepEqual(editBody(form(expense, { tags: 'work, food' }), expense), { tags: ['work', 'food'] })
  assert.deepEqual(editBody(form(expense, { pending: true }), expense), { pendingStatus: 1 })
  assert.deepEqual(editBody(form(expense, { title: 'Lunch' }), expense), { title: 'Lunch' })
  assert.deepEqual(editBody(form(expense, { notes: '' }), expense), { notes: '' }) // a cleared note is a real change
  assert.equal(editRequest(form(expense, { amount: '600' }), expense).path, `/transactions/${UUID(9)}`)
  assert.equal(editRequest(form(expense, { amount: '600' }), expense).method, 'PATCH')
})

test('the date: only a different day is sent, at the entry\'s own time of day', () => {
  const was = formFromEntry(expense).date
  assert.equal(editBody(form(expense, { date: new Date(was.getFullYear(), was.getMonth(), was.getDate(), 1, 1) }), expense), null)
  const picked = new Date(2026, 10, 3)
  const body = editBody(form(expense, { date: picked }), expense)
  const sent = new Date(body.date)
  assert.deepEqual([sent.getFullYear(), sent.getMonth(), sent.getDate()], [2026, 10, 3])
  assert.deepEqual([sent.getHours(), sent.getMinutes()], [was.getHours(), was.getMinutes()])
  ok(body)
  assert.equal(withDay(new Date(2026, 11, 28, 14, 30), new Date(2026, 0, 5)).getHours(), 14)
})

test('account, category, person, direction and transfer target', () => {
  assert.deepEqual(editBody(form(expense, { accountId: UUID(5) }), expense), { accountId: UUID(5) })
  assert.deepEqual(editBody(form(expense, { categoryId: UUID(6) }), expense), { categoryId: UUID(6) })
  assert.deepEqual(editBody(form(lent, { partyId: UUID(7) }), lent), { partyId: UUID(7) })
  assert.deepEqual(editBody(form(lent, { direction: 'BORROWED' }), lent), { debtType: 'BORROWED' })
  assert.deepEqual(editBody(form(move, { toAccountId: UUID(8) }), move), { targetAccountId: UUID(8) })
  for (const b of [{ accountId: UUID(5) }, { debtType: 'BORROWED' }, { targetAccountId: UUID(8) }]) ok(b)
})

test('changing the type sends everything the new type needs', () => {
  const toIncome = withTab(form(expense), 'income')
  const body = editBody({ ...toIncome, categoryId: UUID(6) }, expense)
  assert.deepEqual(body, { type: 'income', categoryId: UUID(6) })
  ok(body)
  const toTransfer = withTab(form(expense), 'transfer')
  const t = editBody({ ...toTransfer, toAccountId: UUID(4) }, expense)
  assert.deepEqual(t, { type: 'transfer', targetAccountId: UUID(4), categoryId: null })
  ok(t)
  const toLoan = { ...withTab(form(expense), 'debt'), kind: 'debt', direction: 'LENT', partyId: UUID(3) }
  const l = editBody(toLoan, expense, { names: { party: 'Ali' } })
  assert.deepEqual(l, { type: 'debt', categoryId: null, partyId: UUID(3), debtType: 'LENT' }) // the title stays as it was
  ok(l)
})

test('the server\'s own words for what is changed', () => {
  const f = form(expense, { amount: '1', accountId: UUID(5) })
  assert.deepEqual([...changedFields(f, expense)].sort(), ['account', 'amount'])
  assert.equal(updateLabel(f, expense), 'Update expense')
  assert.equal(updateLabel(form(lent, { amount: '5' }), lent), 'Update loan')
})

test('locked entries: a deleted account, an EMI, a prepayment; an ordinary repayment is not', () => {
  assert.match(lockOf({ ...expense, accountDeleted: true }), /was deleted/)
  assert.match(lockOf({ ...expense, type: 'repayment', title: 'EMI Payment - HDFC (Inst#3)' }), /Delete it to make the instalment due again/)
  assert.match(lockOf({ ...expense, type: 'repayment', title: 'Prepayment - HDFC' }), /prepayment cannot be edited/)
  assert.equal(lockOf({ ...expense, type: 'repayment', title: 'Paid Ali' }), '')
  assert.equal(lockOf(expense), '')
})

test('the entry\'s own accounts stay choosable when off; a new entry could not pick them', () => {
  const accounts = [
    { publicId: UUID(1), name: 'HDFC', type: 'BANK', isActive: 0 },
    { publicId: UUID(5), name: 'Other', type: 'BANK', isActive: 1, isDefault: 1 },
    { publicId: UUID(6), name: 'Fund', type: 'INVESTMENT', isActive: 0 }
  ]
  const own = ownAccounts(accounts, expense)
  assert.deepEqual(fromAccounts(own, form(expense)).map((a) => a.name), ['HDFC', 'Other'])
  assert.equal(own[0].inactive, true)
  assert.deepEqual(fromAccounts(accounts, form(expense)).map((a) => a.name), ['Other'])
  assert.equal(settle(form(expense), own).accountId, UUID(1)) // not swapped for the default
  assert.equal(validateEdit(form(expense), expense, own), '')
  // an investment account the entry already spent from stays listed
  const fundEntry = { ...expense, accountId: { publicId: UUID(6) } }
  assert.equal(fromAccounts(ownAccounts(accounts, fundEntry), form(fundEntry)).some((a) => a.publicId === UUID(6)), true)
})

test('validation of an edit: an entry that never had a category needs none', () => {
  const opening = { ...expense, categoryId: null, title: 'Opening Balance' }
  const own = ownAccounts([{ publicId: UUID(1), name: 'HDFC', type: 'BANK', isActive: 1 }], opening)
  assert.equal(validateEdit(form(opening), opening, own), '')
  assert.match(validateEdit(form(expense, { categoryId: '' }), expense, own), /category/i)
  assert.match(validateEdit(form(expense, { amount: '0' }), expense, own), /amount/i)
  assert.match(validateEdit(form(expense, { amount: '12,50' }), expense, own), /amount/i)
})

test('available: what this entry already took is added back, whatever its type', () => {
  assert.equal(entryEffectOn(expense, UUID(1)), -450)
  assert.equal(availableForEdit(100, expense, UUID(1)), 550) // 100 left + the 450 this entry took
  assert.equal(availableForEdit(100, lent, UUID(1)), 550) // a LENT took 450 from the account too
  assert.equal(availableForEdit(100, { ...expense, type: 'income' }, UUID(1)), -350) // old income on the account counts against it
  assert.equal(availableForEdit(100, expense, UUID(5)), 100) // another account is untouched
  assert.equal(availableForEdit(null, expense, UUID(1)), null)
  assert.equal(entryEffectOn(move, UUID(4)), 450)
  assert.equal(entryEffectOn(move, UUID(1)), -450)
})

test('own category or person that is gone from the list is added back; never twice', () => {
  const options = [{ value: UUID(6), label: 'Rent' }]
  assert.deepEqual(withOwn(options, UUID(2), 'Food'), [...options, { value: UUID(2), label: 'Food' }])
  assert.equal(withOwn(options, UUID(6), 'Rent').length, 1)
  assert.equal(withOwn(options, '', 'x').length, 1)
})

test('calendar grid: weeks of seven, the 1st on its weekday', () => {
  const grid = monthGrid(new Date(2026, 11, 1)) // 1 Dec 2026 is a Tuesday
  assert.ok(grid.every((w) => w.length === 7))
  assert.equal(grid[0].findIndex((d) => d), 2)
  assert.equal(grid.flat().filter(Boolean).length, 31)
  assert.equal(grid.flat().filter(Boolean).at(-1).getDate(), 31)
  assert.equal(monthGrid(new Date(2026, 1, 1)).flat().filter(Boolean).length, 28)
})

test('closed-person warning judges an edit by what it changes', () => {
  const closed = { name: 'Ali', isNpa: 1, netDebt: '100' } // already includes this LENT 100
  const money = (n) => `₹${n}`
  assert.equal(alreadyMoved(lent, UUID(3)), 450)
  assert.equal(alreadyMoved(lent, UUID(7)), 0) // another person: the whole entry is new there
  assert.equal(alreadyMoved(expense, UUID(3)), 0)
  assert.equal(alreadyMoved({ ...lent, type: 'repayment', debtType: 'REPAYMENT_IN' }, UUID(3)), -450)
  assert.equal(alreadyMoved(null, UUID(3)), 0)
  const same = closedNote(closed, 'LENT', '450', money, alreadyMoved(lent, UUID(3)))
  assert.equal(same, '') // unchanged: no warning
  assert.match(closedNote(closed, 'LENT', '500', money, 450), /Putting ₹50 here lowers/) // raised by 50
  assert.match(closedNote(closed, 'LENT', '450', money, 0), /Putting ₹450 here lowers/) // a different person
})

test('notes, tags or Pending on the entry open the extra details', () => {
  assert.equal(hasExtrasSaved(expense), true)
  assert.equal(hasExtrasSaved({ ...expense, notes: '', tags: [] }), false)
  assert.equal(hasExtrasSaved({ ...expense, notes: '', tags: [], pendingStatus: 1 }), true)
  assert.equal(hasExtrasSaved(null), false)
})
