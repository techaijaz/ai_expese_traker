import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DONE, accountsText, categoryItems, deleteLines, deleteRequest, doneWord, emptyForm, formFrom, formAccounts, patchForm, payKey, isActive, monthTotals,
  needsYou, payLine, payRequest, rowView, saveRequest, sectionsOf, settleForm, toggleRequest, unchanged, validate, whenText, ymd
} from './recurringLogic.js'
import { validationRecurringBody, validationUpdateRecurringBody, validationRecurringToggleBody, validationRecurringPayBody } from '../../backend/src/service/validationService.js'

const money = (n) => `₹${n}`
const NOW = new Date(2026, 11, 30, 15, 0) // 30 Dec 2026, afternoon
const A1 = '6f1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6c'
const A2 = '7a1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6d'
const C1 = '8b1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6e'
const rule = (o = {}) => ({
  publicId: 'r1', title: 'Rent', amount: '18000.00', type: 'EXPENSE', frequency: 'MONTHLY', startDate: '2026-01-01', nextDueDate: '2026-12-30',
  status: 1, entryType: 'manual', notes: null, category: { publicId: C1, name: 'Rent' }, account: { publicId: A1, name: 'HDFC' }, toAccount: null, ...o
})
const accounts = [
  { publicId: A1, name: 'HDFC', type: 'BANK', isActive: 1, isDefault: 1 },
  { publicId: A2, name: 'Zerodha', type: 'INVESTMENT', isActive: 1 }
]

test('active, and who waits on the person', () => {
  assert.equal(isActive(rule()), true)
  assert.equal(isActive(rule({ status: 0 })), false)
  // by hand: due today or late; automatic: only when it is late (the server could not add it)
  assert.equal(needsYou(rule({ nextDueDate: '2026-12-30' }), NOW), true)
  assert.equal(needsYou(rule({ nextDueDate: '2026-12-31' }), NOW), false)
  assert.equal(needsYou(rule({ entryType: 'auto', nextDueDate: '2026-12-30' }), NOW), false)
  assert.equal(needsYou(rule({ entryType: 'auto', nextDueDate: '2026-12-29' }), NOW), true)
  assert.equal(needsYou(rule({ status: 0, nextDueDate: '2026-12-01' }), NOW), false)
})

test('when text and the button word', () => {
  assert.equal(whenText('2026-12-28', NOW), '2 days late')
  assert.equal(whenText('2026-12-29', NOW), '1 day late')
  assert.equal(whenText('2026-12-30', NOW), 'Today')
  assert.equal(whenText('2026-12-31', NOW), 'Tomorrow')
  assert.equal(whenText('2027-01-04', NOW), 'In 5 days')
  assert.match(whenText('2027-02-03', NOW), /3/)
  assert.deepEqual(DONE, { EXPENSE: 'Mark paid', INCOME: 'Mark received', TRANSFER: 'Mark done' })
  assert.equal(doneWord(rule()), 'Mark paid')
  assert.equal(doneWord(rule({ type: 'INCOME' })), 'Mark received')
  assert.equal(doneWord(rule({ entryType: 'auto' })), 'Add now')
})

test('sections: waiting, coming up, paused; each by date', () => {
  const rules = [
    rule({ publicId: 'a', nextDueDate: '2027-01-05' }),
    rule({ publicId: 'b', nextDueDate: '2026-12-30' }),
    rule({ publicId: 'c', nextDueDate: '2026-12-31' }),
    rule({ publicId: 'd', status: 0 }),
    rule({ publicId: 'e', entryType: 'auto', nextDueDate: '2026-12-20' })
  ]
  const s = sectionsOf(rules, NOW)
  assert.deepEqual(s.waiting.map((r) => r.publicId), ['e', 'b'])
  assert.deepEqual(s.upcoming.map((r) => r.publicId), ['c', 'a'])
  assert.deepEqual(s.paused.map((r) => r.publicId), ['d'])
})

test('month totals: active rules only, scaled to a month; Next is the first coming up', () => {
  const rules = [
    rule({ amount: '1000', frequency: 'MONTHLY' }),
    rule({ amount: '300', frequency: 'QUARTERLY', nextDueDate: '2026-12-31' }),
    rule({ type: 'INCOME', amount: '85000', frequency: 'MONTHLY', nextDueDate: '2027-01-05' }),
    rule({ amount: '9999', status: 0 }),
    rule({ type: 'TRANSFER', amount: '500' })
  ]
  const t = monthTotals(rules, NOW)
  assert.equal(t.out, 1100)
  assert.equal(t.in, 85000)
  assert.equal(t.next.nextDueDate, '2026-12-31')
  assert.equal(monthTotals([], NOW).next, undefined)
})

test('a row: signed amount, how it is added, late in red', () => {
  const v = rowView(rule({ nextDueDate: '2026-12-28' }), money, NOW)
  assert.equal(v.title, 'Rent')
  assert.equal(v.amountText, '−₹18000')
  assert.equal(v.when, '2 days late')
  assert.equal(v.late, true)
  assert.equal(v.line, 'Monthly · HDFC · By hand')
  assert.equal(rowView(rule({ type: 'INCOME', entryType: 'auto' }), money, NOW).amountText, '+₹18000')
  assert.equal(rowView(rule({ type: 'TRANSFER' }), money, NOW).amountText, '₹18000')
  assert.equal(rowView(rule({ status: 0 }), money, NOW).when, 'Paused')
  assert.equal(rowView(rule({ status: 0, nextDueDate: '2026-01-01' }), money, NOW).late, false)
  assert.equal(accountsText(rule({ type: 'TRANSFER', toAccount: { publicId: A2, name: 'Zerodha' } })), 'HDFC → Zerodha')
})

test('dates are written from the local day (never shifted by the time zone)', () => {
  assert.equal(ymd(new Date(2027, 0, 1, 0, 5)), '2027-01-01')
  assert.equal(ymd(new Date(2026, 11, 31, 23, 59)), '2026-12-31')
})

test('a new form starts on the default account and today', () => {
  const f = emptyForm(accounts, NOW)
  assert.equal(f.type, 'EXPENSE')
  assert.equal(f.accountId, A1)
  assert.equal(ymd(f.date), '2026-12-30')
  assert.equal(f.entryType, 'auto')
  assert.equal(f.frequency, 'MONTHLY')
})

test('type and account rules, as on the web', () => {
  const base = { ...emptyForm(accounts, NOW), title: 'SIP', amount: '500', categoryId: C1 }
  // an expense cannot be paid from an investment account: it moves to the default
  assert.equal(settleForm({ ...base, accountId: A2 }, accounts).accountId, A1)
  // income may go into one
  assert.equal(settleForm({ ...base, type: 'INCOME', accountId: A2 }, accounts).accountId, A2)
  // leaving Transfer drops the To account; To equal to From is cleared
  assert.equal(settleForm({ ...base, type: 'EXPENSE', toAccountId: A2 }, accounts).toAccountId, '')
  assert.equal(settleForm({ ...base, type: 'TRANSFER', accountId: A1, toAccountId: A1 }, accounts).toAccountId, '')
  assert.equal(settleForm({ ...base, type: 'TRANSFER', accountId: A1, toAccountId: A2 }, accounts).toAccountId, A2)
})

test('options keep the rule\'s own account and category even when the lists lost them', () => {
  const r = rule({ account: { publicId: 'gone-1', name: 'Old Wallet' }, category: { publicId: 'gone-2', name: 'Old cat' } })
  assert.ok(formAccounts(accounts, r).some((a) => a.publicId === 'gone-1'))
  assert.ok(formAccounts(accounts, null).every((a) => a.publicId !== 'gone-1'))
  const grouped = { EXPENSE: [{ publicId: C1, name: 'Rent' }], INCOME: [] }
  assert.deepEqual(categoryItems(grouped, 'EXPENSE', r).map((o) => o.value), [C1, 'gone-2'])
  assert.deepEqual(categoryItems(grouped, 'INCOME', r).map((o) => o.value), [])
})

test('validation names the first thing wrong', () => {
  const ok = { ...emptyForm(accounts, NOW), title: 'Rent', amount: '18000', categoryId: C1, date: new Date(2027, 0, 1) }
  assert.equal(validate(ok, null, NOW), '')
  assert.match(validate({ ...ok, title: 'Re' }, null, NOW), /3 letters/)
  assert.match(validate({ ...ok, amount: '' }, null, NOW), /amount/i)
  assert.match(validate({ ...ok, amount: '0.5' }, null, NOW), /at least 1/)
  assert.match(validate({ ...ok, amount: '100000001' }, null, NOW), /too large/)
  assert.match(validate({ ...ok, accountId: '' }, null, NOW), /account/i)
  assert.match(validate({ ...ok, categoryId: '' }, null, NOW), /category/i)
  assert.equal(validate({ ...ok, categoryId: '', type: 'TRANSFER', toAccountId: A2 }, null, NOW), '') // a transfer needs no category
  assert.match(validate({ ...ok, type: 'TRANSFER', toAccountId: '' }, null, NOW), /To account/)
  assert.match(validate({ ...ok, notes: 'x'.repeat(251) }, null, NOW), /250/)
  // a new one cannot start in the past; an existing one may sit on a late date
  assert.match(validate({ ...ok, date: new Date(2026, 11, 29) }, null, NOW), /past/i)
  assert.equal(validate({ ...ok, date: new Date(2026, 11, 30) }, null, NOW), '')
  assert.equal(validate({ ...formFrom(rule({ nextDueDate: '2026-12-01' })) }, rule({ nextDueDate: '2026-12-01' }), NOW), '')
})

test('create body passes the real server schema', () => {
  const f = { ...emptyForm(accounts, NOW), title: ' Rent ', amount: '18,000', categoryId: C1, date: new Date(2027, 0, 1), entryType: 'manual', notes: ' n ' }
  const req = saveRequest(f, null, NOW)
  assert.equal(req.method, 'POST')
  assert.equal(req.path, '/recurring')
  assert.equal(req.body.startDate, '2027-01-01')
  assert.equal(req.body.title, 'Rent')
  assert.equal(req.body.amount, 18000)
  assert.equal(req.body.toAccountId, '')
  assert.equal(validationRecurringBody.validate(req.body).error, undefined)
  assert.equal(saveRequest({ ...f, title: '' }, null, NOW), null)
})

test('edit body: never startDate or status; nextDueDate only when the date changed', () => {
  const r = rule()
  const same = saveRequest({ ...formFrom(r), title: 'Rent 2' }, r, NOW)
  assert.equal(same.method, 'PATCH')
  assert.equal(same.path, '/recurring/r1')
  assert.equal('nextDueDate' in same.body, false)
  assert.equal('startDate' in same.body, false)
  assert.equal('status' in same.body, false)
  assert.equal(validationUpdateRecurringBody.validate(same.body).error, undefined)
  const moved = saveRequest({ ...formFrom(r), date: new Date(2027, 0, 5) }, r, NOW)
  assert.equal(moved.body.nextDueDate, '2027-01-05')
  assert.equal(validationUpdateRecurringBody.validate(moved.body).error, undefined)
  // leaving Transfer sends an empty To account so the server drops it
  const t = rule({ type: 'TRANSFER', toAccount: { publicId: A2, name: 'Z' }, category: null })
  const out = saveRequest({ ...formFrom(t), type: 'EXPENSE', categoryId: C1 }, t, NOW)
  assert.equal(out.body.toAccountId, '')
})

test('nothing changed means nothing to send', () => {
  const r = rule()
  assert.equal(unchanged(formFrom(r), r), true)
  assert.equal(unchanged({ ...formFrom(r), amount: '18000.5' }, r), false)
  assert.equal(unchanged({ ...formFrom(r), notes: ' ' }, r), true)
  assert.equal(unchanged({ ...formFrom(r), date: new Date(2027, 0, 1) }, r), false)
})

test('pay, pause, resume and delete requests', () => {
  const r = rule({ nextDueDate: '2026-12-28' })
  assert.deepEqual(payRequest(r), { method: 'POST', path: '/recurring/r1/pay', body: { dueDate: '2026-12-28' } })
  assert.equal(validationRecurringPayBody.validate(payRequest(r).body).error, undefined)
  // the status wanted, so a retry cannot undo itself
  assert.deepEqual(toggleRequest(rule()), { method: 'PATCH', path: '/recurring/r1/toggle', body: { status: 0 } })
  assert.deepEqual(toggleRequest(rule({ status: 0 })).body, { status: 1 })
  assert.equal(validationRecurringToggleBody.validate(toggleRequest(rule()).body).error, undefined)
  assert.deepEqual(deleteRequest(r), { method: 'DELETE', path: '/recurring/r1', body: undefined })
  assert.equal(deleteLines(r).title, 'Delete Rent?')
  assert.match(deleteLines(r).text, /stays in Transactions/)
})

test('the Dashboard confirm: kind, snapshot and wording', () => {
  const p = { kind: 'recurring', id: 'r1', title: 'Rent', amount: 18000, dueDate: '2026-12-30', accountName: 'HDFC' }
  assert.equal(payLine(p, money), '₹18000 is added to HDFC as an expense dated today.')
  assert.equal(payLine({ ...p, accountName: null }, money), '₹18000 is added to its account as an expense dated today.')
  assert.deepEqual(payRequest({ publicId: p.id, nextDueDate: p.dueDate }).body, { dueDate: '2026-12-30' })
})

test('typing never moves the account; only a type or account change settles', () => {
  // the rule's own account is gone from the list (deleted): editing the name must not swap it for the default
  const r = rule({ account: { publicId: 'gone-1', name: 'Old' } })
  const list = formAccounts(accounts, r, 'EXPENSE')
  const form = formFrom(r)
  assert.equal(patchForm(form, { title: 'Rent 2' }, [{ ...list[2], isDeleted: 1 }, ...accounts]).accountId, 'gone-1')
  assert.equal(patchForm(form, { amount: '20000' }, accounts).accountId, 'gone-1')
  // a type or account change does settle
  assert.equal(patchForm({ ...form, accountId: A2 }, { type: 'EXPENSE' }, accounts).accountId, A1)
})

test('only a transfer keeps its To account choosable; others get no stale one', () => {
  const t = rule({ type: 'TRANSFER', toAccount: { publicId: 'gone-2', name: 'Old savings' } })
  assert.ok(formAccounts(accounts, t, 'TRANSFER').some((a) => a.publicId === 'gone-2' && a.keep))
  // turned into an expense, the old To account is not offered to pay from
  assert.equal(formAccounts(accounts, t, 'EXPENSE').some((a) => a.publicId === 'gone-2'), false)
})

test('a pay result belongs to one date of one rule', () => {
  assert.equal(payKey(rule({ nextDueDate: '2026-12-28' })), 'r1|2026-12-28')
  assert.notEqual(payKey(rule({ nextDueDate: '2026-12-28' })), payKey(rule({ nextDueDate: '2026-12-29' })))
})
