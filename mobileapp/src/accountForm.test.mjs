import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canBeDefault, createRequest, editRequest, emptyForm, formFrom, validateAccount, withNetwork, withType } from './accountForm.js'
import { withPublicIds } from './accountsLogic.js'

// the real /accounts shape: `id` without publicId, decimals as strings, nulls
const RAW = {
  bank: { id: 'b1', name: 'KOTAK', type: 'BANK', accountNumber: '4821', balance: '48250.00', creditLimit: '0.00', isActive: 1, isDefault: 1, statementDay: null, dueDay: null, lastBillAmount: null, creditCardType: null, investedAmount: '0.00', currentAmount: null },
  card: { id: 'c1', name: 'SBI CC', type: 'CREDIT_CARD', accountNumber: '9034', balance: '-1000.00', creditLimit: '50000.00', isActive: 1, isDefault: 0, statementDay: 5, dueDay: 25, lastBillAmount: '800.00', creditCardType: 'VISA', investedAmount: '0.00', currentAmount: null },
  rupay: { id: 'c2', name: 'RuPay CC', type: 'CREDIT_CARD', accountNumber: '1111', balance: '0.00', creditLimit: '10000.00', isActive: 1, isDefault: 1, statementDay: null, dueDay: null, lastBillAmount: null, creditCardType: 'RUPAY', investedAmount: '0.00', currentAmount: null },
  inv: { id: 'i1', name: 'Zerodha', type: 'INVESTMENT', accountNumber: null, balance: '54200.00', creditLimit: '0.00', isActive: 1, isDefault: 0, statementDay: null, dueDay: null, lastBillAmount: null, creditCardType: null, investedAmount: '50000.00', currentAmount: '54200.00' },
  cash: { id: 'h1', name: 'Cash', type: 'CASH', accountNumber: null, balance: '10000.00', creditLimit: '0.00', isActive: 1, isDefault: 0, statementDay: null, dueDay: null, lastBillAmount: null, creditCardType: null, investedAmount: '0.00', currentAmount: null }
}
const A = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, withPublicIds([v])[0]]))

test('defaults: only where the type allows', () => {
  assert.equal(canBeDefault('BANK'), true)
  assert.equal(canBeDefault('INVESTMENT'), false)
  assert.equal(canBeDefault('CREDIT_CARD', 'VISA'), false)
  assert.equal(canBeDefault('CREDIT_CARD', 'RUPAY'), true)
  assert.equal(withNetwork({ ...emptyForm('CREDIT_CARD'), isDefault: true, creditCardType: 'RUPAY' }, 'VISA').isDefault, false)
})

test('a new account: each tab builds only its own body', () => {
  const bank = createRequest({ ...emptyForm('BANK'), name: ' KOTAK ', accountNumber: '4821', balance: '48,250', isDefault: true }).body
  assert.deepEqual(bank, { name: 'KOTAK', type: 'BANK', balance: 48250, accountNumber: '4821', isDefault: 1, creditLimit: 0, creditCardType: null, statementDay: null, dueDay: null, investedAmount: 0, currentAmount: 0 })
  const card = createRequest({ ...emptyForm('CREDIT_CARD'), name: 'SBI CC', accountNumber: '9034', balance: '1000', creditLimit: '50000', statementDay: '5', dueDay: '25', creditCardType: 'VISA', isDefault: true }).body
  assert.equal(card.balance, 1000) // owed, positive: the server turns it into -1000
  assert.equal(card.isDefault, 0) // VISA cannot be default
  assert.deepEqual([card.statementDay, card.dueDay, card.creditLimit], [5, 25, 50000])
  const inv = createRequest({ ...emptyForm('INVESTMENT'), name: 'Zerodha', investedAmount: '50000', currentAmount: '' }).body
  assert.deepEqual([inv.balance, inv.investedAmount, inv.currentAmount, inv.accountNumber, inv.isDefault], [50000, 50000, 50000, '', 0]) // blank value falls back to invested
  assert.equal(createRequest({ ...emptyForm('INVESTMENT'), name: 'Z', investedAmount: '100', currentAmount: '0' }).body.currentAmount, 0) // a typed 0 stays 0
  const wallet = createRequest({ ...emptyForm('WALLET'), name: 'Paytm', balance: '' }).body
  assert.deepEqual([wallet.balance, wallet.accountNumber], [0, ''])
})

test('switching the tab clears what the new type cannot have', () => {
  const card = { ...emptyForm('CREDIT_CARD'), name: 'X1', creditLimit: '500', statementDay: '5', dueDay: '6', creditCardType: 'RUPAY', isDefault: true, accountNumber: '1234' }
  const wallet = withType(card, 'WALLET')
  assert.deepEqual([wallet.creditLimit, wallet.statementDay, wallet.creditCardType, wallet.isDefault, wallet.accountNumber, wallet.name], ['', '', '', false, '', 'X1'])
  assert.equal(createRequest(wallet).body.creditLimit, 0)
})

test('validation: the web messages; blank is 0 but text that is not an amount is an error', () => {
  const ok = { ...emptyForm('BANK'), name: 'KOTAK', accountNumber: '4821', balance: '10' }
  assert.equal(validateAccount(ok), '')
  assert.match(validateAccount({ ...ok, name: 'K' }), /at least 2/)
  assert.match(validateAccount({ ...ok, name: ' cash ' }), /can not be cash/)
  assert.equal(validateAccount({ ...ok, accountNumber: '48' }), 'Enter exactly 4 digits.')
  assert.match(validateAccount({ ...ok, balance: '12,50' }), /must be an amount/)
  assert.equal(validateAccount({ ...ok, balance: '' }), '')
  const card = { ...emptyForm('CREDIT_CARD'), name: 'SBI CC', accountNumber: '9034' }
  assert.equal(validateAccount(card), '')
  assert.match(validateAccount({ ...card, statementDay: '5' }), /Due day is required/)
  assert.match(validateAccount({ ...card, dueDay: '5' }), /Statement day is required/)
  assert.match(validateAccount({ ...card, statementDay: '32', dueDay: '5' }), /1 to 31/)
  assert.match(validateAccount({ ...card, statementDay: '0', dueDay: '5' }), /1 to 31/)
  assert.equal(validateAccount({ ...card, statementDay: '5', dueDay: '25' }), '')
  assert.equal(validateAccount({ ...emptyForm('CASH'), name: 'Cash' }), '')
})

test('edit: nothing changed sends nothing; only what changed goes', () => {
  const same = formFrom(A.bank, 48000)
  assert.equal(editRequest(A.bank, same, 48000), null)
  assert.deepEqual(editRequest(A.bank, { ...same, name: 'KOTAK 2' }, 48000), { method: 'PATCH', path: '/accounts/b1', body: { name: 'KOTAK 2' } })
  assert.deepEqual(editRequest(A.bank, { ...same, balance: '47000' }, 48000).body, { balance: 47000 })
})

test('edit: the opening balance is never today\'s balance, and not sent when not loaded', () => {
  const unloaded = formFrom(A.bank, null)
  assert.equal(unloaded.balance, '')
  assert.equal(editRequest(A.bank, { ...unloaded, balance: '5', name: 'New' }, null).body.balance, undefined)
  assert.equal(validateAccount({ ...unloaded, balance: 'abc' }, { account: A.bank, opening: null }), '') // not saved, so not checked
  assert.match(validateAccount({ ...formFrom(A.bank, 48000), balance: 'abc' }, { account: A.bank, opening: 48000 }), /must be an amount/)
})

test('edit: an amount that cannot be saved is an error, never silently dropped', () => {
  for (const bad of ['12.345', '2000000000000', '12,50']) {
    const form = { ...formFrom(A.bank, 48000), balance: bad, name: 'KOTAK 2' }
    assert.match(validateAccount(form, { account: A.bank, opening: 48000 }), /must be an amount/, bad)
  }
  const card = { ...formFrom(A.card, 1000), creditLimit: '1e5' }
  assert.match(validateAccount(card, { account: A.card, opening: 1000 }), /Credit limit/)
  // numbers, not strings: retyped equal values are no change; a cleared opening balance is 0
  assert.equal(editRequest(A.bank, { ...formFrom(A.bank, 48000), balance: '48,000' }, 48000), null)
  assert.equal(editRequest(A.card, { ...formFrom(A.card, 1000), lastBillAmount: '800.00' }, 1000), null)
  assert.equal(editRequest(A.bank, { ...formFrom(A.bank, 48000), balance: '' }, 48000).body.balance, 0)
  for (const r of [editRequest(A.bank, { ...formFrom(A.bank, 48000), balance: '5', name: 'Z9' }, 48000), editRequest(A.card, { ...formFrom(A.card, 1000), statementDay: '7' }, 1000)]) {
    assert.ok(Object.values(r.body).every((v) => v !== undefined))
  }
})

test('edit: paired fields travel together', () => {
  const f = formFrom(A.card, 1000)
  assert.deepEqual(editRequest(A.card, { ...f, statementDay: '6' }, 1000).body, { statementDay: 6, dueDay: 25 })
  assert.deepEqual(editRequest(A.card, { ...f, dueDay: '' , statementDay: ''}, 1000).body, { statementDay: null, dueDay: null })
  const inv = formFrom(A.inv, null)
  assert.deepEqual(editRequest(A.inv, { ...inv, investedAmount: '51000' }, null).body, { investedAmount: 51000, currentAmount: 54200 })
  assert.deepEqual(editRequest(A.inv, { ...inv, currentAmount: '60000' }, null).body, { investedAmount: 50000, currentAmount: 60000 })
})

test('edit: a default RuPay card changing network is also un-defaulted; the bill goes only when changed', () => {
  const f = formFrom(A.rupay, 0)
  assert.deepEqual(editRequest(A.rupay, withNetwork(f, 'VISA'), 0).body, { creditCardType: 'VISA', isDefault: 0 })
  const c = formFrom(A.card, 1000)
  assert.equal(editRequest(A.card, c, 1000), null) // 800.00 is the same as 800
  assert.equal(editRequest(A.card, { ...c, lastBillAmount: '900' }, 1000).body.lastBillAmount, 900)
  assert.equal(editRequest(A.card, { ...c, lastBillAmount: '' }, 1000).body.lastBillAmount, null)
  assert.equal(editRequest(A.bank, { ...formFrom(A.bank, 48000), isDefault: false }, 48000).body.isDefault, 0)
})

test('edit: Cash is edited like a bank, but its name is not sent', () => {
  assert.equal(editRequest(A.cash, { ...formFrom(A.cash, 10000), name: 'Pocket' }, 10000), null)
  assert.equal(validateAccount({ ...formFrom(A.cash, 10000), name: '' }, { account: A.cash, opening: 10000 }), '')
  assert.equal(validateAccount(formFrom(A.cash, 10000), { account: A.cash, opening: 10000 }), '')
  assert.deepEqual(editRequest(A.cash, { ...formFrom(A.cash, 10000), balance: '9000' }, 10000).body, { balance: 9000 })
})

test('every body passes the real backend schemas', async () => {
  let v
  try { v = await import('../../backend/src/service/validationService.js') } catch (err) { return assert.fail(`cannot load the backend schemas: ${err.message}`) }
  const creates = [
    { ...emptyForm('BANK'), name: 'KOTAK', accountNumber: '4821', balance: '48250', isDefault: true },
    { ...emptyForm('CREDIT_CARD'), name: 'SBI CC', accountNumber: '9034', balance: '1000', creditLimit: '50000', statementDay: '5', dueDay: '25', creditCardType: 'RUPAY', isDefault: true },
    { ...emptyForm('CREDIT_CARD'), name: 'Plain', accountNumber: '9034' },
    { ...emptyForm('WALLET'), name: 'Paytm', balance: '10' },
    { ...emptyForm('INVESTMENT'), name: 'Zerodha', investedAmount: '50000', currentAmount: '54200' }
  ]
  for (const form of creates) {
    const { error } = v.validationAccountBody.validate(createRequest(form).body)
    assert.equal(error, undefined, `${form.type}: ${error?.message}`)
  }
  const edits = [
    editRequest(A.bank, { ...formFrom(A.bank, 48000), name: 'New', balance: '1' }, 48000),
    editRequest(A.card, { ...formFrom(A.card, 1000), statementDay: '6', creditLimit: '60000', lastBillAmount: '' }, 1000),
    editRequest(A.rupay, withNetwork(formFrom(A.rupay, 0), 'VISA'), 0),
    editRequest(A.inv, { ...formFrom(A.inv, null), investedAmount: '51000' }, null)
  ]
  for (const request of edits) {
    const { error } = v.validationUpdateAccountBody.validate(request.body)
    assert.equal(error, undefined, `${request.path}: ${error?.message}`)
  }
})
