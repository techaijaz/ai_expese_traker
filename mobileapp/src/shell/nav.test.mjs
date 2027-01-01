import assert from 'node:assert/strict'
import { test } from 'node:test'
import { barItems, canOpen, visibleNav } from './nav.js'

test('a normal user sees no Administration entries', () => {
  assert.equal(visibleNav({ role: 'user' }).some((i) => i.adminOnly), false)
  assert.equal(visibleNav(null).some((i) => i.adminOnly), false)
})
test('an admin sees both Administration entries', () => {
  assert.equal(visibleNav({ role: 'admin' }).filter((i) => i.adminOnly).length, 2)
})
test('the bottom bar has the three daily pages', () => {
  assert.deepEqual(barItems().map((i) => i.key), ['dashboard', 'transactions', 'accounts'])
})
test('only the finished pages open: Dashboard, Transactions, Accounts, Budget, Recurring, Loans and Settings', () => {
  assert.equal(canOpen('dashboard'), true)
  assert.equal(canOpen('transactions'), true)
  assert.equal(canOpen('accounts'), true)
  assert.equal(canOpen('settings'), true)
  assert.equal(canOpen('budget'), true)
  assert.equal(canOpen('recurring'), true)
  assert.equal(canOpen('loans'), true)
  assert.equal(canOpen('split'), false)
  assert.equal(canOpen('nope'), false)
})
