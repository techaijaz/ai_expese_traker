import { test } from 'node:test'
import assert from 'node:assert/strict'
import { budgetPath, categoryOptions, daysLeft, deleteLines, deleteRequest, emptyForm, entriesPath, failure, formFrom, meterTone, monthLine, rowView, saveRequest, sortRows, totalsOf, unchanged, validate } from './budgetLogic.js'
import { validationBudgetBody, validationUpdateBudgetBody } from '../../backend/src/service/validationService.js'

const money = (n) => `₹${n}`
const DEC = new Date(2026, 11, 30)
const row = (o = {}) => ({ id: 'b1', categoryId: 'c1', categoryName: 'Food', categoryIcon: 'Utensils', budgetAmount: 5000, spentAmount: 1000, remaining: 4000, percent: 20, over: false, notes: null, ...o })
const UUID = '6f1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6c'

test('month parameter and days left (today counts, current month only)', () => {
  assert.equal(budgetPath(new Date(2026, 0, 1)), '/budget/performance?month=2026-01')
  assert.equal(daysLeft(new Date(2026, 11, 1), DEC), 2)
  assert.equal(daysLeft(new Date(2026, 11, 1), new Date(2026, 11, 31)), 1)
  assert.equal(daysLeft(new Date(2026, 10, 1), DEC), null)
  assert.equal(monthLine(new Date(2026, 11, 1), DEC), '2 days left in December')
  assert.equal(monthLine(new Date(2026, 11, 1), new Date(2026, 11, 31)), '1 day left in December')
  assert.equal(monthLine(new Date(2026, 10, 1), DEC), '')
})

test('rows sort by percent, highest first, without changing the input', () => {
  const rows = [row({ id: 'a', percent: 20 }), row({ id: 'b', percent: 130 }), row({ id: 'c', percent: 85 })]
  assert.deepEqual(sortRows(rows).map((r) => r.id), ['b', 'c', 'a'])
  assert.equal(rows[0].id, 'a')
})

test('totals: rounded, Over only when spent is really more', () => {
  assert.deepEqual(totalsOf([row({ budgetAmount: 100, spentAmount: 40 })]), { budgeted: 100, spent: 40, over: false, gap: 60 })
  const noise = totalsOf([row({ budgetAmount: 0.3, spentAmount: 0.1 }), row({ budgetAmount: 0, spentAmount: 0.2 })])
  assert.equal(noise.over, false)
  assert.equal(noise.gap, 0)
  assert.equal(totalsOf([row({ budgetAmount: 100, spentAmount: 130 })]).over, true)
  assert.equal(totalsOf([row({ budgetAmount: '100.50', spentAmount: '30.25' })]).gap, 70.25)
  assert.deepEqual(totalsOf([]), { budgeted: 0, spent: 0, over: false, gap: 0 })
})

test('meter colour: red only when over (the server says), amber from 80, accent otherwise', () => {
  assert.equal(meterTone(79, false), 'accent')
  assert.equal(meterTone(80, false), 'amber')
  assert.equal(meterTone(100, false), 'amber') // used up, not over
  assert.equal(meterTone(100, true), 'red')
  assert.equal(meterTone(101, true), 'red')
})

test('row text: per-day only this month and only while something is left', () => {
  const m = new Date(2026, 11, 1)
  const a = rowView(row({ budgetAmount: 5000, spentAmount: 1000, percent: 20 }), m, money, DEC)
  assert.equal(a.line, '₹1000 of ₹5000 · ₹2000 a day left')
  assert.equal(a.leftText, '₹4000 left')
  assert.equal(a.tone, 'accent')
  assert.equal(a.icon, 'Utensils')
  const past = rowView(row(), new Date(2026, 10, 1), money, DEC)
  assert.equal(past.line, '₹1000 of ₹5000')
  const over = rowView(row({ spentAmount: 6200, percent: 124, over: true }), m, money, DEC)
  assert.equal(over.leftText, '₹1200 over')
  assert.equal(over.line, '₹6200 of ₹5000')
  assert.equal(over.over, true)
  assert.equal(over.meter, 100)
  assert.equal(over.tone, 'red')
  // 100 is spread over 3 days: whole rupees, rounded down, never promising more than is left
  const days3 = rowView(row({ budgetAmount: 100, spentAmount: 0 }), m, money, new Date(2026, 11, 29))
  assert.equal(days3.line, '₹0 of ₹100 · ₹33 a day left')
  const spentAll = rowView(row({ spentAmount: 5000, percent: 100 }), m, money, DEC)
  assert.equal(spentAll.line, '₹5000 of ₹5000')
  assert.equal(spentAll.leftText, '₹0 left')
})

test('an unknown icon is a Tag, a missing one a Folder, a missing name Unknown', () => {
  const m = new Date(2026, 11, 1)
  assert.equal(rowView(row({ categoryIcon: 'NoSuchIcon' }), m, money, DEC).icon, 'Tag')
  assert.equal(rowView(row({ categoryIcon: null }), m, money, DEC).icon, 'Folder')
  assert.equal(rowView(row({ categoryName: null }), m, money, DEC).name, 'Unknown')
})

test('category choices: one a budget already counts is disabled, with the reason in its label', () => {
  const cats = [
    { id: 'c1', name: 'Food', parentId: null },
    { id: 'c9', name: 'Pizza', parentId: { publicId: 'c1', name: 'Food' } },
    { id: 'c2', name: 'Rent', parentId: null }
  ]
  const out = categoryOptions(cats, [row()])
  assert.deepEqual(out, [
    { value: 'c1', label: 'Food (has a budget)', disabled: true },
    { value: 'c9', label: 'Pizza (Food already counts it)', disabled: true },
    { value: 'c2', label: 'Rent', disabled: false }
  ])
  // a parent whose subcategory has a budget
  const sub = categoryOptions(cats, [row({ categoryId: 'c9', categoryName: 'Pizza' })])
  assert.equal(sub[0].label, 'Food (Pizza has its own budget)')
  assert.equal(sub[0].disabled, true)
  assert.equal(categoryOptions([{ publicId: 'c3', name: 'Fun' }], [])[0].value, 'c3')
})

test('validation: limit 1 to 10,00,00,000, notes up to 250, a category when adding', () => {
  const f = (o) => ({ ...emptyForm(), categoryId: UUID, amount: '5000', ...o })
  assert.equal(validate(f()), '')
  assert.notEqual(validate(f({ categoryId: '' })), '')
  assert.equal(validate(f({ categoryId: '' }), { editing: true }), '')
  assert.notEqual(validate(f({ amount: '' })), '')
  assert.notEqual(validate(f({ amount: '0' })), '')
  assert.notEqual(validate(f({ amount: '0.5' })), '')
  assert.equal(validate(f({ amount: '1' })), '')
  assert.equal(validate(f({ amount: '1,00,00,000' })), '')
  assert.notEqual(validate(f({ amount: '100000001' })), '')
  assert.notEqual(validate(f({ amount: '1e3' })), '')
  assert.notEqual(validate(f({ amount: '12,50' })), '')
  assert.equal(validate(f({ notes: 'x'.repeat(250) })), '')
  assert.notEqual(validate(f({ notes: 'x'.repeat(251) })), '')
})

test('requests pass the real server schemas', () => {
  const add = saveRequest({ categoryId: UUID, amount: '1,500.50', notes: '  rent  ' })
  assert.equal(add.method, 'POST')
  assert.equal(add.path, '/budget')
  assert.deepEqual(add.body, { categoryId: UUID, amount: 1500.5, notes: 'rent' })
  assert.equal(validationBudgetBody.validate(add.body).error, undefined)
  assert.equal(validationBudgetBody.validate(saveRequest({ categoryId: UUID, amount: '100000000', notes: '' }).body).error, undefined)
  assert.equal(validationBudgetBody.validate(saveRequest({ categoryId: UUID, amount: '1', notes: 'x'.repeat(250) }).body).error, undefined)

  const r = row({ id: UUID, notes: 'old' })
  const edit = saveRequest({ ...formFrom(r), amount: '6000', notes: '' }, r)
  assert.equal(edit.method, 'PATCH')
  assert.equal(edit.path, `/budget/${UUID}`)
  assert.deepEqual(edit.body, { amount: 6000, notes: '' }) // no category, and a cleared note is sent as ''
  assert.equal(validationUpdateBudgetBody.validate(edit.body).error, undefined)
  // only what changed is sent, so a notes edit never writes the amount back
  assert.deepEqual(saveRequest({ ...formFrom(r), notes: 'new' }, r).body, { notes: 'new' })
  assert.deepEqual(saveRequest({ ...formFrom(r), amount: '7000' }, r).body, { amount: 7000 })
  assert.equal(unchanged(formFrom(r), r), true)
  assert.equal(unchanged({ ...formFrom(r), notes: 'x' }, r), false)

  assert.equal(saveRequest({ categoryId: UUID, amount: '0', notes: '' }), null)
  assert.equal(saveRequest({ categoryId: '', amount: '5', notes: '' }), null)
  assert.deepEqual(deleteRequest(r), { method: 'DELETE', path: `/budget/${UUID}`, body: undefined })
})

test('the form starts from the row; recent spending asks for that category, expenses, that month', () => {
  assert.deepEqual(formFrom(row({ notes: 'x', budgetAmount: '5000.00' })), { categoryId: 'c1', amount: '5000', notes: 'x' })
  const path = entriesPath(row(), new Date(2026, 11, 1))
  assert.ok(path.includes('type=expense') && path.includes('categoryId=c1'))
  assert.ok(path.includes(encodeURIComponent('2026-12-01T00:00:00')) && path.includes(encodeURIComponent('2026-12-31T23:59:59')))
})

test('delete words and failure wording', () => {
  assert.deepEqual(deleteLines(row(), money), { title: 'Delete Food budget?', text: 'The ₹5000 monthly limit goes away. Your Food spending stays in Transactions.' })
  assert.match(failure({ status: 409, message: 'Food already counts what Pizza spends. Edit or remove that budget first.' }), /already counts/)
  assert.match(failure({ status: 422, message: 'A budget can only be set on an expense category.' }), /expense category/)
  assert.match(failure({ status: 0 }), /Try again/)
  assert.match(failure({ status: 422, message: '"amount" must be…' }), /not valid/)
})
